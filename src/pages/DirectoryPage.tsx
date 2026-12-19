import React, { useMemo, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/finance';
import { DataStatusText, DeltaText, SampleModeBar } from '../components/Brand';

export function DirectoryPage() {
  const { catalog, snapshot, navigate } = useApp();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'EQUITY' | 'ETF' | 'ETN'>('ALL');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'South Africa' | 'International'>('ALL');

  const quotes = snapshot?.quotes ?? {};
  const sectors = useMemo(() => ['ALL', ...Array.from(new Set(catalog.map((c) => c.sector))).sort()], [catalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((c) => {
      if (typeFilter !== 'ALL' && c.instrumentType !== typeFilter) return false;
      if (sectorFilter !== 'ALL' && c.sector !== sectorFilter) return false;
      if (regionFilter !== 'ALL' && c.exposureRegion !== regionFilter) return false;
      if (!q) return true;
      return (
        c.ticker.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q)
      );
    });
  }, [catalog, regionFilter, search, sectorFilter, typeFilter]);

  return (
    <div className="space-y-6">
      <SampleModeBar />

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0B192C]">JSE company & ETF directory</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Reference directory covering JSE-listed equities and ETFs, structured to support ETNs and future international listings.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filtered.length} of {catalog.length} listed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, ticker, sector, or industry..."
              className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="md:col-span-3">
            <div className="flex items-center p-1 bg-slate-100 rounded-lg h-[44px]">
              {(['ALL', 'EQUITY', 'ETF'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`flex-1 h-full text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    typeFilter === t ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t === 'ALL' ? 'All' : t === 'EQUITY' ? 'Equities' : 'ETFs'}
                </button>
              ))}
            </div>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Filter sector"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {sectors.map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'All sectors' : s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Filter exposure region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value as typeof regionFilter)}
              className="w-full min-h-[44px] px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">All exposure</option>
              <option value="South Africa">South Africa</option>
              <option value="International">International</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {filtered.map((c) => {
          const q = quotes[c.ticker];
          return (
            <button
              key={c.ticker}
              type="button"
              onClick={() => navigate('company', c.ticker)}
              className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
            >
              <div className="min-w-0 max-w-2xl">
                <p className="text-base font-bold text-[#0B192C]">
                  <span className="font-mono text-[#047857]">{c.ticker}</span>
                  <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                  <span>{c.name}</span>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {c.exchange} · {c.instrumentType} · {c.sector} · {c.industry} · Exposure: {c.exposureRegion}
                </p>
                <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">{c.description}</p>
              </div>
              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0">
                <p className="font-mono tabular-nums text-base font-semibold text-[#0B192C]">
                  {formatCurrency(q?.price, c.currency)}
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <DeltaText pct={q?.changePct} />
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <DataStatusText classification={q?.classification ?? 'UNAVAILABLE'} />
                  <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:inline" />
                </div>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="p-10 text-center text-sm text-slate-500">
            No companies or ETFs matched your search. Clear filters to view the full JSE directory.
          </div>
        )}
      </div>
    </div>
  );
}
