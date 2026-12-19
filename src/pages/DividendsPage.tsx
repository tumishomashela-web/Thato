import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Coins, Plus } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  DataClassification,
  DeclaredDividend,
  Portfolio,
  PortfolioTransaction,
} from '../types/domain';
import { formatCurrency, round2 } from '../utils/finance';
import { DataStatusText, SampleModeBar } from '../components/Brand';

interface DeclaredDividendsResponse {
  mode: 'verified' | 'sample';
  classification: DataClassification;
  isSample: boolean;
  items: DeclaredDividend[];
  notice: string;
}

interface RecordedDividendRow extends PortfolioTransaction {
  portfolioName: string;
  grossTotal: number;
  netTotal: number;
}

const SA_DWT_RATE = 0.2;

export function DividendsPage() {
  const { user, authReady, sampleMode, catalog, navigate, openAuthModal } = useApp();

  const [tab, setTab] = useState<'declared' | 'recorded'>('declared');
  const [tickerFilter, setTickerFilter] = useState('');

  const [declaredData, setDeclaredData] = useState<DeclaredDividendsResponse | null>(null);
  const [declaredLoading, setDeclaredLoading] = useState(false);

  const [recordedRows, setRecordedRows] = useState<RecordedDividendRow[]>([]);
  const [recordedLoading, setRecordedLoading] = useState(false);

  // Illustrative SA DWT estimator
  const [calcShares, setCalcShares] = useState('100');
  const [calcDps, setCalcDps] = useState('2.50');
  const [calcIsTfsa, setCalcIsTfsa] = useState(false);

  const loadDeclared = useCallback(async () => {
    setDeclaredLoading(true);
    try {
      const qs = new URLSearchParams();
      if (sampleMode) qs.set('mode', 'sample');
      if (tickerFilter) qs.set('ticker', tickerFilter);
      const res = await fetch(`/api/market/dividends?${qs.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as DeclaredDividendsResponse;
      setDeclaredData(data);
    } catch (err) {
      console.error('Failed to load declared dividends:', err);
      setDeclaredData({
        mode: sampleMode ? 'sample' : 'verified',
        classification: 'UNAVAILABLE',
        isSample: false,
        items: [],
        notice: 'Unable to load dividend declarations right now. Please try again shortly.',
      });
    } finally {
      setDeclaredLoading(false);
    }
  }, [sampleMode, tickerFilter]);

  const loadRecorded = useCallback(async () => {
    if (!user) {
      setRecordedRows([]);
      return;
    }
    setRecordedLoading(true);
    try {
      const pSnap = await getDocs(
        query(collection(db, 'portfolios'), where('ownerId', '==', user.uid), limit(25)),
      );
      const portfolios: Portfolio[] = pSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Portfolio, 'id'>),
      }));

      const allRows: RecordedDividendRow[] = [];
      await Promise.all(
        portfolios.map(async (p) => {
          const tSnap = await getDocs(
            query(
              collection(db, 'portfolios', p.id, 'transactions'),
              where('ownerId', '==', user.uid),
              limit(250),
            ),
          );
          for (const d of tSnap.docs) {
            const tx = { id: d.id, ...(d.data() as Omit<PortfolioTransaction, 'id'>) };
            if (tx.type !== 'DIVIDEND' || tx.voided) continue;
            const grossTotal = round2(tx.quantity * tx.pricePerShare);
            const netTotal = round2(grossTotal - (tx.withholdingTax || 0));
            allRows.push({
              ...tx,
              portfolioName: p.name,
              grossTotal,
              netTotal,
            });
          }
        }),
      );
      allRows.sort((a, b) => b.tradeDate.localeCompare(a.tradeDate));
      setRecordedRows(allRows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'portfolios');
    } finally {
      setRecordedLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDeclared();
  }, [loadDeclared]);

  useEffect(() => {
    if (authReady && user) void loadRecorded();
    if (authReady && !user) setRecordedRows([]);
  }, [authReady, user, loadRecorded]);

  const recordedTotals = useMemo(() => {
    let gross = 0;
    let tax = 0;
    let net = 0;
    const byTicker = new Map<string, number>();
    for (const r of recordedRows) {
      gross = round2(gross + r.grossTotal);
      tax = round2(tax + (r.withholdingTax || 0));
      net = round2(net + r.netTotal);
      byTicker.set(r.ticker, round2((byTicker.get(r.ticker) ?? 0) + r.netTotal));
    }
    const chartData = Array.from(byTicker.entries())
      .map(([ticker, netZar]) => ({ ticker, netZar }))
      .sort((a, b) => b.netZar - a.netZar);
    return { gross, tax, net, chartData };
  }, [recordedRows]);

  const estimator = useMemo(() => {
    const shares = Math.max(0, Number(calcShares) || 0);
    const dps = Math.max(0, Number(calcDps) || 0);
    const gross = round2(shares * dps);
    const dwt = calcIsTfsa ? 0 : round2(gross * SA_DWT_RATE);
    const net = round2(gross - dwt);
    return { gross, dwt, net };
  }, [calcShares, calcDps, calcIsTfsa]);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
          Dividend Centre
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Review company-declared dividend records separately from your own manually recorded dividend receipts.{' '}
          <strong className="font-semibold text-[#0B192C]">
            Future dividends are never guaranteed and depend on company board declarations.
          </strong>
        </p>
      </header>

      <SampleModeBar />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1" role="tablist" aria-label="Dividend views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'declared'}
            onClick={() => setTab('declared')}
            className={`min-h-[42px] px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'declared'
                ? 'border-[#0B192C] text-[#0B192C]'
                : 'border-transparent text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Company-declared dividends
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'recorded'}
            onClick={() => setTab('recorded')}
            className={`min-h-[42px] px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'recorded'
                ? 'border-[#0B192C] text-[#0B192C]'
                : 'border-transparent text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            My recorded dividend income
          </button>
        </div>
        {tab === 'declared' && (
          <div className="flex items-center gap-2">
            <label htmlFor="div-ticker" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Filter security
            </label>
            <select
              id="div-ticker"
              value={tickerFilter}
              onChange={(e) => setTickerFilter(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">All listed securities</option>
              {catalog.map((c) => (
                <option key={c.ticker} value={c.ticker}>
                  {c.ticker} — {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'declared' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#0B192C]">Declared corporate actions</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Source: external company announcements (distinct from your personal portfolio records).
                </p>
              </div>
              {declaredData && (
                <span className="text-xs">
                  <DataStatusText classification={declaredData.classification} />
                </span>
              )}
            </div>

            {declaredLoading ? (
              <div className="p-8 text-sm text-slate-500">Loading dividend declarations...</div>
            ) : declaredData && declaredData.items.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Security</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Gross / share</th>
                      <th className="px-4 py-3">Declaration</th>
                      <th className="px-4 py-3">Ex-dividend</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {declaredData.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => navigate('company', item.ticker)}
                            className="font-mono font-semibold text-[#0B192C] hover:text-[#047857]"
                          >
                            {item.ticker}
                          </button>
                          <p className="text-xs text-slate-500 truncate max-w-[160px]">{item.companyName}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">{item.dividendType}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-[#0B192C] tabular-nums whitespace-nowrap">
                          {formatCurrency(item.grossAmountPerShare, item.currency)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {item.declarationDate}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {item.exDividendDate}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {item.paymentDate}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <DataStatusText classification={item.classification} />
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.source}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 space-y-3">
                <p className="text-sm font-medium text-[#0B192C]">No verified company-declared dividends available</p>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
                  {declaredData?.notice ||
                    'Connect a licensed corporate-actions feed on the server to display declared dividends, or enable Demo Sample Mode above to explore an illustrative example.'}
                </p>
                <a
                  href="https://clientportal.jse.co.za/communication/sens-announcements"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-xs font-semibold text-[#047857] hover:underline"
                >
                  Verify official declarations on JSE SENS →
                </a>
              </div>
            )}

            {declaredData?.notice && declaredData.items.length > 0 && (
              <div className="px-5 py-3 bg-[#F7F9FC] border-t border-slate-200 text-xs text-slate-600">
                {declaredData.notice}
              </div>
            )}
          </section>

          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 self-start">
            <div>
              <h2 className="text-base font-bold text-[#0B192C]">Illustrative SA DWT estimator</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Standard South African Dividends Withholding Tax (DWT) is 20% on local cash dividends (exempt in qualifying TFSAs; REIT distributions are taxed differently).
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="calc-shares" className="block text-xs font-medium text-slate-700 mb-1">
                  Number of shares
                </label>
                <input
                  id="calc-shares"
                  type="number"
                  min="0"
                  step="any"
                  value={calcShares}
                  onChange={(e) => setCalcShares(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="calc-dps" className="block text-xs font-medium text-slate-700 mb-1">
                  Gross dividend per share (ZAR)
                </label>
                <input
                  id="calc-dps"
                  type="number"
                  min="0"
                  step="0.01"
                  value={calcDps}
                  onChange={(e) => setCalcDps(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={calcIsTfsa}
                  onChange={(e) => setCalcIsTfsa(e.target.checked)}
                  className="accent-[#047857]"
                />
                <span>Held in a qualifying SA Tax-Free Savings Account (0% DWT)</span>
              </label>
            </div>

            <dl className="pt-4 border-t border-slate-200 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-600">Gross dividend</dt>
                <dd className="font-mono font-medium text-[#0B192C] tabular-nums">{formatCurrency(estimator.gross)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-600">Estimated DWT ({calcIsTfsa ? '0%' : '20%'})</dt>
                <dd className="font-mono font-medium text-slate-700 tabular-nums">-{formatCurrency(estimator.dwt)}</dd>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <dt className="font-semibold text-[#0B192C]">Estimated net payout</dt>
                <dd className="font-mono font-bold text-[#047857] tabular-nums">{formatCurrency(estimator.net)}</dd>
              </div>
            </dl>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Illustrative calculation only—not tax advice. Confirm your tax treatment with SARS or a registered tax practitioner.
            </p>
          </aside>
        </div>
      ) : !user ? (
        <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="mx-auto w-10 h-10 rounded-lg bg-[#F7F9FC] flex items-center justify-center text-[#0B192C]">
            <Coins className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-[#0B192C]">Track your recorded dividend income</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Sign in to view dividend payments you have entered across your portfolios, kept completely separate from external company declarations.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E] whitespace-nowrap"
          >
            Sign in to continue
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-600">User-recorded gross dividends</p>
              <p className="mt-1.5 text-2xl font-bold font-mono text-[#0B192C] tabular-nums">
                {formatCurrency(recordedTotals.gross)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-600">Recorded withholding tax (DWT)</p>
              <p className="mt-1.5 text-2xl font-bold font-mono text-slate-700 tabular-nums">
                {formatCurrency(recordedTotals.tax)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-600">User-recorded net received</p>
              <p className="mt-1.5 text-2xl font-bold font-mono text-[#047857] tabular-nums">
                {formatCurrency(recordedTotals.net)}
              </p>
            </div>
          </div>

          {recordedTotals.chartData.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#0B192C]">Net recorded dividends by security</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Aggregated solely from your non-voided user-entered DIVIDEND transactions.
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recordedTotals.chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="ticker" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      formatter={(val: unknown) => [formatCurrency(Number(val)), 'Net received']}
                      contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#CBD5E1' }}
                    />
                    <Bar dataKey="netZar" fill="#047857" radius={[4, 4, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0B192C]">User-entered dividend receipts</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Actual/manual records entered by you or imported via CSV. Voided entries are excluded.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('portfolio')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log dividend in Portfolio</span>
              </button>
            </div>

            {recordedLoading ? (
              <div className="p-8 text-sm text-slate-500">Loading your dividend records...</div>
            ) : recordedRows.length === 0 ? (
              <div className="p-8 text-sm text-slate-600">
                You have not logged any dividend payments yet. Open{' '}
                <button
                  type="button"
                  onClick={() => navigate('portfolio')}
                  className="font-semibold text-[#047857] hover:underline"
                >
                  My Portfolio
                </button>{' '}
                and add a <span className="font-mono">DIVIDEND</span> transaction to record payouts.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Ticker</th>
                      <th className="px-4 py-3">Portfolio</th>
                      <th className="px-4 py-3 text-right">Shares</th>
                      <th className="px-4 py-3 text-right">Gross</th>
                      <th className="px-4 py-3 text-right">DWT</th>
                      <th className="px-4 py-3 text-right">Net</th>
                      <th className="px-4 py-3">Entry type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recordedRows.map((row) => (
                      <tr key={`${row.portfolioId}-${row.id}`}>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {row.tradeDate}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-[#0B192C] whitespace-nowrap">
                          {row.ticker}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{row.portfolioName}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{row.quantity}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {formatCurrency(row.grossTotal, row.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatCurrency(row.withholdingTax, row.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#047857] tabular-nums">
                          {formatCurrency(row.netTotal, row.currency)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {row.source === 'CSV_IMPORT' ? 'CSV import (user)' : 'Manual entry (user)'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
