import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HistoryRange, MarketHistoryResponse } from '../types/domain';
import { formatCurrency } from '../utils/finance';
import { DataStatusText } from './Brand';
import { useApp } from '../context/AppContext';

const RANGES: HistoryRange[] = ['1M', '3M', '6M', '1Y'];

export function PriceChart({
  ticker,
  height = 280,
  forceSample = false,
}: {
  ticker: string;
  height?: number;
  forceSample?: boolean;
}) {
  const { sampleMode, setSampleMode, platformConfig } = useApp();
  const useSample = forceSample || sampleMode;
  const [range, setRange] = useState<HistoryRange>('3M');
  const [data, setData] = useState<MarketHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ range });
        if (useSample) qs.set('mode', 'sample');
        const res = await fetch(`/api/market/history/${encodeURIComponent(ticker)}?${qs.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as MarketHistoryResponse;
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [ticker, range, useSample]);

  const points = data?.points ?? [];
  const first = points[0]?.close ?? null;
  const last = points[points.length - 1]?.close ?? null;
  const isUp = first !== null && last !== null ? last >= first : true;
  const periodPct =
    first !== null && last !== null && first > 0 ? ((last - first) / first) * 100 : null;
  const strokeColor = useSample ? '#B4831D' : isUp ? '#047857' : '#B91C1C';
  const gradientId = `priceGrad-${ticker.replace(/[^a-zA-Z0-9]/g, '')}-${useSample ? 's' : 'v'}`;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
          <span className="font-semibold text-[#0B192C]">{ticker} closing price</span>
          <span aria-hidden="true">·</span>
          <DataStatusText classification={data?.classification ?? 'UNAVAILABLE'} />
          {periodPct !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className={`font-mono tabular-nums font-medium ${periodPct >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
                {periodPct >= 0 ? '+' : ''}
                {periodPct.toFixed(2)}% ({range})
              </span>
            </>
          )}
        </div>

        <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md" role="group" aria-label="Chart timeframe">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                range === r ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ height }} className="w-full rounded-lg bg-slate-100 animate-pulse" />
      ) : points.length === 0 ? (
        <div
          style={{ minHeight: Math.min(height, 220) }}
          className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/70 flex flex-col items-center justify-center text-center px-6 py-8"
        >
          <p className="text-sm font-semibold text-[#0B192C]">Historical chart unavailable</p>
          <p className="mt-1.5 text-xs text-slate-600 max-w-md leading-relaxed">
            {data?.notice || 'No verified historical price series is connected for this security. Stock Master SA does not invent price history.'}
          </p>
          {!useSample && platformConfig.demoModeEnabled && (
            <button
              type="button"
              onClick={() => setSampleMode(true)}
              className="mt-4 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-md hover:bg-[#10243E] transition-colors whitespace-nowrap"
            >
              Preview with Demo Sample Data
            </button>
          )}
        </div>
      ) : (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                minTickGap={36}
                tickFormatter={(val: string) => val.slice(5)}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                tickLine={false}
                axisLine={false}
                width={66}
                tickFormatter={(val: number) => `R${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val.toFixed(0)}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B192C',
                  border: '1px solid #1B3556',
                  borderRadius: '8px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontFamily: 'IBM Plex Mono',
                }}
                labelStyle={{ color: '#CBD5E1', marginBottom: 4 }}
                formatter={(val: unknown) => [formatCurrency(Number(val), data?.currency ?? 'ZAR'), useSample ? 'Sample Close' : 'Close']}
              />
              <Area
                type="monotone"
                dataKey="close"
                stroke={strokeColor}
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {data?.notice && points.length > 0 && (
        <p className="mt-2.5 text-[11px] text-slate-500 leading-relaxed">
          Source: {data.source}. {data.notice}
        </p>
      )}
    </div>
  );
}
