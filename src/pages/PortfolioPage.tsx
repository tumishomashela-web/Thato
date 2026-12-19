import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { db, extractFriendlyFirestoreMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CurrencyCode, Portfolio, PortfolioTransaction, TransactionType } from '../types/domain';
import {
  computePortfolioSummary,
  formatCurrency,
  formatNumber,
  formatSignedCurrency,
  formatSignedPercent,
  round2,
} from '../utils/finance';
import {
  buildCsvTemplate,
  buildTransactionsCsv,
  parsePortfolioCsv,
  triggerCsvDownload,
} from '../utils/csv';
import type { ParsedCsvTransaction } from '../utils/csv';
import { isValidTickerInput, LIMITS, normalizeTicker, todayIsoDate } from '../utils/validation';
import { DataStatusText, SampleModeBar } from '../components/Brand';

export function PortfolioPage() {
  const {
    user,
    authReady,
    emailVerified,
    openAuthModal,
    catalog,
    snapshot,
    sampleMode,
    navigate,
    showToast,
  } = useApp();

  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [transactions, setTransactions] = useState<PortfolioTransaction[]>([]);
  const [loading, setLoading] = useState(false);

  const [allowSampleValuation, setAllowSampleValuation] = useState(false);
  const [tab, setTab] = useState<'holdings' | 'ledger' | 'dividends' | 'csv'>('holdings');
  const [showVoided, setShowVoided] = useState(true);

  // Create portfolio form
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCurrency, setNewCurrency] = useState<CurrencyCode>('ZAR');
  const [creatingPortfolio, setCreatingPortfolio] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);

  // Add transaction form
  const [txType, setTxType] = useState<TransactionType>('BUY');
  const [txTicker, setTxTicker] = useState('STX40');
  const [txDate, setTxDate] = useState(todayIsoDate());
  const [txQty, setTxQty] = useState('');
  const [txPrice, setTxPrice] = useState('');
  const [txFees, setTxFees] = useState('0');
  const [txTax, setTxTax] = useState('0');
  const [txNotes, setTxNotes] = useState('');
  const [savingTx, setSavingTx] = useState(false);
  const [txError, setTxError] = useState('');

  // Inline void UI
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Delete portfolio confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // CSV preview
  const [csvValidRows, setCsvValidRows] = useState<ParsedCsvTransaction[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [importingCsv, setImportingCsv] = useState(false);

  const loadPortfolios = useCallback(async () => {
    if (!user) {
      setPortfolios([]);
      setSelectedId('');
      setTransactions([]);
      return;
    }
    setLoading(true);
    try {
      const q = query(collection(db, 'portfolios'), where('ownerId', '==', user.uid), limit(25));
      const snap = await getDocs(q);
      const list: Portfolio[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Portfolio, 'id'>),
      }));
      list.sort((a, b) => a.name.localeCompare(b.name));
      setPortfolios(list);
      setSelectedId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id ?? ''));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'portfolios');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadTransactions = useCallback(
    async (portfolioId: string) => {
      if (!user || !portfolioId) {
        setTransactions([]);
        return;
      }
      try {
        const path = `portfolios/${portfolioId}/transactions`;
        const q = query(collection(db, path), where('ownerId', '==', user.uid), limit(500));
        const snap = await getDocs(q);
        const list: PortfolioTransaction[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PortfolioTransaction, 'id'>),
        }));
        list.sort((a, b) => b.tradeDate.localeCompare(a.tradeDate));
        setTransactions(list);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `portfolios/${portfolioId}/transactions`);
      }
    },
    [user],
  );

  useEffect(() => {
    if (authReady && user) {
      void loadPortfolios();
    } else if (authReady) {
      setPortfolios([]);
      setSelectedId('');
      setTransactions([]);
    }
  }, [authReady, user, loadPortfolios]);

  useEffect(() => {
    if (selectedId) {
      void loadTransactions(selectedId);
    } else {
      setTransactions([]);
    }
  }, [selectedId, loadTransactions]);

  const selectedPortfolio = portfolios.find((p) => p.id === selectedId) ?? null;
  const effectiveAllowSample = sampleMode && allowSampleValuation;
  const summary = useMemo(
    () => computePortfolioSummary(transactions, snapshot?.quotes ?? {}, effectiveAllowSample),
    [transactions, snapshot?.quotes, effectiveAllowSample],
  );

  async function handleCreatePortfolio(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !emailVerified) {
      showToast('Please sign in with a verified email to create a portfolio.', 'info');
      return;
    }
    const cleanName = newName.trim().slice(0, LIMITS.portfolioNameMax);
    const cleanDesc = newDesc.trim().slice(0, LIMITS.portfolioDescMax);
    if (!cleanName) return;

    setCreatingPortfolio(true);
    try {
      const ref = await addDoc(collection(db, 'portfolios'), {
        ownerId: user.uid,
        name: cleanName,
        description: cleanDesc,
        currency: newCurrency,
        portfolioType: 'ACTUAL_MANUAL',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewName('');
      setNewDesc('');
      setShowNewForm(false);
      await loadPortfolios();
      setSelectedId(ref.id);
      showToast(`Created manual portfolio "${cleanName}".`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.CREATE, 'portfolios');
    } finally {
      setCreatingPortfolio(false);
    }
  }

  async function handleDeletePortfolio(portfolioId: string) {
    if (!user || !emailVerified) return;
    try {
      await deleteDoc(doc(db, 'portfolios', portfolioId));
      setConfirmDeleteId(null);
      await loadPortfolios();
      showToast('Portfolio container deleted.', 'info');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.DELETE, `portfolios/${portfolioId}`);
    }
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    setTxError('');
    if (!user || !selectedPortfolio) return;
    if (!emailVerified) {
      setTxError('Please verify your email address before recording transactions.');
      return;
    }
    const ticker = normalizeTicker(txTicker);
    const qty = Number(txQty);
    const price = Number(txPrice);
    const fees = Number(txFees || '0');
    const tax = txType === 'DIVIDEND' ? Number(txTax || '0') : 0;
    const notes = txNotes.trim().slice(0, LIMITS.txNotesMax);

    if (!isValidTickerInput(ticker)) {
      setTxError('Enter a valid uppercase ticker (e.g. FSR, NPN, STX40).');
      return;
    }
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(txDate)) {
      setTxError('Choose a valid transaction date.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setTxError('Quantity must be greater than zero.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setTxError('Price / amount per share must be zero or positive.');
      return;
    }
    if (!Number.isFinite(fees) || fees < 0 || !Number.isFinite(tax) || tax < 0) {
      setTxError('Fees and withholding tax must be zero or positive.');
      return;
    }

    const originalSnapshot = {
      ticker,
      type: txType,
      tradeDate: txDate,
      quantity: qty,
      pricePerShare: price,
      fees,
      withholdingTax: tax,
    };

    setSavingTx(true);
    try {
      await addDoc(collection(db, `portfolios/${selectedPortfolio.id}/transactions`), {
        ownerId: user.uid,
        portfolioId: selectedPortfolio.id,
        ...originalSnapshot,
        currency: selectedPortfolio.currency,
        source: 'MANUAL',
        recordKind: 'ACTUAL_MANUAL',
        notes,
        voided: false,
        voidReason: '',
        originalSnapshot,
        createdAt: serverTimestamp(),
      });
      setTxQty('');
      setTxPrice('');
      setTxFees('0');
      setTxTax('0');
      setTxNotes('');
      await loadTransactions(selectedPortfolio.id);
      showToast(`Recorded ${txType} for ${ticker} with immutable audit snapshot.`, 'success');
    } catch (err) {
      setTxError(extractFriendlyFirestoreMessage(err));
      handleFirestoreError(err, OperationType.CREATE, `portfolios/${selectedPortfolio.id}/transactions`);
    } finally {
      setSavingTx(false);
    }
  }

  async function handleVoidTransaction(txId: string) {
    if (!selectedPortfolio || !user || !emailVerified) return;
    const reason = voidReason.trim().slice(0, LIMITS.voidReasonMax);
    if (reason.length < 2) {
      showToast('Enter a short reason (at least 2 characters) to void this entry.', 'info');
      return;
    }
    try {
      await updateDoc(doc(db, `portfolios/${selectedPortfolio.id}/transactions`, txId), {
        voided: true,
        voidReason: reason,
      });
      setVoidingId(null);
      setVoidReason('');
      await loadTransactions(selectedPortfolio.id);
      showToast('Entry marked as voided; original values remain preserved for audit.', 'info');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.UPDATE, `portfolios/${selectedPortfolio.id}/transactions/${txId}`);
    }
  }

  async function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedPortfolio) return;
    const text = await file.text();
    const res = parsePortfolioCsv(text, selectedPortfolio.currency);
    setCsvValidRows(res.validRows);
    setCsvErrors(res.errors);
    e.target.value = '';
  }

  async function handleConfirmCsvImport() {
    if (!user || !selectedPortfolio || !emailVerified || csvValidRows.length === 0) return;
    setImportingCsv(true);
    try {
      const batch = writeBatch(db);
      for (const row of csvValidRows) {
        const ref = doc(collection(db, `portfolios/${selectedPortfolio.id}/transactions`));
        const originalSnapshot = {
          ticker: row.ticker,
          type: row.type,
          tradeDate: row.tradeDate,
          quantity: row.quantity,
          pricePerShare: row.pricePerShare,
          fees: row.fees,
          withholdingTax: row.withholdingTax,
        };
        batch.set(ref, {
          ownerId: user.uid,
          portfolioId: selectedPortfolio.id,
          ...originalSnapshot,
          currency: row.currency,
          source: 'CSV_IMPORT',
          recordKind: 'ACTUAL_MANUAL',
          notes: row.notes,
          voided: false,
          voidReason: '',
          originalSnapshot,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      const count = csvValidRows.length;
      setCsvValidRows([]);
      setCsvErrors([]);
      await loadTransactions(selectedPortfolio.id);
      setTab('ledger');
      showToast(`Imported ${count} manual transaction${count === 1 ? '' : 's'} from CSV.`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.WRITE, `portfolios/${selectedPortfolio.id}/transactions`);
    } finally {
      setImportingCsv(false);
    }
  }

  if (!authReady) {
    return <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">Loading your account...</div>;
  }

  if (!user) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 max-w-2xl">
        <p className="text-xs font-medium text-[#047857]">Private manual ledger</p>
        <h2 className="mt-1 text-2xl font-bold text-[#0B192C] tracking-tight">Track your real holdings privately</h2>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          Sign in or register for a free Stock Master SA account to create private portfolios, record buys, sells, brokerage fees, and dividend payments, import or export CSV ledgers, and keep an immutable audit record of every original transaction.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="px-4 py-2.5 text-sm font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg"
          >
            Create free account
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-4 py-2.5 text-sm font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Sign in
          </button>
        </div>
      </div>
    );
  }

  const currency = selectedPortfolio?.currency ?? 'ZAR';
  const visibleLedger = showVoided ? transactions : transactions.filter((t) => !t.voided);
  const dividendRows = transactions.filter((t) => t.type === 'DIVIDEND' && !t.voided);
  const chartData = summary.positions.slice(0, 8).map((p) => ({
    ticker: p.ticker,
    costBasis: p.costBasis,
    estimatedValue: p.estimatedMarketValue ?? 0,
  }));

  const valuationLabel =
    summary.valuationBasis === 'VERIFIED'
      ? 'Verified feed'
      : summary.valuationBasis === 'SAMPLE_DEMO'
        ? 'Estimated (Sample Mode — not live)'
        : summary.valuationBasis === 'PARTIAL'
          ? `Partial (${summary.pricedOpenCount}/${summary.totalOpenCount} priced)`
          : 'Unavailable (verified feed required)';

  return (
    <div className="space-y-6">
      <SampleModeBar />

      {/* Separation Banner: Actual vs Simulated */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
        <p className="text-slate-700 leading-relaxed">
          <strong className="text-[#0B192C]">Actual / Manually Entered Portfolios:</strong> All entries here are your own manually recorded or CSV-imported transactions, strictly isolated to your account and separate from simulated demo trading. Original entries are preserved for audit purposes and can only be voided—never silently overwritten.
        </p>
        <button
          type="button"
          onClick={() => navigate('demo')}
          className="text-[#9A6F14] font-semibold hover:underline whitespace-nowrap shrink-0"
        >
          Go to Simulated Demo Trading
        </button>
      </div>

      {/* Portfolio Selector & Create */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {portfolios.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  p.id === selectedId
                    ? 'bg-[#0B192C] text-white border-[#0B192C]'
                    : 'bg-white text-[#0B192C] border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.name} ({p.currency})
              </button>
            ))}
            {portfolios.length === 0 && !loading && (
              <span className="text-sm text-slate-500">No portfolios created yet.</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((s) => !s)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New portfolio</span>
          </button>
        </div>

        {showNewForm && (
          <form onSubmit={(e) => void handleCreatePortfolio(e)} className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label htmlFor="pf-name" className="block text-xs font-medium text-slate-700 mb-1">
                Portfolio name
              </label>
              <input
                id="pf-name"
                type="text"
                required
                maxLength={LIMITS.portfolioNameMax}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Long-Term JSE"
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="pf-desc" className="block text-xs font-medium text-slate-700 mb-1">
                Description (optional)
              </label>
              <input
                id="pf-desc"
                type="text"
                maxLength={LIMITS.portfolioDescMax}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="e.g. Core ETFs and SA banks"
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="pf-curr" className="block text-xs font-medium text-slate-700 mb-1">
                Currency
              </label>
              <select
                id="pf-curr"
                value={newCurrency}
                onChange={(e) => setNewCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="ZAR">ZAR</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={creatingPortfolio || !emailVerified}
                className="w-full min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E] disabled:opacity-50"
              >
                {creatingPortfolio ? 'Saving...' : 'Create'}
              </button>
            </div>
          </form>
        )}

        {selectedPortfolio && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              <span className="font-semibold text-[#0B192C]">{selectedPortfolio.name}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>Type: Actual / Manual</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>Method: Weighted-average cost basis</span>
              {selectedPortfolio.description && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{selectedPortfolio.description}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3">
              {sampleMode && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#92400E] font-medium">
                  <input
                    type="checkbox"
                    checked={allowSampleValuation}
                    onChange={(e) => setAllowSampleValuation(e.target.checked)}
                    className="rounded border-amber-400"
                  />
                  <span>Estimate values using Sample Mode</span>
                </label>
              )}
              {confirmDeleteId === selectedPortfolio.id ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDeletePortfolio(selectedPortfolio.id)}
                    className="text-[#B91C1C] font-semibold hover:underline"
                  >
                    Confirm delete
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteId(null)} className="text-slate-500">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedPortfolio.id)}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-[#B91C1C]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete portfolio</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {selectedPortfolio && (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <KpiCard label="Cost basis (open)" value={formatCurrency(summary.totalCostBasisOpen, currency)} sub="Includes buy fees" />
            <KpiCard
              label="Est. market value"
              value={
                summary.totalOpenCount === 0
                  ? formatCurrency(0, currency)
                  : summary.estimatedMarketValue !== null
                    ? formatCurrency(summary.estimatedMarketValue, currency)
                    : 'Unavailable'
              }
              sub={valuationLabel}
            />
            <KpiCard
              label="Unrealised P&L"
              value={summary.unrealisedPnl !== null ? formatSignedCurrency(summary.unrealisedPnl, currency) : 'Unavailable'}
              sub={summary.unrealisedReturnPct !== null ? formatSignedPercent(summary.unrealisedReturnPct) : 'Needs all prices'}
              tone={summary.unrealisedPnl === null ? 'neutral' : summary.unrealisedPnl >= 0 ? 'pos' : 'neg'}
            />
            <KpiCard
              label="Realised P&L"
              value={formatSignedCurrency(summary.totalRealisedPnl, currency)}
              sub="Net of sell fees"
              tone={summary.totalRealisedPnl >= 0 ? 'pos' : 'neg'}
            />
            <KpiCard
              label="Dividends (net)"
              value={formatCurrency(summary.totalDividendsNet, currency)}
              sub={`Tax: ${formatCurrency(summary.totalWithholdingTax, currency)}`}
            />
            <KpiCard
              label="Total fees paid"
              value={formatCurrency(summary.totalFees, currency)}
              sub={`${summary.activeTransactionCount} active entries`}
            />
          </section>

          {/* Add Transaction Form */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h3 className="text-sm font-bold text-[#0B192C] mb-4">Record manual transaction</h3>
            <form onSubmit={(e) => void handleAddTransaction(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-2">
                <label htmlFor="tx-type" className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                <select
                  id="tx-type"
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as TransactionType)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="BUY">Buy</option>
                  <option value="SELL">Sell</option>
                  <option value="DIVIDEND">Dividend</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="tx-ticker" className="block text-xs font-medium text-slate-700 mb-1">Ticker</label>
                <input
                  id="tx-ticker"
                  list="jse-ticker-list"
                  required
                  maxLength={16}
                  value={txTicker}
                  onChange={(e) => setTxTicker(e.target.value.toUpperCase())}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <datalist id="jse-ticker-list">
                  {catalog.map((c) => (
                    <option key={c.ticker} value={c.ticker}>{c.name}</option>
                  ))}
                </datalist>
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                <input
                  id="tx-date"
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="tx-qty" className="block text-xs font-medium text-slate-700 mb-1">
                  {txType === 'DIVIDEND' ? 'Shares (or 1)' : 'Quantity'}
                </label>
                <input
                  id="tx-qty"
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={txQty}
                  onChange={(e) => setTxQty(e.target.value)}
                  placeholder="e.g. 25"
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="tx-price" className="block text-xs font-medium text-slate-700 mb-1">
                  {txType === 'DIVIDEND' ? `Gross / share (${currency})` : `Price / share (${currency})`}
                </label>
                <input
                  id="tx-price"
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={txPrice}
                  onChange={(e) => setTxPrice(e.target.value)}
                  placeholder="e.g. 76.50"
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="tx-fees" className="block text-xs font-medium text-slate-700 mb-1">Fees ({currency})</label>
                <input
                  id="tx-fees"
                  type="number"
                  step="any"
                  min="0"
                  value={txFees}
                  onChange={(e) => setTxFees(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>

              {txType === 'DIVIDEND' && (
                <div className="lg:col-span-3">
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="tx-tax" className="text-xs font-medium text-slate-700">Withholding tax ({currency})</label>
                    <button
                      type="button"
                      onClick={() => {
                        const gross = Number(txQty) * Number(txPrice);
                        if (Number.isFinite(gross) && gross > 0) setTxTax(String(round2(gross * 0.2)));
                      }}
                      className="text-[11px] text-[#047857] hover:underline"
                    >
                      Calc 20% DWT
                    </button>
                  </div>
                  <input
                    id="tx-tax"
                    type="number"
                    step="any"
                    min="0"
                    value={txTax}
                    onChange={(e) => setTxTax(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div className={txType === 'DIVIDEND' ? 'lg:col-span-6' : 'lg:col-span-9'}>
                <label htmlFor="tx-notes" className="block text-xs font-medium text-slate-700 mb-1">Notes (optional)</label>
                <input
                  id="tx-notes"
                  type="text"
                  maxLength={LIMITS.txNotesMax}
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="Broker contract note reference or note..."
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="lg:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={savingTx || !emailVerified}
                  className="w-full min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg"
                >
                  {savingTx ? 'Saving...' : `Record ${txType.toLowerCase()}`}
                </button>
              </div>
            </form>
            {txError && <p className="mt-2.5 text-xs text-[#B91C1C]">{txError}</p>}
          </section>

          {/* Tabs: Holdings / Ledger / Dividends / CSV */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 pt-3 border-b border-slate-200 flex items-center justify-between gap-4 overflow-x-auto">
              <div className="flex items-center gap-6">
                {(
                  [
                    { id: 'holdings', label: `Holdings (${summary.positions.length})` },
                    { id: 'ledger', label: `Audit Ledger (${transactions.length})` },
                    { id: 'dividends', label: `Dividends (${dividendRows.length})` },
                    { id: 'csv', label: 'CSV Import / Export' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      tab === t.id ? 'border-[#047857] text-[#0B192C]' : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {tab === 'holdings' && (
              <div className="p-5 space-y-6">
                {summary.positions.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    No open holdings yet. Record a manual buy transaction above or import a CSV ledger.
                  </p>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-4">Ticker</th>
                            <th className="py-2.5 px-3 text-right">Shares</th>
                            <th className="py-2.5 px-3 text-right">Avg cost</th>
                            <th className="py-2.5 px-3 text-right">Cost basis</th>
                            <th className="py-2.5 px-3 text-right">Ref. price</th>
                            <th className="py-2.5 px-3 text-right">Est. value</th>
                            <th className="py-2.5 pl-3 text-right">Unrealised P&L</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {summary.positions.map((pos) => (
                            <tr key={pos.ticker}>
                              <td className="py-3 pr-4">
                                <button
                                  type="button"
                                  onClick={() => navigate('company', pos.ticker)}
                                  className="font-mono font-bold text-[#0B192C] hover:text-[#047857]"
                                >
                                  {pos.ticker}
                                </button>
                                <p className="text-[11px] text-slate-500">Actual / Manual</p>
                                {pos.warnings.map((w, i) => (
                                  <p key={i} className="text-[11px] text-[#B91C1C]">{w}</p>
                                ))}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(pos.quantity, 4)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatCurrency(pos.averageCostPerShare, currency)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">{formatCurrency(pos.costBasis, currency)}</td>
                              <td className="py-3 px-3 text-right">
                                <p className="font-mono tabular-nums text-xs">{formatCurrency(pos.currentPrice, currency)}</p>
                                <p className="text-[10px] text-slate-500">{pos.priceClassification}</p>
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">
                                {pos.estimatedMarketValue !== null ? formatCurrency(pos.estimatedMarketValue, currency) : 'Unavailable'}
                              </td>
                              <td className="py-3 pl-3 text-right font-mono tabular-nums text-xs">
                                {pos.unrealisedPnl !== null ? (
                                  <span className={pos.unrealisedPnl >= 0 ? 'text-[#047857] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                                    {formatSignedCurrency(pos.unrealisedPnl, currency)} ({formatSignedPercent(pos.unrealisedReturnPct)})
                                  </span>
                                ) : (
                                  <span className="text-slate-500">Unavailable</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {chartData.length > 0 && (
                      <div className="pt-4 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-[#0B192C] mb-3">
                          Cost basis allocation {effectiveAllowSample ? 'vs estimated value (Sample Mode)' : ''}
                        </h4>
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                              <XAxis dataKey="ticker" tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }} />
                              <YAxis tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }} width={70} />
                              <Tooltip
                                formatter={(val: unknown, name: unknown) => [
                                  formatCurrency(Number(val), currency),
                                  name === 'costBasis' ? 'Cost basis' : 'Estimated value',
                                ]}
                              />
                              <Bar dataKey="costBasis" fill="#0B192C" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                              {effectiveAllowSample && (
                                <Bar dataKey="estimatedValue" fill="#C2922B" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                              )}
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {summary.closedPositions.length > 0 && (
                  <div className="pt-4 border-t border-slate-200">
                    <h4 className="text-xs font-bold text-slate-600 mb-2">Closed / fully sold positions</h4>
                    <div className="divide-y divide-slate-100 text-xs">
                      {summary.closedPositions.map((cp) => (
                        <div key={cp.ticker} className="py-2 flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#0B192C]">{cp.ticker}</span>
                          <span className={`font-mono tabular-nums ${cp.realisedPnl >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
                            Realised: {formatSignedCurrency(cp.realisedPnl, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'ledger' && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <p>Original transaction records cannot be modified or deleted. Void an entry to exclude it while keeping its audit snapshot.</p>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} />
                    <span>Show voided ({summary.voidedTransactionCount})</span>
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2.5 pr-3">Date</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Ticker</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">Price</th>
                        <th className="py-2.5 px-3 text-right">Fees / Tax</th>
                        <th className="py-2.5 px-3">Source</th>
                        <th className="py-2.5 pl-3 text-right">Audit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleLedger.map((tx) => (
                        <React.Fragment key={tx.id}>
                          <tr className={tx.voided ? 'opacity-55 bg-slate-50' : ''}>
                            <td className="py-3 pr-3 font-mono text-xs tabular-nums whitespace-nowrap">{tx.tradeDate}</td>
                            <td className="py-3 px-3 font-medium whitespace-nowrap">
                              <span className={tx.type === 'BUY' ? 'text-[#047857]' : tx.type === 'SELL' ? 'text-[#B91C1C]' : 'text-[#9A6F14]'}>
                                {tx.type}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono font-semibold text-[#0B192C]">{tx.ticker}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(tx.quantity, 4)}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums">{formatCurrency(tx.pricePerShare, tx.currency)}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                              {formatCurrency(tx.fees, tx.currency)}
                              {tx.withholdingTax > 0 ? ` / ${formatCurrency(tx.withholdingTax, tx.currency)}` : ''}
                            </td>
                            <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                              {tx.source === 'CSV_IMPORT' ? 'CSV Import' : 'Manual'}
                              {tx.notes && <p className="text-[11px] text-slate-500 max-w-[180px] truncate">{tx.notes}</p>}
                            </td>
                            <td className="py-3 pl-3 text-right text-xs whitespace-nowrap">
                              {tx.voided ? (
                                <span className="text-[#B91C1C]">Voided: {tx.voidReason}</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVoidingId(tx.id);
                                    setVoidReason('');
                                  }}
                                  className="text-slate-500 hover:text-[#B91C1C] underline"
                                >
                                  Void
                                </button>
                              )}
                            </td>
                          </tr>
                          {voidingId === tx.id && (
                            <tr className="bg-amber-50/70">
                              <td colSpan={8} className="py-2.5 px-3">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-medium text-amber-950">Void reason (original snapshot stays stored):</span>
                                  <input
                                    type="text"
                                    maxLength={LIMITS.voidReasonMax}
                                    value={voidReason}
                                    onChange={(e) => setVoidReason(e.target.value)}
                                    placeholder="e.g. Duplicate entry or wrong date"
                                    className="flex-1 min-w-[200px] px-2.5 py-1.5 border border-amber-300 rounded bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleVoidTransaction(tx.id)}
                                    className="px-3 py-1.5 bg-[#B91C1C] text-white rounded font-medium"
                                  >
                                    Confirm void
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setVoidingId(null)}
                                    className="px-2.5 py-1.5 text-slate-600"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                      {visibleLedger.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                            No transactions recorded in this portfolio yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'dividends' && (
              <div className="p-5 space-y-3">
                <p className="text-xs text-slate-600">
                  These are <strong className="text-[#0B192C]">user-recorded dividend payments</strong>, separated from company-declared schedules in the Dividend Centre.
                </p>
                {dividendRows.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">No dividend payments recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs text-slate-500">
                          <th className="py-2 pr-4">Date</th>
                          <th className="py-2 px-3">Ticker</th>
                          <th className="py-2 px-3 text-right">Gross</th>
                          <th className="py-2 px-3 text-right">Withholding tax</th>
                          <th className="py-2 pl-3 text-right">Net received</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dividendRows.map((d) => {
                          const gross = round2(d.quantity * d.pricePerShare);
                          const net = round2(gross - d.withholdingTax);
                          return (
                            <tr key={d.id}>
                              <td className="py-2.5 pr-4 font-mono text-xs">{d.tradeDate}</td>
                              <td className="py-2.5 px-3 font-mono font-semibold text-[#0B192C]">{d.ticker}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatCurrency(gross, d.currency)}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">{formatCurrency(d.withholdingTax, d.currency)}</td>
                              <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#047857]">{formatCurrency(net, d.currency)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === 'csv' && (
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      triggerCsvDownload(
                        `${selectedPortfolio.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_ledger.csv`,
                        buildTransactionsCsv(transactions),
                      )
                    }
                    className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E]"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export CSV ledger ({transactions.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCsvDownload('stock_master_sa_template.csv', buildCsvTemplate())}
                    className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download template CSV</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <h4 className="text-sm font-bold text-[#0B192C]">Import transactions from CSV</h4>
                  <p className="text-xs text-slate-600">
                    Required header: <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">ticker,type,tradeDate,quantity,pricePerShare,fees,withholdingTax,currency,notes</code> (up to 200 rows per file). Imported rows are tagged <strong className="text-[#0B192C]">CSV Import · Actual / Manual</strong>.
                  </p>
                  <label className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-sm font-medium text-[#047857] border border-[#047857]/40 rounded-lg hover:bg-emerald-50 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Choose CSV file</span>
                    <input type="file" accept=".csv,text/csv" onChange={(e) => void handleCsvFile(e)} className="sr-only" />
                  </label>

                  {csvErrors.length > 0 && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-[#B91C1C] space-y-1">
                      <p className="font-semibold">Validation issues ({csvErrors.length}):</p>
                      {csvErrors.slice(0, 10).map((err, i) => (
                        <p key={i}>{err}</p>
                      ))}
                    </div>
                  )}

                  {csvValidRows.length > 0 && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#047857]">
                        {csvValidRows.length} valid row{csvValidRows.length === 1 ? '' : 's'} ready to import:
                      </p>
                      <div className="overflow-x-auto max-h-56 border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                              <th className="py-2 px-3">Date</th>
                              <th className="py-2 px-3">Type</th>
                              <th className="py-2 px-3">Ticker</th>
                              <th className="py-2 px-3 text-right">Qty</th>
                              <th className="py-2 px-3 text-right">Price</th>
                              <th className="py-2 px-3 text-right">Fees</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {csvValidRows.slice(0, 20).map((r, i) => (
                              <tr key={i}>
                                <td className="py-1.5 px-3 font-mono">{r.tradeDate}</td>
                                <td className="py-1.5 px-3">{r.type}</td>
                                <td className="py-1.5 px-3 font-mono font-semibold">{r.ticker}</td>
                                <td className="py-1.5 px-3 text-right font-mono">{r.quantity}</td>
                                <td className="py-1.5 px-3 text-right font-mono">{r.pricePerShare}</td>
                                <td className="py-1.5 px-3 text-right font-mono">{r.fees}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <button
                        type="button"
                        disabled={importingCsv || !emailVerified}
                        onClick={() => void handleConfirmCsvImport()}
                        className="px-4 py-2 text-sm font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg disabled:opacity-50"
                      >
                        {importingCsv ? 'Importing...' : `Import ${csvValidRows.length} rows`}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub: string;
  tone?: 'neutral' | 'pos' | 'neg';
}) {
  const valueColor =
    tone === 'pos' ? 'text-[#047857]' : tone === 'neg' ? 'text-[#B91C1C]' : 'text-[#0B192C]';
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1.5 font-mono tabular-nums text-base sm:text-lg font-bold ${valueColor} truncate`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500 truncate">{sub}</p>
    </div>
  );
}
