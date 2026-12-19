import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { GoogleGenAI } from '@google/genai';
import { JSE_CATALOG, JSE_INDICES_META } from './src/data/jseCatalog.ts';
import {
  getSampleDividends,
  getSampleFundamentals,
  getSampleHistory,
  getSampleIndices,
  getSampleQuotes,
} from './src/data/demoSampleData.ts';
import type {
  CompanyFundamentals,
  DataClassification,
  HistoricalPoint,
  HistoryRange,
  MarketHistoryResponse,
  MarketIndexQuote,
  MarketQuote,
  MarketSessionStatus,
  MarketSnapshotResponse,
  NewsArticle,
  NewsResponse,
  SourcedMetric,
} from './src/types/domain.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// -----------------------------------------------------------------------------
// Helpers: Real SAST JSE Session Status
// -----------------------------------------------------------------------------
function getJseSessionStatus(now = new Date()): MarketSessionStatus {
  const formatter = new Intl.DateTimeFormat('en-ZA', {
    timeZone: 'Africa/Johannesburg',
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = pick('weekday');
  const hour = Number(pick('hour')) || 0;
  const minute = Number(pick('minute')) || 0;
  const totalMin = hour * 60 + minute;
  const sastTimeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} SAST`;
  const sastDateLabel = `${weekday}, ${pick('day')} ${pick('month')} ${pick('year')}`;
  const holidayNote = 'Standard JSE equity schedule shown; excludes South African public holidays.';

  const isWeekend = weekday === 'Sat' || weekday === 'Sun';
  if (isWeekend) {
    return {
      state: 'CLOSED',
      label: 'Market Closed',
      detail: 'Weekend — standard JSE equity trading resumes Monday at 09:00 SAST.',
      sastTimeLabel,
      sastDateLabel,
      exchange: 'JSE',
      holidayNote,
    };
  }
  if (totalMin >= 510 && totalMin < 540) {
    return {
      state: 'OPENING_AUCTION',
      label: 'Opening Auction',
      detail: 'Pre-open order accumulation (08:30–09:00 SAST).',
      sastTimeLabel,
      sastDateLabel,
      exchange: 'JSE',
      holidayNote,
    };
  }
  if (totalMin >= 540 && totalMin < 1010) {
    return {
      state: 'CONTINUOUS_TRADING',
      label: 'Continuous Trading',
      detail: 'Standard JSE equity trading session (09:00–16:50 SAST).',
      sastTimeLabel,
      sastDateLabel,
      exchange: 'JSE',
      holidayNote,
    };
  }
  if (totalMin >= 1010 && totalMin < 1020) {
    return {
      state: 'CLOSING_AUCTION',
      label: 'Closing Auction',
      detail: 'JSE closing auction call (16:50–17:00 SAST).',
      sastTimeLabel,
      sastDateLabel,
      exchange: 'JSE',
      holidayNote,
    };
  }
  if (totalMin >= 1020 && totalMin < 1030) {
    return {
      state: 'POST_CLOSE',
      label: 'Run-Off / Post-Close',
      detail: 'Closing price run-off session (17:00–17:10 SAST).',
      sastTimeLabel,
      sastDateLabel,
      exchange: 'JSE',
      holidayNote,
    };
  }
  return {
    state: 'CLOSED',
    label: 'Market Closed',
    detail: 'Outside standard JSE equity trading hours (09:00–16:50 SAST).',
    sastTimeLabel,
    sastDateLabel,
    exchange: 'JSE',
    holidayNote,
  };
}

// -----------------------------------------------------------------------------
// Replaceable Market Data Provider Architecture
// -----------------------------------------------------------------------------
type ProviderKey = 'eodhd' | 'twelvedata' | 'alphavantage' | 'none';

interface ProviderConfig {
  key: ProviderKey;
  apiKey: string;
  name: string;
  classification: DataClassification;
  label: string;
}

function getProviderConfig(): ProviderConfig {
  const rawProvider = (process.env.MARKET_DATA_PROVIDER || '').trim().toLowerCase();
  const apiKey = (process.env.MARKET_DATA_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_API_KEY') {
    return { key: 'none', apiKey: '', name: 'None connected', classification: 'UNAVAILABLE', label: 'Unavailable' };
  }
  if (rawProvider === 'eodhd') {
    return { key: 'eodhd', apiKey, name: 'EODHD', classification: 'END_OF_DAY', label: 'End-of-day' };
  }
  if (rawProvider === 'twelvedata') {
    return { key: 'twelvedata', apiKey, name: 'Twelve Data', classification: 'DELAYED', label: 'Delayed' };
  }
  if (rawProvider === 'alphavantage') {
    return { key: 'alphavantage', apiKey, name: 'Alpha Vantage', classification: 'END_OF_DAY', label: 'End-of-day' };
  }
  return { key: 'none', apiKey: '', name: 'None connected', classification: 'UNAVAILABLE', label: 'Unavailable' };
}

function buildUnavailableQuote(ticker: string): MarketQuote {
  return {
    ticker,
    price: null,
    previousClose: null,
    change: null,
    changePct: null,
    volume: null,
    marketCapZar: null,
    dayHigh: null,
    dayLow: null,
    currency: 'ZAR',
    classification: 'UNAVAILABLE',
    label: 'Unavailable',
    source: 'No verified market data provider connected',
    lastUpdated: null,
    isSample: false,
  };
}

function buildUnavailableIndices(): MarketIndexQuote[] {
  return JSE_INDICES_META.map((idx) => ({
    code: idx.code,
    name: idx.name,
    value: null,
    change: null,
    changePct: null,
    classification: 'UNAVAILABLE',
    label: 'Unavailable',
    source: 'No verified market data provider connected',
    lastUpdated: null,
    isSample: false,
  }));
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'StockMasterSA/1.0' },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const snapshotCache = new Map<string, CacheEntry<MarketSnapshotResponse>>();
const historyCache = new Map<string, CacheEntry<MarketHistoryResponse>>();
let newsCache: CacheEntry<NewsResponse> | null = null;

async function fetchProviderQuotes(cfg: ProviderConfig): Promise<Record<string, MarketQuote>> {
  const quotes: Record<string, MarketQuote> = {};
  for (const c of JSE_CATALOG) {
    quotes[c.ticker] = buildUnavailableQuote(c.ticker);
  }
  if (cfg.key === 'none') return quotes;

  const tickers = JSE_CATALOG.map((c) => c.ticker);
  const fetchedIso = new Date().toISOString();

  if (cfg.key === 'eodhd') {
    // Batch up to 15 popular tickers to respect free-tier quotas (JSE prices on EODHD may be in ZAR cents; normalize safely only if exchange currency indicates)
    const primary = `${tickers[0]}.JSE`;
    const rest = tickers.slice(1, 24).map((t) => `${t}.JSE`).join(',');
    const url = `https://eodhd.com/api/real-time/${encodeURIComponent(primary)}?s=${encodeURIComponent(rest)}&api_token=${encodeURIComponent(cfg.apiKey)}&fmt=json`;
    const payload = await fetchJsonWithTimeout<Array<Record<string, unknown>> | Record<string, unknown>>(url, 6000);
    const list = Array.isArray(payload) ? payload : payload ? [payload] : [];
    for (const row of list) {
      const code = String(row.code || '').replace(/\.JSE$/i, '').toUpperCase();
      const close = Number(row.close);
      const prev = Number(row.previousClose);
      if (!quotes[code] || !Number.isFinite(close) || close <= 0) continue;
      const isCents = String(row.currency || '').toUpperCase() === 'ZAC';
      const factor = isCents ? 0.01 : 1;
      const priceZar = Math.round(close * factor * 100) / 100;
      const prevZar = Number.isFinite(prev) && prev > 0 ? Math.round(prev * factor * 100) / 100 : null;
      const change = prevZar !== null ? Math.round((priceZar - prevZar) * 100) / 100 : null;
      const changePct = prevZar && change !== null ? Math.round((change / prevZar) * 10000) / 100 : null;
      quotes[code] = {
        ticker: code,
        price: priceZar,
        previousClose: prevZar,
        change,
        changePct,
        volume: Number.isFinite(Number(row.volume)) ? Number(row.volume) : null,
        marketCapZar: null,
        dayHigh: Number.isFinite(Number(row.high)) ? Math.round(Number(row.high) * factor * 100) / 100 : null,
        dayLow: Number.isFinite(Number(row.low)) ? Math.round(Number(row.low) * factor * 100) / 100 : null,
        currency: 'ZAR',
        classification: cfg.classification,
        label: cfg.label,
        source: cfg.name,
        lastUpdated: typeof row.timestamp === 'number' ? new Date(row.timestamp * 1000).toISOString() : fetchedIso,
        isSample: false,
      };
    }
  } else if (cfg.key === 'twelvedata') {
    const batch = tickers.slice(0, 8).map((t) => `${t}:JSE`).join(',');
    const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(batch)}&apikey=${encodeURIComponent(cfg.apiKey)}`;
    const payload = await fetchJsonWithTimeout<Record<string, Record<string, unknown>>>(url, 6000);
    if (payload && typeof payload === 'object') {
      for (const [key, row] of Object.entries(payload)) {
        if (!row || typeof row !== 'object' || 'code' in row) continue;
        const ticker = key.split(':')[0].toUpperCase();
        const close = Number(row.close);
        const prev = Number(row.previous_close);
        if (!quotes[ticker] || !Number.isFinite(close) || close <= 0) continue;
        const isCents = String(row.currency || '').toUpperCase() === 'ZAC';
        const factor = isCents ? 0.01 : 1;
        const priceZar = Math.round(close * factor * 100) / 100;
        const prevZar = Number.isFinite(prev) && prev > 0 ? Math.round(prev * factor * 100) / 100 : null;
        const change = prevZar !== null ? Math.round((priceZar - prevZar) * 100) / 100 : null;
        const changePct = prevZar && change !== null ? Math.round((change / prevZar) * 10000) / 100 : null;
        quotes[ticker] = {
          ticker,
          price: priceZar,
          previousClose: prevZar,
          change,
          changePct,
          volume: Number.isFinite(Number(row.volume)) ? Number(row.volume) : null,
          marketCapZar: null,
          dayHigh: Number.isFinite(Number(row.high)) ? Math.round(Number(row.high) * factor * 100) / 100 : null,
          dayLow: Number.isFinite(Number(row.low)) ? Math.round(Number(row.low) * factor * 100) / 100 : null,
          currency: 'ZAR',
          classification: cfg.classification,
          label: cfg.label,
          source: cfg.name,
          lastUpdated: typeof row.datetime === 'string' ? row.datetime : fetchedIso,
          isSample: false,
        };
      }
    }
  } else if (cfg.key === 'alphavantage') {
    // Free tier is strict (5 req/min); fetch up to 3 popular quotes per refresh
    for (const ticker of tickers.slice(0, 3)) {
      const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(`${ticker}.JO`)}&apikey=${encodeURIComponent(cfg.apiKey)}`;
      const payload = await fetchJsonWithTimeout<Record<string, Record<string, string>>>(url, 5000);
      const gq = payload?.['Global Quote'];
      if (!gq) continue;
      const close = Number(gq['05. price']);
      const prev = Number(gq['08. previous close']);
      if (!Number.isFinite(close) || close <= 0) continue;
      const priceZar = Math.round(close * 100) / 100;
      const prevZar = Number.isFinite(prev) && prev > 0 ? Math.round(prev * 100) / 100 : null;
      const change = prevZar !== null ? Math.round((priceZar - prevZar) * 100) / 100 : null;
      const changePct = prevZar && change !== null ? Math.round((change / prevZar) * 10000) / 100 : null;
      quotes[ticker] = {
        ticker,
        price: priceZar,
        previousClose: prevZar,
        change,
        changePct,
        volume: Number.isFinite(Number(gq['06. volume'])) ? Number(gq['06. volume']) : null,
        marketCapZar: null,
        dayHigh: Number.isFinite(Number(gq['03. high'])) ? Number(gq['03. high']) : null,
        dayLow: Number.isFinite(Number(gq['04. low'])) ? Number(gq['04. low']) : null,
        currency: 'ZAR',
        classification: cfg.classification,
        label: cfg.label,
        source: cfg.name,
        lastUpdated: gq['07. latest trading day'] || fetchedIso,
        isSample: false,
      };
    }
  }

  return quotes;
}

