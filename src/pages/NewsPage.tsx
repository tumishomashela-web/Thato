import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw, Search } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db } from '../lib/firebase';
import { OFFICIAL_SA_SOURCES } from '../data/jseCatalog';
import type { NewsSourceRecord, OfficialSource } from '../types/domain';
import { formatTimestamp, isSafeHttpsUrl } from '../utils/finance';

export function NewsPage() {
  const { news, newsLoading, refreshNews, catalog, navigate, platformConfig, openReportModal } = useApp();

  const [search, setSearch] = useState('');
  const [tickerFilter, setTickerFilter] = useState('');
  const [publisherFilter, setPublisherFilter] = useState('');
  const [customSources, setCustomSources] = useState<OfficialSource[]>([]);

  const loadCustomSources = useCallback(async () => {
    try {
      const snap = await getDocs(
        query(collection(db, 'newsSources'), where('active', '==', true), limit(50)),
      );
      const rows: OfficialSource[] = snap.docs
        .map((d) => {
          const data = d.data() as Omit<NewsSourceRecord, 'id'>;
          return {
            id: d.id,
            name: data.name,
            url: data.url,
            category: data.category,
            description: data.disclosureNote || (data.feedType === 'RSS' ? 'Added RSS/directory reference.' : 'Added official reference link.'),
            isSponsored: Boolean(data.isSponsored),
            disclosureNote: data.disclosureNote || undefined,
          };
        })
        .filter((s) => isSafeHttpsUrl(s.url));
      setCustomSources(rows);
    } catch {
      setCustomSources([]);
    }
  }, []);

  useEffect(() => {
    void loadCustomSources();
  }, [loadCustomSources]);

  const publishers = useMemo(() => {
    const set = new Set<string>();
    for (const item of news?.items ?? []) set.add(item.publisher);
    return Array.from(set).sort();
  }, [news]);

  const filteredArticles = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (news?.items ?? []).filter((item) => {
      if (!isSafeHttpsUrl(item.url)) return false;
      if (publisherFilter && item.publisher !== publisherFilter) return false;
      if (tickerFilter && !item.tickers.includes(tickerFilter)) return false;
      if (term) {
        const hay = `${item.headline} ${item.publisher} ${item.tickers.join(' ')}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [news, publisherFilter, search, tickerFilter]);

  const allSources = useMemo(() => [...OFFICIAL_SA_SOURCES, ...customSources], [customSources]);

  const categoryLabel = (cat: OfficialSource['category']) =>
    cat === 'EXCHANGE'
      ? 'Exchange'
      : cat === 'OFFICIAL_REGULATOR'
        ? 'Regulator / Authority'
        : 'News Publisher';

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            Market News
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            Headlines, publisher names, publication dates, and direct original links from allowlisted South African sources.
            Stock Master SA never copies full copyrighted articles or fabricates news.
          </p>
        </div>
        <button
          type="button"
          disabled={newsLoading}
          onClick={() => void refreshNews(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-[#0B192C] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${newsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{newsLoading ? 'Checking feeds...' : 'Refresh headlines'}</span>
        </button>
      </header>

      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search headlines, publishers, or tickers..."
              aria-label="Search market news"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={tickerFilter}
              onChange={(e) => setTickerFilter(e.target.value)}
              aria-label="Filter news by ticker"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All companies</option>
              {catalog.map((c) => (
                <option key={c.ticker} value={c.ticker}>
                  {c.ticker} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={publisherFilter}
              onChange={(e) => setPublisherFilter(e.target.value)}
              aria-label="Filter news by publisher"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All publishers</option>
              {publishers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            {news?.message || 'Checking allowlisted South African RSS headline feeds...'}
          </span>
          {news?.lastCheckedAt && (
            <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap">
              Checked {formatTimestamp(news.lastCheckedAt)}
            </span>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {newsLoading && !news ? (
          <div className="p-8 text-sm text-slate-500">Loading headlines from allowlisted feeds...</div>
        ) : filteredArticles.length === 0 ? (
          <div className="p-8 space-y-3">
            <h2 className="text-base font-bold text-[#0B192C]">
              {news?.status === 'unavailable'
                ? 'External headline feeds are currently unavailable'
                : 'No headlines match your current filter'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {news?.status === 'unavailable'
                ? 'Stock Master SA does not invent or substitute placeholder market news. Use the verified official South African sources directory below to read announcements and financial reporting directly.'
                : 'Clear your search or ticker filter, or click Refresh headlines to check again.'}
            </p>
            {(search || tickerFilter || publisherFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTickerFilter('');
                  setPublisherFilter('');
                }}
                className="text-xs font-semibold text-[#047857] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {filteredArticles.map((article, idx) => (
              <li key={`${article.id}-${article.url}-${idx}`} className="p-5 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#0B192C]">{article.publisher}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {article.publishedAt ? formatTimestamp(article.publishedAt) : 'Date unavailable'}
                      </span>
                      {article.isSponsored && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#9A6F14]">Sponsored</span>
                        </>
                      )}
                    </p>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1.5 text-base font-bold text-[#0B192C] hover:text-[#047857] leading-snug"
                    >
                      <span>{article.headline}</span>
                      <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0 text-slate-400" aria-hidden="true" />
                    </a>
                    {article.tickers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs">
                        <span className="text-slate-500">Mentioned:</span>
                        {article.tickers.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => navigate('company', t)}
                            className="font-mono font-semibold text-[#047857] hover:underline"
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                    {article.disclosure && (
                      <p className="text-[11px] text-[#9A6F14]">{article.disclosure}</p>
                    )}
                  </div>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[#0B192C] hover:text-[#047857] whitespace-nowrap shrink-0 sm:mt-1"
                  >
                    Read at source →
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0B192C]">Official South African Market Sources</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Direct links to official exchange announcements, regulators, and financial publishers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openReportModal('')}
            className="text-xs font-medium text-slate-600 hover:text-[#0B192C] underline underline-offset-2 whitespace-nowrap"
          >
            Report a broken link or suspicious source
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {allSources.map((src) => (
            <a
              key={src.id}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                  <span>{categoryLabel(src.category)}</span>
                  {src.isSponsored && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#9A6F14]">Sponsored</span>
                    </>
                  )}
                </p>
                <h3 className="text-sm font-bold text-[#0B192C] flex items-center justify-between gap-2">
                  <span>{src.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{src.description}</p>
              </div>
              {src.isSponsored && src.disclosureNote && (
                <p className="text-[11px] text-[#9A6F14] pt-2 border-t border-slate-100">
                  Disclosure: {src.disclosureNote}
                </p>
              )}
            </a>
          ))}
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          {platformConfig.sponsoredDisclosureText}
        </p>
      </section>
    </div>
  );
}
