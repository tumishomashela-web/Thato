import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatNumber, formatTimestamp, isSafeHttpsUrl } from '../utils/finance';
import { DataStatusText, DeltaText, SampleModeBar } from '../components/Brand';
import { PriceChart } from '../components/PriceChart';

type SortKey = 'ticker' | 'price' | 'changePct' | 'volume';

export function MarketsPage() {
  const { catalog, snapshot, navigate, news, setSampleMode, platformConfig, sampleMode } = useApp();
  const [search, setSearch] = useState('');
  const [instrumentFilter, setInstrumentFilter] = useState<'ALL' | 'EQUITY' | 'ETF'>('ALL');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('ticker');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [chartTicker, setChartTicker] = useState('STX40');

  const quotes = snapshot?.quotes ?? {};
  const indices = snapshot?.indices ?? [];
  const session = snapshot?.session;

  const sectors = useMemo(() => {
    const s = new Set(catalog.map((c) => c.sector));
    return ['ALL', ...Array.from(s).sort()];
  }, [catalog]);

  const filtered = useMemo(() => {
    const qStr = search.trim().toLowerCase();
    const list = catalog.filter((c) => {
      if (instrumentFilter !== 'ALL' && c.instrumentType !== instrumentFilter) return false;
      if (sectorFilter !== 'ALL' && c.sector !== sectorFilter) return false;
      if (!qStr) return true;
      return (
        c.ticker.toLowerCase().includes(qStr) ||
        c.name.toLowerCase().includes(qStr) ||
        c.sector.toLowerCase().includes(qStr)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      if (sortKey === 'ticker') return a.ticker.localeCompare(b.ticker) * mult;
      const qa = quotes[a.ticker];
      const qb = quotes[b.ticker];
      const va = sortKey === 'price' ? qa?.price : sortKey === 'changePct' ? qa?.changePct : qa?.volume;
      const vb = sortKey === 'price' ? qb?.price : sortKey === 'changePct' ? qb?.changePct : qb?.volume;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      return (va - vb) * mult;
    });
  }, [catalog, instrumentFilter, quotes, search, sectorFilter, sortDir, sortKey]);

  const pricedList = useMemo(
    () => catalog.filter((c) => quotes[c.ticker]?.price !== null && quotes[c.ticker]?.changePct !== null),
    [catalog, quotes],
  );

  const topGainers = useMemo(
    () => [...pricedList].sort((a, b) => (quotes[b.ticker]?.changePct ?? 0) - (quotes[a.ticker]?.changePct ?? 0)).slice(0, 4),
    [pricedList, quotes],
  );

  const topLosers = useMemo(
    () => [...pricedList].sort((a, b) => (quotes[a.ticker]?.changePct ?? 0) - (quotes[b.ticker]?.changePct ?? 0)).slice(0, 4),
    [pricedList, quotes],
  );

  const mostActive = useMemo(
    () =>
      [...catalog]
        .filter((c) => (quotes[c.ticker]?.volume ?? 0) > 0)
        .sort((a, b) => (quotes[b.ticker]?.volume ?? 0) - (quotes[a.ticker]?.volume ?? 0))
        .slice(0, 4),
    [catalog, quotes],
  );

  function toggleSort(next: SortKey) {
    if (sortKey === next) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(next);
      setSortDir(next === 'ticker' ? 'asc' : 'desc');
    }
  }

  return (
    <div className="space-y-6">
      <SampleModeBar />

      {/* JSE Market Session Summary */}
      <section className="bg-[#0B192C] text-white rounded-xl p-5 sm:p-6 border border-[#1B3556]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <p className="text-xs text-slate-400">JSE session status</p>
            <p className="mt-1 text-base font-bold text-white">{session?.label ?? 'Loading...'}</p>
            <p className="mt-0.5 text-xs text-slate-300">{session?.sastTimeLabel} · {session?.sastDateLabel}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Standard equity hours</p>
            <p className="mt-1 text-sm font-semibold font-mono tabular-nums text-white">09:00 – 16:50 SAST</p>
            <p className="mt-0.5 text-xs text-slate-400">Mon–Fri, excl. SA public holidays</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Feed classification</p>
            <p className="mt-1 text-sm font-semibold">
              <DataStatusText classification={snapshot?.classification ?? 'UNAVAILABLE'} tone="dark" />
            </p>
            <p className="mt-0.5 text-xs text-slate-400 truncate">{snapshot?.providerName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Last updated</p>
            <p className="mt-1 text-sm font-mono tabular-nums text-white">
              {sampleMode ? 'Sample reference' : formatTimestamp(snapshot?.fetchedAt)}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">Never displays invented live prices</p>
          </div>
        </div>
        {snapshot?.notice && (
          <p className="mt-4 pt-3 border-t border-[#1B3556] text-xs text-slate-300 leading-relaxed">
            {snapshot.notice}
          </p>
        )}
      </section>

      {/* Available JSE Market Indices */}
      <section aria-labelledby="indices-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="indices-heading" className="text-base font-bold text-[#0B192C]">Available JSE indices</h2>
          <span className="text-xs text-slate-500">
            <DataStatusText classification={indices[0]?.classification ?? 'UNAVAILABLE'} />
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {indices.map((idx) => (
            <div key={idx.code} className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-mono text-slate-500">{idx.code}</p>
              <p className="text-sm font-semibold text-[#0B192C] mt-0.5 truncate">{idx.name}</p>
              <p className="mt-2.5 text-lg font-mono tabular-nums font-semibold text-[#0B192C]">
                {idx.value !== null ? idx.value.toLocaleString('en-ZA', { maximumFractionDigits: 2 }) : 'Unavailable'}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                <DeltaText pct={idx.changePct} />
                {idx.change !== null && (
                  <span className="font-mono tabular-nums text-slate-500">
                    {idx.change > 0 ? '+' : ''}{idx.change.toFixed(0)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Chart Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-[#0B192C]">Historical chart</h2>
          <select
            aria-label="Select security for chart"
            value={chartTicker}
            onChange={(e) => setChartTicker(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-[#0B192C]"
          >
            {catalog.map((c) => (
              <option key={c.ticker} value={c.ticker}>
                {c.ticker} — {c.name}
              </option>
            ))}
          </select>
        </div>
        <PriceChart ticker={chartTicker} height={290} />
      </section>

      {/* Top Gainers, Top Losers, Most Active */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <MoverPanel
          title="Top gainers"
          items={topGainers}
          quotes={quotes}
          metric="change"
          onSelect={(t) => navigate('company', t)}
          onEnableSample={platformConfig.demoModeEnabled && !sampleMode ? () => setSampleMode(true) : undefined}
        />
        <MoverPanel
          title="Top losers"
          items={topLosers}
          quotes={quotes}
          metric="change"
          onSelect={(t) => navigate('company', t)}
          onEnableSample={platformConfig.demoModeEnabled && !sampleMode ? () => setSampleMode(true) : undefined}
        />
        <MoverPanel
          title="Most actively traded"
          items={mostActive}
          quotes={quotes}
          metric="volume"
          onSelect={(t) => navigate('company', t)}
          onEnableSample={platformConfig.demoModeEnabled && !sampleMode ? () => setSampleMode(true) : undefined}
        />
      </section>

      {/* Listed Companies Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B192C]">Listed shares & ETFs</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filtered.length} of {catalog.length} tracked instruments
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter ticker or name..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
              {(['ALL', 'EQUITY', 'ETF'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setInstrumentFilter(t)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                    instrumentFilter === t ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t === 'ALL' ? 'All' : t === 'EQUITY' ? 'Equities' : 'ETFs'}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter by sector"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {sectors.map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'All sectors' : s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-600 font-medium">
                <th className="py-3 px-5">
                  <button type="button" onClick={() => toggleSort('ticker')} className="inline-flex items-center gap-1 hover:text-[#0B192C]">
                    <span>Company</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort('price')} className="inline-flex items-center gap-1 hover:text-[#0B192C]">
                    <span>Price</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">Prev close</th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => toggleSort('changePct')} className="inline-flex items-center gap-1 hover:text-[#0B192C]">
                    <span>Daily %</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right hidden md:table-cell">
                  <button type="button" onClick={() => toggleSort('volume')} className="inline-flex items-center gap-1 hover:text-[#0B192C]">
                    <span>Volume</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-5 text-right">Data label</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((c) => {
                const q = quotes[c.ticker];
                return (
                  <tr
                    key={c.ticker}
                    onClick={() => navigate('company', c.ticker)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5">
                      <p className="font-semibold text-[#0B192C]">
                        <span className="font-mono">{c.ticker}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span className="font-normal">{c.name}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {c.sector} · {c.instrumentType} · {c.exchange}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0B192C] whitespace-nowrap">
                      {formatCurrency(q?.price, c.currency)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatCurrency(q?.previousClose, c.currency)}
                    </td>
                    <td className="py-3 px-3 text-right text-xs whitespace-nowrap">
                      <DeltaText pct={q?.changePct} />
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 hidden md:table-cell whitespace-nowrap">
                      {q?.volume !== null && q?.volume !== undefined ? formatNumber(q.volume, 0) : 'Unavailable'}
                    </td>
                    <td className="py-3 px-5 text-right text-xs whitespace-nowrap">
                      <DataStatusText classification={q?.classification ?? 'UNAVAILABLE'} />
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    No instruments match your filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Market News Compact Feed */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-[#0B192C]">Latest market news</h2>
          <button type="button" onClick={() => navigate('news')} className="text-xs font-medium text-[#047857] hover:underline whitespace-nowrap">
            Open News Centre
          </button>
        </div>
        {news && news.items.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {news.items.slice(0, 4).map((item) => (
              <a
                key={item.id}
                href={isSafeHttpsUrl(item.url) ? item.url : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 flex items-start justify-between gap-3 hover:text-[#047857]"
              >
                <div>
                  <p className="text-sm font-medium text-[#0B192C]">{item.headline}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.publisher} · {formatTimestamp(item.publishedAt)}
                  </p>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              </a>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-600">{news?.message || 'No live RSS headlines reachable right now.'}</p>
        )}
      </section>
    </div>
  );
}

function MoverPanel({
  title,
  items,
  quotes,
  metric,
  onSelect,
  onEnableSample,
}: {
  title: string;
  items: { ticker: string; name: string; currency: 'ZAR' | 'USD' | 'GBP' | 'EUR' }[];
  quotes: Record<string, { price: number | null; changePct: number | null; volume: number | null }>;
  metric: 'change' | 'volume';
  onSelect: (ticker: string) => void;
  onEnableSample?: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <h3 className="text-sm font-bold text-[#0B192C]">{title}</h3>
      {items.length === 0 ? (
        <div className="mt-3 text-xs text-slate-500 space-y-2">
          <p>Unavailable — no verified market quotes are currently connected.</p>
          {onEnableSample && (
            <button type="button" onClick={onEnableSample} className="text-[#9A6F14] font-medium hover:underline">
              Switch to Demo sample
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 divide-y divide-slate-100">
          {items.map((c) => {
            const q = quotes[c.ticker];
            return (
              <button
                key={c.ticker}
                type="button"
                onClick={() => onSelect(c.ticker)}
                className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 px-1 rounded transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-[#0B192C]">{c.ticker}</p>
                  <p className="text-xs text-slate-500 truncate">{c.name}</p>
                </div>
                <div className="text-right text-xs shrink-0">
                  <p className="font-mono tabular-nums text-[#0B192C]">{formatCurrency(q?.price, c.currency)}</p>
                  {metric === 'change' ? (
                    <DeltaText pct={q?.changePct} />
                  ) : (
                    <p className="font-mono tabular-nums text-slate-500">{formatNumber(q?.volume, 0)} vol</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