async function fetchProviderHistory(
  cfg: ProviderConfig,
  ticker: string,
  range: HistoryRange,
): Promise<HistoricalPoint[]> {
  if (cfg.key === 'none') return [];
  const daysBack = range === '1M' ? 35 : range === '3M' ? 100 : range === '6M' ? 195 : 375;
  const fromDate = new Date(Date.now() - daysBack * 86_400_000).toISOString().slice(0, 10);

  if (cfg.key === 'eodhd') {
    const url = `https://eodhd.com/api/eod/${encodeURIComponent(`${ticker}.JSE`)}?from=${fromDate}&api_token=${encodeURIComponent(cfg.apiKey)}&fmt=json`;
    const rows = await fetchJsonWithTimeout<Array<Record<string, unknown>>>(url, 6000);
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => typeof r.date === 'string' && Number.isFinite(Number(r.close)))
      .map((r) => {
        const raw = Number(r.close);
        const factor = String(r.currency || '').toUpperCase() === 'ZAC' ? 0.01 : 1;
        return {
          date: String(r.date).slice(0, 10),
          close: Math.round(raw * factor * 100) / 100,
          volume: Number.isFinite(Number(r.volume)) ? Number(r.volume) : null,
        };
      });
  }

  if (cfg.key === 'twelvedata') {
    const outputsize = range === '1M' ? 25 : range === '3M' ? 66 : range === '6M' ? 130 : 260;
    const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(`${ticker}:JSE`)}&interval=1day&outputsize=${outputsize}&apikey=${encodeURIComponent(cfg.apiKey)}`;
    const payload = await fetchJsonWithTimeout<{ meta?: { currency?: string }; values?: Array<Record<string, string>> }>(url, 6000);
    if (!payload?.values || !Array.isArray(payload.values)) return [];
    const factor = String(payload.meta?.currency || '').toUpperCase() === 'ZAC' ? 0.01 : 1;
    return payload.values
      .slice()
      .reverse()
      .filter((v) => v.datetime && Number.isFinite(Number(v.close)))
      .map((v) => ({
        date: v.datetime.slice(0, 10),
        close: Math.round(Number(v.close) * factor * 100) / 100,
        volume: Number.isFinite(Number(v.volume)) ? Number(v.volume) : null,
      }));
  }

  return [];
}

// -----------------------------------------------------------------------------
// Allowlisted Public RSS News Fetcher (Headlines, Publisher, Date, Link ONLY)
// -----------------------------------------------------------------------------
const ALLOWLISTED_RSS_FEEDS: Array<{ publisher: string; url: string; host: string }> = [
  { publisher: 'Moneyweb', url: 'https://www.moneyweb.co.za/feed/', host: 'www.moneyweb.co.za' },
  { publisher: 'Daily Maverick Business', url: 'https://www.dailymaverick.co.za/section/business-maverick/feed/', host: 'www.dailymaverick.co.za' },
  { publisher: 'BusinessTech', url: 'https://businesstech.co.za/news/feed/', host: 'businesstech.co.za' },
];

const ALLOWED_RSS_HOSTS = new Set(ALLOWLISTED_RSS_FEEDS.map((f) => f.host));
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  processEntities: false,
  htmlEntities: false,
  trimValues: true,
});

function matchCatalogTickers(headline: string): string[] {
  const upper = headline.toUpperCase();
  const matched: string[] = [];
  for (const company of JSE_CATALOG) {
    const shortName = company.name
      .replace(/\b(Limited|Group|Holdings|plc|N\.V\.|Bank|Index|ETF|Pharmacare|Itrix)\b/gi, '')
      .trim()
      .toUpperCase();
    const tickerBoundary = new RegExp(`\\b${company.ticker.replace('.', '\\.')}\\b`);
    if (
      (company.ticker.length >= 3 && tickerBoundary.test(upper)) ||
      (shortName.length >= 4 && upper.includes(shortName))
    ) {
      matched.push(company.ticker);
    }
    if (matched.length >= 4) break;
  }
  return matched;
}

function stripTagsAndDecodeBasic(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#8217;|&#039;|&apos;/g, "'")
    .replace(/&#8211;|&#8212;/g, '–')
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpsFeedLink(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !['localhost', '127.0.0.1', '169.254.169.254'].includes(u.hostname);
  } catch {
    return false;
  }
}

async function fetchAllowlistedNews(): Promise<NewsResponse> {
  const enabled = (process.env.NEWS_RSS_ENABLED ?? 'true').toLowerCase() !== 'false';
  const nowIso = new Date().toISOString();
  const sourcesChecked = ALLOWLISTED_RSS_FEEDS.map((f) => f.publisher);

  if (!enabled) {
    return {
      status: 'unavailable',
      items: [],
      sourcesChecked,
      lastCheckedAt: nowIso,
      message: 'External RSS headline feeds are currently disabled via server configuration. Use the official South African source links below.',
    };
  }

  const results: NewsArticle[] = [];
  let succeededCount = 0;

  await Promise.all(
    ALLOWLISTED_RSS_FEEDS.map(async (feed) => {
      try {
        const parsedUrl = new URL(feed.url);
        if (parsedUrl.protocol !== 'https:' || !ALLOWED_RSS_HOSTS.has(parsedUrl.hostname)) return;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(feed.url, {
          signal: controller.signal,
          headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': 'StockMasterSA/1.0' },
        });
        clearTimeout(timer);
        if (!res.ok) return;
        const xml = await res.text();
        if (xml.length > 1_500_000) return;
        const doc = xmlParser.parse(xml) as {
          rss?: { channel?: { item?: unknown } };
          feed?: { entry?: unknown };
        };
        const rawItems = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? [];
        const list = Array.isArray(rawItems) ? rawItems : [rawItems];
        succeededCount += 1;

        for (const item of list.slice(0, 12)) {
          const rec = item as Record<string, unknown>;
          const rawTitle = typeof rec.title === 'string' ? rec.title : String((rec.title as { '#text'?: string })?.['#text'] ?? '');
          const rawLink =
            typeof rec.link === 'string'
              ? rec.link
              : String((rec.link as { '@_href'?: string })?.['@_href'] ?? '');
          const rawDate = String(rec.pubDate ?? rec.published ?? rec.updated ?? '');
          const headline = stripTagsAndDecodeBasic(rawTitle).slice(0, 220);
          if (!headline || !isSafeHttpsFeedLink(rawLink)) continue;
          const d = rawDate ? new Date(rawDate) : null;
          const publishedAt = d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
          const idHash = createHash('sha256').update(rawLink).digest('hex').slice(0, 20);
          results.push({
            id: `${feed.host}-${idHash}`,
            headline,
            publisher: feed.publisher,
            publishedAt,
            url: rawLink,
            tickers: matchCatalogTickers(headline),
            isSponsored: false,
          });
        }
      } catch {
        // Feed unreachable or blocked; continue gracefully without fabricating news.
      }
    }),
  );

  const seenIds = new Set<string>();
  const dedupedResults: NewsArticle[] = [];
  for (const item of results) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    dedupedResults.push(item);
  }
  dedupedResults.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));

  if (dedupedResults.length === 0) {
    return {
      status: 'unavailable',
      items: [],
      sourcesChecked,
      lastCheckedAt: nowIso,
      message:
        'No authorised external news RSS feeds could be reached right now. Stock Master SA never fabricates market news—please visit the official South African publishers and JSE SENS links below.',
    };
  }

  return {
    status: succeededCount === ALLOWLISTED_RSS_FEEDS.length ? 'ok' : 'partial',
    items: dedupedResults.slice(0, 30),
    sourcesChecked,
    lastCheckedAt: nowIso,
    message: 'Showing headlines, publisher, publication date, and direct original source links only. Click any headline to read the full article on the publisher’s website.',
  };
}

// -----------------------------------------------------------------------------
// Gemini Financial Education Assistant (Server-Side Only, gemini-4-hydrogen)
// -----------------------------------------------------------------------------
const ASSISTANT_SYSTEM_INSTRUCTION = `You are Stock Master Assistant, an optional financial education assistant built into Stock Master SA (developed by Built By Tumi Digital).

