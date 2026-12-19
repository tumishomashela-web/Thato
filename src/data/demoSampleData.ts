import type {
  CompanyFundamentals,
  DeclaredDividend,
  HistoricalPoint,
  HistoryRange,
  MarketIndexQuote,
  MarketQuote,
  SourcedMetric,
} from '../types/domain.ts';

/**
 * STRICT DEMO-MODE-ONLY ILLUSTRATIVE SAMPLE DATASET.
 *
 * Used ONLY when a user explicitly enables Demo Sample Mode (or practices inside
 * the Demo Trading simulator when no licensed market data provider is configured).
 * Every single returned record carries `isSample: true` and `classification: 'SAMPLE_DEMO'`.
 * Never represent these figures as real-time, delayed, or end-of-day live market data.
 */

const SAMPLE_SOURCE = 'Illustrative Demo Dataset (Not Live)';
const SAMPLE_LABEL = 'Sample (Demo)';

interface SampleSeed {
  price: number;
  prevClose: number;
  volume: number;
  marketCapZar: number | null;
}

const SAMPLE_QUOTES_SEED: Record<string, SampleSeed> = {
  NPN: { price: 4120.0, prevClose: 4065.0, volume: 312400, marketCapZar: 720_000_000_000 },
  PRX: { price: 785.5, prevClose: 778.0, volume: 1_140_200, marketCapZar: 1_950_000_000_000 },
  FSR: { price: 76.4, prevClose: 75.8, volume: 8_420_000, marketCapZar: 428_000_000_000 },
  SBK: { price: 228.5, prevClose: 225.2, volume: 2_610_000, marketCapZar: 382_000_000_000 },
  CPI: { price: 3180.0, prevClose: 3145.0, volume: 198_500, marketCapZar: 369_000_000_000 },
  ABG: { price: 174.2, prevClose: 175.9, volume: 2_190_000, marketCapZar: 147_000_000_000 },
  NED: { price: 282.0, prevClose: 284.5, volume: 1_045_000, marketCapZar: 138_000_000_000 },
  SLM: { price: 86.75, prevClose: 86.1, volume: 4_120_000, marketCapZar: 184_000_000_000 },
  DSY: { price: 188.4, prevClose: 185.0, volume: 1_480_000, marketCapZar: 127_000_000_000 },
  MTN: { price: 96.8, prevClose: 98.4, volume: 5_210_000, marketCapZar: 182_000_000_000 },
  VOD: { price: 108.6, prevClose: 107.9, volume: 1_930_000, marketCapZar: 225_000_000_000 },
  SHP: { price: 294.0, prevClose: 289.5, volume: 1_320_000, marketCapZar: 174_000_000_000 },
  CLS: { price: 372.5, prevClose: 370.0, volume: 490_000, marketCapZar: 89_000_000_000 },
  WHL: { price: 62.3, prevClose: 63.4, volume: 3_540_000, marketCapZar: 61_000_000_000 },
  SOL: { price: 104.5, prevClose: 107.8, volume: 4_680_000, marketCapZar: 67_000_000_000 },
  AGL: { price: 548.0, prevClose: 541.5, volume: 1_120_000, marketCapZar: 730_000_000_000 },
  BHG: { price: 482.0, prevClose: 486.0, volume: 820_000, marketCapZar: 2_440_000_000_000 },
  GFI: { price: 274.8, prevClose: 268.2, volume: 2_890_000, marketCapZar: 246_000_000_000 },
  ANG: { price: 468.0, prevClose: 461.0, volume: 910_000, marketCapZar: 197_000_000_000 },
  APN: { price: 168.9, prevClose: 171.2, volume: 1_050_000, marketCapZar: 75_000_000_000 },
  STX40: { price: 78.4, prevClose: 77.75, volume: 1_820_000, marketCapZar: null },
  STXIND: { price: 121.6, prevClose: 120.4, volume: 245_000, marketCapZar: null },
  SYGWD: { price: 68.9, prevClose: 68.3, volume: 1_310_000, marketCapZar: null },
  STXNDQ: { price: 224.0, prevClose: 221.8, volume: 412_000, marketCapZar: null },
};

