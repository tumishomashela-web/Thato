import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { CompanyFundamentals, SourcedMetric } from '../types/domain';
import {
  computeSafeDebtToEquity,
  computeSafeDividendYield,
  computeSafePeRatio,
  formatCompactCurrency,
  formatCurrency,
} from '../utils/finance';
import { DataStatusText, SampleModeBar } from '../components/Brand';
import { PriceChart } from '../components/PriceChart';

function formatMetric(m: SourcedMetric): string {
  if (m.value === null || !Number.isFinite(m.value)) return 'Unavailable';
  if (m.unit === 'ZAR_M') return formatCompactCurrency(m.value * 1_000_000, m.currency);
  if (m.unit === 'ZAR_PER_SHARE' || m.unit === 'ZAR') return formatCurrency(m.value, m.currency);
  if (m.unit === 'PCT') return `${m.value.toFixed(2)}%`;
  return `${m.value.toFixed(2)}×`;
}

export function ResearchPage() {
  const { catalog, activeTicker, snapshot, sampleMode, setSampleMode, platformConfig } = useApp();
  const [primaryTicker, setPrimaryTicker] = useState(activeTicker || 'SHP');
  const [compareTicker, setCompareTicker] = useState<string>('');
  const [primaryData, setPrimaryData] = useState<CompanyFundamentals | null>(null);
  const [compareData, setCompareData] = useState<CompanyFundamentals | null>(null);

  useEffect(() => {
    if (activeTicker && catalog.some((c) => c.ticker === activeTicker)) {
      setPrimaryTicker(activeTicker);
    }
  }, [activeTicker, catalog]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const qs = sampleMode ? '?mode=sample' : '';
      try {
        const res = await fetch(`/api/market/fundamentals/${encodeURIComponent(primaryTicker)}${qs}`);
        if (!cancelled && res.ok) setPrimaryData((await res.json()) as CompanyFundamentals);
      } catch {
        if (!cancelled) setPrimaryData(null);
      }
      if (compareTicker) {
        try {
          const res2 = await fetch(`/api/market/fundamentals/${encodeURIComponent(compareTicker)}${qs}`);
          if (!cancelled && res2.ok) setCompareData((await res2.json()) as CompanyFundamentals);
        } catch {
          if (!cancelled) setCompareData(null);
        }
      } else {
        setCompareData(null);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [primaryTicker, compareTicker, sampleMode]);

  const quotes = snapshot?.quotes ?? {};
  const q1 = quotes[primaryTicker];
  const q2 = compareTicker ? quotes[compareTicker] : undefined;

  const pe1 = computeSafePeRatio(q1, primaryData);
  const dy1 = computeSafeDividendYield(q1, primaryData);
  const de1 = computeSafeDebtToEquity(primaryData);

  const pe2 = compareTicker ? computeSafePeRatio(q2, compareData) : null;
  const dy2 = compareTicker ? computeSafeDividendYield(q2, compareData) : null;
  const de2 = compareTicker ? computeSafeDebtToEquity(compareData) : null;

  const rows: Array<{ section: string; label: string; key: keyof Pick<CompanyFundamentals, 'revenue' | 'netProfit' | 'eps' | 'dividendPerShareAnnual' | 'totalAssets' | 'totalLiabilities' | 'shareholdersEquity' | 'totalDebt' | 'operatingCashFlow' | 'freeCashFlow'> }> = [
    { section: 'Income Statement', label: 'Revenue', key: 'revenue' },
    { section: 'Income Statement', label: 'Net profit', key: 'netProfit' },
    { section: 'Income Statement', label: 'Earnings per share (EPS)', key: 'eps' },
    { section: 'Income Statement', label: 'Annual dividend per share', key: 'dividendPerShareAnnual' },
    { section: 'Balance Sheet', label: 'Total assets', key: 'totalAssets' },
    { section: 'Balance Sheet', label: 'Total liabilities', key: 'totalLiabilities' },
    { section: 'Balance Sheet', label: 'Shareholders’ equity', key: 'shareholdersEquity' },
    { section: 'Balance Sheet', label: 'Total debt', key: 'totalDebt' },
    { section: 'Cash Flow', label: 'Operating cash flow', key: 'operatingCashFlow' },
    { section: 'Cash Flow', label: 'Free cash flow', key: 'freeCashFlow' },
  ];

  const primaryCompany = catalog.find((c) => c.ticker === primaryTicker);

  return (
    <div className="space-y-6">
      <SampleModeBar />

      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0B192C]">Stock Research Centre</h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-2xl">
              Every financial metric reports its period, source, and data date. Derived ratios are intentionally withheld whenever underlying inputs are missing, negative, or incompatible.
            </p>
          </div>
          {!sampleMode && platformConfig.demoModeEnabled && (
            <button
              type="button"
              onClick={() => setSampleMode(true)}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E] whitespace-nowrap self-start md:self-auto"
            >
              Inspect with Demo Sample Data
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="res-primary" className="block text-xs font-medium text-slate-700 mb-1">
              Primary security
            </label>
            <select
              id="res-primary"
              value={primaryTicker}
              onChange={(e) => setPrimaryTicker(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {catalog.map((c) => (
                <option key={c.ticker} value={c.ticker}>
                  {c.ticker} — {c.name} ({c.instrumentType})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="res-compare" className="block text-xs font-medium text-slate-700 mb-1">
              Compare with (optional)
            </label>
            <select
              id="res-compare"
              value={compareTicker}
              onChange={(e) => setCompareTicker(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">None (single view)</option>
              {catalog
                .filter((c) => c.ticker !== primaryTicker)
                .map((c) => (
                  <option key={c.ticker} value={c.ticker}>
                    {c.ticker} — {c.name} ({c.instrumentType})
                  </option>
                ))}
            </select>
          </div>
        </div>
      </section>

      {/* Guarded Derived Ratios */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <RatioBox
          label="Price-to-Earnings (P/E)"
          ticker={primaryTicker}
          primary={pe1}
          compareTicker={compareTicker}
          compare={pe2}
          formula="Share price ÷ EPS (same currency, EPS > 0)"
        />
        <RatioBox
          label="Dividend yield (trailing)"
          ticker={primaryTicker}
          primary={dy1}
          compareTicker={compareTicker}
          compare={dy2}
          formula="Annual DPS ÷ Share price (same currency)"
        />
        <RatioBox
          label="Debt-to-Equity"
          ticker={primaryTicker}
          primary={de1}
          compareTicker={compareTicker}
          compare={de2}
          formula="Total debt ÷ Shareholders’ equity (matching period)"
        />
      </section>

      {/* Full Sourced Financial Metrics Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B192C]">
              Financial statements — {primaryTicker} {primaryCompany ? `(${primaryCompany.name})` : ''}
            </h3>
            {primaryData?.notice && <p className="text-xs text-slate-500 mt-0.5">{primaryData.notice}</p>}
          </div>
          <span className="text-xs">
            <DataStatusText classification={primaryData?.classification ?? 'UNAVAILABLE'} />
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-600 font-medium">
                <th className="py-3 px-6">Metric</th>
                <th className="py-3 px-4 text-right">{primaryTicker}</th>
                {compareTicker && <th className="py-3 px-4 text-right">{compareTicker}</th>}
                <th className="py-3 px-4">Reporting period</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-6">Data date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const m1 = primaryData?.[row.key];
                const m2 = compareData?.[row.key];
                return (
                  <tr key={row.key} className="hover:bg-slate-50/60">
                    <td className="py-3 px-6">
                      <p className="font-medium text-[#0B192C]">{row.label}</p>
                      <p className="text-[11px] text-slate-500">{row.section}</p>
                      {m1?.note && <p className="text-[11px] text-[#92400E] mt-0.5">{m1.note}</p>}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B192C] whitespace-nowrap">
                      {m1 ? formatMetric(m1) : 'Unavailable'}
                    </td>
                    {compareTicker && (
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {m2 ? formatMetric(m2) : 'Unavailable'}
                      </td>
                    )}
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{m1?.period ?? 'Unavailable'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{m1?.source ?? '—'}</td>
                    <td className="py-3 px-6 text-xs font-mono text-slate-500 whitespace-nowrap">{m1?.dataDate ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Historical Performance Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <PriceChart ticker={primaryTicker} height={280} />
      </section>
    </div>
  );
}

function RatioBox({
  label,
  ticker,
  primary,
  compareTicker,
  compare,
  formula,
}: {
  label: string;
  ticker: string;
  primary: { value: number | null; display: string; reason?: string };
  compareTicker: string;
  compare: { value: number | null; display: string; reason?: string } | null;
  formula: string;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <div>
          <span className="text-xs font-mono text-slate-500 mr-2">{ticker}</span>
          <span className="text-2xl font-mono tabular-nums font-bold text-[#0B192C]">{primary.display}</span>
        </div>
        {compareTicker && compare && (
          <div className="text-right">
            <span className="text-xs font-mono text-slate-500 mr-1.5">{compareTicker}</span>
            <span className="text-base font-mono tabular-nums font-semibold text-slate-700">{compare.display}</span>
          </div>
        )}
      </div>
      {primary.reason && <p className="mt-2 text-xs text-[#92400E] leading-relaxed">{primary.reason}</p>}
      <p className="mt-2 text-[11px] text-slate-400">{formula}</p>
    </div>
  );
}