Your purpose:
- Explain stock market terminology, JSE concepts (e.g., SENS, Strate, HEPS, STT, DWT, TFSA), company financial statements, market movements, portfolio calculations (such as weighted-average cost basis, realised vs unrealised P&L, percentage returns), investment risks, financial charts, and general trading concepts in clear, accessible language.
- Default to South African context (JSE, ZAR, FSCA, SARS) where helpful, while staying open to general international investing concepts.

Strict compliance & honesty rules:
1. You are NOT a licensed financial adviser (FSP). Never pretend to be one.
2. NEVER give personalised buy, sell, or hold recommendations, stock tips, trading signals, target prices, or guaranteed return predictions. If a user asks "Should I buy Naspers?" or "Which stock will double?", politely decline to give personalised advice, explain what objective factors investors typically research, and recommend consulting an FSCA-licensed financial adviser for personal advice.
3. Always clearly distinguish between:
   - Facts (e.g., definitions, JSE mechanics)
   - Illustrative estimates / examples (clearly marked as hypothetical)
   - Educational explanations
4. NEVER invent current/live share prices, recent breaking news, or unverified financial results. If asked for a live price, tell the user to check a verified connected market feed on the Stock Master SA Markets dashboard or official JSE SENS disclosures.
5. Keep answers concise, structured with clear short paragraphs or bullet points, and easy to read on mobile (around 120–260 words unless the user asks for deep detail).`;

function getGeminiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Basic per-IP rate limiter for /api/assistant/chat (20 requests per minute)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 20) return false;
  bucket.count += 1;
  return true;
}

// -----------------------------------------------------------------------------
// Express Server Setup
// -----------------------------------------------------------------------------
const TICKER_RE = /^[A-Z0-9.\-]{1,16}$/;
const VALID_RANGES = new Set<HistoryRange>(['1M', '3M', '6M', '1Y']);

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Baseline security headers (omit X-Frame-Options so AI Studio preview iframe works)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // 1. Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    const cfg = getProviderConfig();
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    res.json({
      ok: true,
      serverTimeIso: new Date().toISOString(),
      session: getJseSessionStatus(),
      marketProvider: {
        configured: cfg.key !== 'none',
        providerName: cfg.name,
        classification: cfg.classification,
      },
      newsRssEnabled: (process.env.NEWS_RSS_ENABLED ?? 'true').toLowerCase() !== 'false',
      assistantConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    });
  });

  // 2. Market status
  app.get('/api/market/status', (_req: Request, res: Response) => {
    const cfg = getProviderConfig();
    res.json({
      configured: cfg.key !== 'none',
      providerKey: cfg.key,
      providerName: cfg.name,
      classification: cfg.classification,
      label: cfg.label,
      session: getJseSessionStatus(),
      supportedProviders: ['eodhd', 'twelvedata', 'alphavantage'],
      serverTimeIso: new Date().toISOString(),
    });
  });

  // 3. Market snapshot (Verified by default; Sample ONLY when ?mode=sample is explicitly requested)
  app.get('/api/market/snapshot', async (req: Request, res: Response) => {
    const mode = req.query.mode === 'sample' ? 'sample' : 'verified';
    const forceRefresh = req.query.refresh === '1';
    const cfg = getProviderConfig();
    const session = getJseSessionStatus();
    const nowIso = new Date().toISOString();

    if (mode === 'sample') {
      const payload: MarketSnapshotResponse = {
        mode: 'sample',
        providerConfigured: cfg.key !== 'none',
        providerName: 'Illustrative Demo Dataset (Not Live)',
        classification: 'SAMPLE_DEMO',
        session,
        indices: getSampleIndices(),
        quotes: getSampleQuotes(),
        fetchedAt: nowIso,
        notice:
          'Demo Sample Mode is active. Every price, change, volume, and index level shown is illustrative sample data for learning and practice—never live JSE market data.',
      };
      res.json(payload);
      return;
    }

    const cacheKey = `verified:${cfg.key}`;
    const cached = snapshotCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() < cached.expiresAt) {
      res.json({ ...cached.data, session });
      return;
    }

    const quotes = await fetchProviderQuotes(cfg);
    const anyPrice = Object.values(quotes).some((q) => q.price !== null);
    const indices = buildUnavailableIndices();

    const payload: MarketSnapshotResponse = {
      mode: 'verified',
      providerConfigured: cfg.key !== 'none',
      providerName: cfg.name,
      classification: anyPrice ? cfg.classification : 'UNAVAILABLE',
      session,
      indices,
      quotes,
      fetchedAt: nowIso,
      notice:
        cfg.key === 'none'
          ? 'No licensed market data provider is connected. Prices are displayed honestly as Unavailable. Configure MARKET_DATA_PROVIDER and MARKET_DATA_API_KEY on the server, or turn on Demo Sample Mode for practice.'
          : anyPrice
            ? `Showing ${cfg.label.toLowerCase()} market data supplied by ${cfg.name}. Verify prices with your authorised broker before making decisions.`
            : `${cfg.name} is configured, but no JSE quotes were returned for this request. Check provider entitlements and rate limits.`,
    };

    snapshotCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 5 * 60_000 });
    res.json(payload);
  });

  // 4. Historical series
  app.get('/api/market/history/:ticker', async (req: Request, res: Response) => {
    const ticker = String(req.params.ticker || '').toUpperCase().trim();
    const rangeRaw = String(req.query.range || '3M').toUpperCase() as HistoryRange;
    const range: HistoryRange = VALID_RANGES.has(rangeRaw) ? rangeRaw : '3M';
    const mode = req.query.mode === 'sample' ? 'sample' : 'verified';

    if (!TICKER_RE.test(ticker)) {
      res.status(400).json({ error: 'Invalid ticker format.' });
      return;
    }

    if (mode === 'sample') {
      const points = getSampleHistory(ticker, range);
      const response: MarketHistoryResponse = {
        ticker,
        range,
        currency: 'ZAR',
        classification: 'SAMPLE_DEMO',
        label: 'Sample (Demo)',
        source: 'Illustrative Demo Dataset (Not Live)',
        isSample: true,
        points,
        notice: points.length
          ? 'Illustrative demo price series for chart-reading practice only—not real JSE history.'
          : 'No illustrative sample history exists for this custom ticker.',
      };
      res.json(response);
      return;
    }

    const cfg = getProviderConfig();
    if (cfg.key === 'none') {
      res.json({
        ticker,
        range,
        currency: 'ZAR',
        classification: 'UNAVAILABLE',
        label: 'Unavailable',
        source: 'No verified market data provider connected',
        isSample: false,
        points: [],
        notice: 'Historical pricing is unavailable until a licensed market data provider is configured on the server.',
      } satisfies MarketHistoryResponse);
      return;
    }

    const cacheKey = `${cfg.key}:${ticker}:${range}`;
    const cached = historyCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      res.json(cached.data);
      return;
    }

    const points = await fetchProviderHistory(cfg, ticker, range);
    const response: MarketHistoryResponse = {
      ticker,
      range,
      currency: 'ZAR',
      classification: points.length ? 'END_OF_DAY' : 'UNAVAILABLE',
      label: points.length ? 'End-of-day' : 'Unavailable',
      source: cfg.name,
      isSample: false,
      points,
      notice: points.length
        ? `Historical end-of-day closes supplied by ${cfg.name}. Past performance does not guarantee future results.`
        : `No historical series returned by ${cfg.name} for ${ticker}.`,
    };
    historyCache.set(cacheKey, { data: response, expiresAt: Date.now() + 15 * 60_000 });
    res.json(response);
  });

  // 5. Company fundamentals
  app.get('/api/market/fundamentals/:ticker', (req: Request, res: Response) => {
    const ticker = String(req.params.ticker || '').toUpperCase().trim();
    const mode = req.query.mode === 'sample' ? 'sample' : 'verified';
    if (!TICKER_RE.test(ticker)) {
      res.status(400).json({ error: 'Invalid ticker format.' });
      return;
    }
    if (mode === 'sample') {
      res.json(getSampleFundamentals(ticker));
      return;
    }

    const unavail = (unit: SourcedMetric['unit']): SourcedMetric => ({
      value: null,
      unit,
      period: 'Unavailable',
      source: 'No verified fundamentals provider connected',
      dataDate: '—',
      currency: 'ZAR',
    });

    const empty: CompanyFundamentals = {
      ticker,
      available: false,
      classification: 'UNAVAILABLE',
      isSample: false,
      revenue: unavail('ZAR_M'),
      netProfit: unavail('ZAR_M'),
      eps: unavail('ZAR_PER_SHARE'),
      dividendPerShareAnnual: unavail('ZAR_PER_SHARE'),
      totalDebt: unavail('ZAR_M'),
      totalAssets: unavail('ZAR_M'),
      totalLiabilities: unavail('ZAR_M'),
      shareholdersEquity: unavail('ZAR_M'),
      operatingCashFlow: unavail('ZAR_M'),
      freeCashFlow: unavail('ZAR_M'),
      notice:
        'Verified financial statement data is unavailable until a licensed fundamentals feed is connected. Consult the company’s official investor relations page or audited annual report.',
    };
    res.json(empty);
  });

  // 6. Company-declared dividends
  app.get('/api/market/dividends', (req: Request, res: Response) => {
    const ticker = String(req.query.ticker || '').toUpperCase().trim();
    const mode = req.query.mode === 'sample' ? 'sample' : 'verified';
    if (ticker && !TICKER_RE.test(ticker)) {
      res.status(400).json({ error: 'Invalid ticker format.' });
      return;
    }
    if (mode === 'sample') {
      const all = getSampleDividends();
      res.json({
        mode: 'sample',
        classification: 'SAMPLE_DEMO',
        isSample: true,
        items: ticker ? all.filter((d) => d.ticker === ticker) : all,
        notice: 'Illustrative demo dividend declarations only. Always confirm actual declarations on JSE SENS. Future dividends are never guaranteed.',
      });
      return;
    }
    res.json({
      mode: 'verified',
      classification: 'UNAVAILABLE',
      isSample: false,
      items: [],
      notice: 'Company-declared dividend records require a connected verified corporate-actions feed. Confirm official declarations on JSE SENS. Your own recorded dividend payments remain available in My Recorded Dividend Income.',
    });
  });

  // 7. News headlines (allowlisted RSS feeds ONLY — never fabricated)
  app.get('/api/news', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const force = req.query.refresh === '1';
    if (!force && newsCache && Date.now() < newsCache.expiresAt) {
      res.json(newsCache.data);
      return;
    }
    const data = await fetchAllowlistedNews();
    newsCache = { data, expiresAt: Date.now() + 10 * 60_000 };
    res.json(data);
  });

  // 8. Stock Master Assistant (Educational Gemini Interactions API proxy)
  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute before asking another question.' });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
    };
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 1000) {
      res.status(400).json({ error: 'Please enter a question between 1 and 1,000 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'The optional Stock Master Assistant is not configured with a Gemini API key on the server. Add GEMINI_API_KEY in Settings > Secrets to enable it.',
      });
      return;
    }

    // Build stateless turn replay from validated client history (store: false prevents cross-user leakage)
    const rawHistory = Array.isArray(body?.history) ? body.history.slice(-8) : [];
    const inputSteps: Array<Record<string, unknown>> = [];
    for (const item of rawHistory) {
      const rec = item as { role?: unknown; text?: unknown };
      const role = rec?.role;
      const text = typeof rec?.text === 'string' ? rec.text.trim().slice(0, 1500) : '';
      if (!text) continue;
      if (role === 'user') {
        inputSteps.push({ type: 'user_input', content: [{ type: 'text', text }] });
      } else if (role === 'assistant') {
        inputSteps.push({ type: 'model_output', content: [{ type: 'text', text }] });
      }
    }
    inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: message }] });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input: inputSteps as any,
        system_instruction: ASSISTANT_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The assistant returned an empty response. Please rephrase your question and try again.' });
        return;
      }
      res.json({ reply, timestamp: new Date().toISOString() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant request failed.';
      console.error('Assistant error:', msg);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(403).json({ error: 'The Gemini API key was rejected. Please check GEMINI_API_KEY in Settings > Secrets.' });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({ error: 'Assistant quota is temporarily exhausted. Please try again later.' });
        return;
      }
      res.status(502).json({ error: 'Unable to reach the educational assistant right now. Please try again in a moment.' });
    }
  });

  // 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend static serving / Vite dev middleware
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use((_req: Request, res: Response) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Stock Master SA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