const SAMPLE_INDICES_SEED: Array<{ code: string; name: string; value: number; prev: number }> = [
  { code: 'J200', name: 'FTSE/JSE Top 40', value: 78420.0, prev: 77890.0 },
  { code: 'J203', name: 'FTSE/JSE All Share', value: 86150.0, prev: 85640.0 },
  { code: 'J212', name: 'FTSE/JSE Financial 15', value: 21180.0, prev: 21040.0 },
  { code: 'J211', name: 'FTSE/JSE Industrial 25', value: 118940.0, prev: 117820.0 },
  { code: 'J210', name: 'FTSE/JSE Resources 10', value: 58310.0, prev: 58790.0 },
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getSampleQuotes(): Record<string, MarketQuote> {
  const out: Record<string, MarketQuote> = {};
  for (const [ticker, seed] of Object.entries(SAMPLE_QUOTES_SEED)) {
    const change = round2(seed.price - seed.prevClose);
    const changePct = seed.prevClose > 0 ? round2((change / seed.prevClose) * 100) : null;
    out[ticker] = {
      ticker,
      price: seed.price,
      previousClose: seed.prevClose,
      change,
      changePct,
      volume: seed.volume,
      marketCapZar: seed.marketCapZar,
      dayHigh: round2(Math.max(seed.price, seed.prevClose) * 1.012),
      dayLow: round2(Math.min(seed.price, seed.prevClose) * 0.989),
      currency: 'ZAR',
      classification: 'SAMPLE_DEMO',
      label: SAMPLE_LABEL,
      source: SAMPLE_SOURCE,
      lastUpdated: 'Sample reference — not live',
      isSample: true,
    };
  }
  return out;
}

export function getSampleIndices(): MarketIndexQuote[] {
  return SAMPLE_INDICES_SEED.map((idx) => {
    const change = round2(idx.value - idx.prev);
    const changePct = round2((change / idx.prev) * 100);
    return {
      code: idx.code,
      name: idx.name,
      value: idx.value,
      change,
      changePct,
      classification: 'SAMPLE_DEMO',
      label: SAMPLE_LABEL,
      source: SAMPLE_SOURCE,
      lastUpdated: 'Sample reference — not live',
      isSample: true,
    };
  });
}

function hashTicker(ticker: string): number {
  let h = 2166136261;
  for (let i = 0; i < ticker.length; i += 1) {
    h ^= ticker.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getSampleHistory(ticker: string, range: HistoryRange): HistoricalPoint[] {
  const seed = SAMPLE_QUOTES_SEED[ticker];
  if (!seed) return [];
  const daysMap: Record<HistoryRange, number> = {
    '1M': 22,
    '3M': 64,
    '6M': 126,
    '1Y': 252,
  };
  const count = daysMap[range];
  const h = hashTicker(ticker);
  const phase = (h % 314) / 100;
  const drift = ((h % 19) - 7) * 0.00055; // deterministic slight trend
  const volAmp = 0.018 + (h % 5) * 0.006;

  // Build backwards from a fixed anchor date so output is purely illustrative & deterministic
  const anchor = new Date('2026-12-17T00:00:00Z');
  const dates: string[] = [];
  const cursor = new Date(anchor);
  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  dates.reverse();

  // Compute raw factors ending at 1.0 on the final day so end price equals seed.price
  const raw: number[] = dates.map((_, i) => {
    const t = i / Math.max(1, count - 1);
    const wave1 = Math.sin(t * Math.PI * (2.5 + (h % 3)) + phase) * volAmp;
    const wave2 = Math.cos(t * Math.PI * 7.2 + phase * 1.7) * (volAmp * 0.35);
    return Math.exp(drift * i + wave1 + wave2);
  });
  const endFactor = raw[raw.length - 1] || 1;

  return dates.map((date, i) => ({
    date,
    close: round2(seed.price * (raw[i] / endFactor)),
    volume: Math.round(seed.volume * (0.78 + Math.abs(Math.sin(i * 0.9 + phase)) * 0.48)),
  }));
}

function metric(
  value: number | null,
  unit: SourcedMetric['unit'],
  period = 'FY2025 (Sample)',
  note?: string,
): SourcedMetric {
  return {
    value,
    unit,
    period,
    source: SAMPLE_SOURCE,
    dataDate: 'Sample Only (Not Live)',
    currency: 'ZAR',
    note,
  };
}

export function getSampleFundamentals(ticker: string): CompanyFundamentals {
  const isEtf = ['STX40', 'STXIND', 'SYGWD', 'STXNDQ'].includes(ticker);
  if (isEtf || !SAMPLE_QUOTES_SEED[ticker]) {
    const empty = (unit: SourcedMetric['unit']): SourcedMetric => ({
      value: null,
      unit,
      period: 'Not applicable',
      source: SAMPLE_SOURCE,
      dataDate: '—',
      currency: 'ZAR',
      note: isEtf ? 'Corporate income statements do not apply to index-tracking ETFs.' : 'No sample dataset available.',
    });
    return {
      ticker,
      available: false,
      classification: 'SAMPLE_DEMO',
      isSample: true,
      revenue: empty('ZAR_M'),
      netProfit: empty('ZAR_M'),
      eps: empty('ZAR_PER_SHARE'),
      dividendPerShareAnnual: empty('ZAR_PER_SHARE'),
      totalDebt: empty('ZAR_M'),
      totalAssets: empty('ZAR_M'),
      totalLiabilities: empty('ZAR_M'),
      shareholdersEquity: empty('ZAR_M'),
      operatingCashFlow: empty('ZAR_M'),
      freeCashFlow: empty('ZAR_M'),
      notice: isEtf
        ? 'ETFs track underlying baskets of securities rather than reporting company revenue or earnings per share.'
        : 'No illustrative fundamentals are stored for this ticker.',
    };
  }

  // Deterministic illustrative profiles (in ZAR millions for totals, ZAR for per-share)
  const presets: Record<string, {
    rev: number; profit: number; eps: number | null; dps: number | null;
    debt: number | null; assets: number; liab: number; equity: number; ocf: number; fcf: number | null;
    period?: string;
  }> = {
    FSR: { rev: 142000, profit: 38200, eps: 6.82, dps: 4.15, debt: null, assets: 2_310_000, liab: 2_095_000, equity: 215_000, ocf: 41_200, fcf: null },
    SBK: { rev: 178500, profit: 43900, eps: 26.4, dps: 14.6, debt: null, assets: 3_120_000, liab: 2_845_000, equity: 275_000, ocf: 48_500, fcf: null },
    CPI: { rev: 41200, profit: 11800, eps: 102.5, dps: 51.0, debt: null, assets: 218_000, liab: 169_000, equity: 49_000, ocf: 14_100, fcf: null },
    SHP: { rev: 241000, profit: 6950, eps: 12.6, dps: 7.15, debt: 46_200, assets: 118_400, liab: 89_800, equity: 28_600, ocf: 15_800, fcf: 7_900 },
    MTN: { rev: 216000, profit: 4100, eps: 2.25, dps: 3.3, debt: 108_000, assets: 415_000, liab: 279_000, equity: 136_000, ocf: 54_200, fcf: 18_600 },
    SOL: { rev: 272000, profit: -1850, eps: -2.95, dps: 2.0, debt: 116_000, assets: 365_000, liab: 204_000, equity: 161_000, ocf: 38_400, fcf: 9_100 },
    NPN: { rev: 118000, profit: 29400, eps: 168.0, dps: 12.0, debt: 285_000, assets: 1_120_000, liab: 412_000, equity: 708_000, ocf: 22_800, fcf: 14_200 },
  };

  const p = presets[ticker];
  if (p) {
    const isBank = ['FSR', 'SBK', 'CPI'].includes(ticker);
    return {
      ticker,
      available: true,
      classification: 'SAMPLE_DEMO',
      isSample: true,
      revenue: metric(p.rev, 'ZAR_M', p.period),
      netProfit: metric(p.profit, 'ZAR_M', p.period),
      eps: metric(p.eps, 'ZAR_PER_SHARE', p.period),
      dividendPerShareAnnual: metric(p.dps, 'ZAR_PER_SHARE', p.period),
      totalDebt: metric(
        p.debt,
        'ZAR_M',
        p.period,
        isBank ? 'Standard debt-to-equity is not directly comparable for deposit-taking banks.' : undefined,
      ),
      totalAssets: metric(p.assets, 'ZAR_M', p.period),
      totalLiabilities: metric(p.liab, 'ZAR_M', p.period),
      shareholdersEquity: metric(p.equity, 'ZAR_M', p.period),
      operatingCashFlow: metric(p.ocf, 'ZAR_M', p.period),
      freeCashFlow: metric(
        p.fcf,
        'ZAR_M',
        p.period,
        isBank ? 'Free cash flow is omitted for banks because customer deposits distort working capital.' : undefined,
      ),
      notice: 'Illustrative demo dataset only. Connect a licensed fundamentals provider before relying on any figure for research.',
    };
  }

  // Deterministic scale from sample seed for remaining catalog equities
  const seed = SAMPLE_QUOTES_SEED[ticker];
  const mcapM = Math.round((seed.marketCapZar ?? 50_000_000_000) / 1_000_000);
  const h = hashTicker(ticker);
  const rev = Math.round(mcapM * (0.45 + (h % 5) * 0.14));
  const profit = Math.round(rev * (0.06 + (h % 4) * 0.03));
  const eps = round2(seed.price / (10 + (h % 11)));
  const dps = round2(eps * (0.35 + (h % 4) * 0.08));
  const equity = Math.round(mcapM * 0.52);
  const debt = Math.round(equity * (0.32 + (h % 5) * 0.15));
  const liab = Math.round(debt * 1.45);
  const assets = equity + liab;
  const ocf = Math.round(profit * 1.35);
  const fcf = Math.round(ocf * 0.58);

  return {
    ticker,
    available: true,
    classification: 'SAMPLE_DEMO',
    isSample: true,
    revenue: metric(rev, 'ZAR_M'),
    netProfit: metric(profit, 'ZAR_M'),
    eps: metric(eps, 'ZAR_PER_SHARE'),
    dividendPerShareAnnual: metric(dps, 'ZAR_PER_SHARE'),
    totalDebt: metric(debt, 'ZAR_M'),
    totalAssets: metric(assets, 'ZAR_M'),
    totalLiabilities: metric(liab, 'ZAR_M'),
    shareholdersEquity: metric(equity, 'ZAR_M'),
    operatingCashFlow: metric(ocf, 'ZAR_M'),
    freeCashFlow: metric(fcf, 'ZAR_M'),
    notice: 'Illustrative demo dataset only. Connect a licensed fundamentals provider before relying on any figure for research.',
  };
}

export function getSampleDividends(): DeclaredDividend[] {
  const rows: Array<Omit<DeclaredDividend, 'classification' | 'source' | 'isSample' | 'currency'>> = [
    { id: 'smp-fsr-1', ticker: 'FSR', companyName: 'FirstRand Limited', dividendType: 'Final', declarationDate: '2026-09-10', exDividendDate: '2026-10-07', paymentDate: '2026-10-12', grossAmountPerShare: 2.15 },
    { id: 'smp-sbk-1', ticker: 'SBK', companyName: 'Standard Bank Group Limited', dividendType: 'Interim', declarationDate: '2026-08-14', exDividendDate: '2026-09-09', paymentDate: '2026-09-14', grossAmountPerShare: 7.45 },
    { id: 'smp-cpi-1', ticker: 'CPI', companyName: 'Capitec Bank Holdings Limited', dividendType: 'Interim', declarationDate: '2026-10-01', exDividendDate: '2026-10-21', paymentDate: '2026-10-26', grossAmountPerShare: 20.8 },
    { id: 'smp-shp-1', ticker: 'SHP', companyName: 'Shoprite Holdings Limited', dividendType: 'Final', declarationDate: '2026-09-02', exDividendDate: '2026-09-23', paymentDate: '2026-09-28', grossAmountPerShare: 4.48 },
    { id: 'smp-abg-1', ticker: 'ABG', companyName: 'Absa Group Limited', dividendType: 'Interim', declarationDate: '2026-08-18', exDividendDate: '2026-09-16', paymentDate: '2026-09-21', grossAmountPerShare: 6.85 },
    { id: 'smp-ned-1', ticker: 'NED', companyName: 'Nedbank Group Limited', dividendType: 'Interim', declarationDate: '2026-08-05', exDividendDate: '2026-09-02', paymentDate: '2026-09-07', grossAmountPerShare: 9.7 },
    { id: 'smp-vod-1', ticker: 'VOD', companyName: 'Vodacom Group Limited', dividendType: 'Interim', declarationDate: '2026-11-10', exDividendDate: '2026-12-02', paymentDate: '2026-12-07', grossAmountPerShare: 2.85 },
    { id: 'smp-stx40-1', ticker: 'STX40', companyName: 'Satrix 40 ETF', dividendType: 'Distribution', declarationDate: '2026-09-28', exDividendDate: '2026-10-14', paymentDate: '2026-10-19', grossAmountPerShare: 0.92 },
    { id: 'smp-cls-1', ticker: 'CLS', companyName: 'Clicks Group Limited', dividendType: 'Final', declarationDate: '2026-10-22', exDividendDate: '2027-01-20', paymentDate: '2027-01-25', grossAmountPerShare: 5.66 },
    { id: 'smp-gfi-1', ticker: 'GFI', companyName: 'Gold Fields Limited', dividendType: 'Interim', declarationDate: '2026-08-21', exDividendDate: '2026-09-09', paymentDate: '2026-09-14', grossAmountPerShare: 3.1 },
  ];
  return rows.map((r) => ({
    ...r,
    currency: 'ZAR',
    classification: 'SAMPLE_DEMO',
    source: SAMPLE_SOURCE,
    isSample: true,
  }));
}
