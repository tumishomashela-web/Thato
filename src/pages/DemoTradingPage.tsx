import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, extractFriendlyFirestoreMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  DemoAccount,
  DemoLeaderboardEntry,
  DemoTrade,
  MarketQuote,
  MarketSnapshotResponse,
} from '../types/domain';
import {
  computeDemoState,
  formatCurrency,
  formatNumber,
  formatSignedCurrency,
  formatSignedPercent,
  formatTimestamp,
  round2,
} from '../utils/finance';
import { LIMITS } from '../utils/validation';
import { PriceChart } from '../components/PriceChart';

const STARTING_BALANCE = 100_000;

export function DemoTradingPage() {
  const {
    user,
    profile,
    authReady,
    emailVerified,
    openAuthModal,
    catalog,
    snapshot,
    activeTicker,
    navigate,
    showToast,
  } = useApp();

  const [demoQuotes, setDemoQuotes] = useState<Record<string, MarketQuote>>({});
  const [usingVerifiedQuotes, setUsingVerifiedQuotes] = useState(false);

  const [account, setAccount] = useState<DemoAccount | null>(null);
  const [trades, setTrades] = useState<DemoTrade[]>([]);
  const [leaderboard, setLeaderboard] = useState<DemoLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'holdings' | 'chart' | 'history' | 'leaderboard'>('holdings');

  // Order ticket state
  const [ticker, setTicker] = useState(activeTicker || 'STX40');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [qtyStr, setQtyStr] = useState('10');
  const [includeFee, setIncludeFee] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Leaderboard alias input
  const [aliasInput, setAliasInput] = useState('');
  const [publishingLb, setPublishingLb] = useState(false);

  useEffect(() => {
    if (profile?.leaderboardAlias) setAliasInput(profile.leaderboardAlias);
  }, [profile?.leaderboardAlias]);

  useEffect(() => {
    if (activeTicker && catalog.some((c) => c.ticker === activeTicker)) {
      setTicker(activeTicker);
    }
  }, [activeTicker, catalog]);

  // Load practice quotes: prefer verified non-sample snapshot when provider has prices, else sample demo dataset
  useEffect(() => {
    let cancelled = false;
    async function resolveQuotes() {
      const verifiedList = Object.values(snapshot?.quotes ?? {}).filter(
        (q) => !q.isSample && q.price !== null && q.classification !== 'UNAVAILABLE',
      );
      if (snapshot && snapshot.mode === 'verified' && verifiedList.length > 0) {
        setDemoQuotes(snapshot.quotes);
        setUsingVerifiedQuotes(true);
        return;
      }
      try {
        const res = await fetch('/api/market/snapshot?mode=sample');
        if (!res.ok) return;
        const data = (await res.json()) as MarketSnapshotResponse;
        if (!cancelled) {
          setDemoQuotes(data.quotes);
          setUsingVerifiedQuotes(false);
        }
      } catch {
        // ignore
      }
    }
    void resolveQuotes();
    return () => {
      cancelled = true;
    };
  }, [snapshot]);

  const loadDemoData = useCallback(async () => {
    if (!user) {
      setAccount(null);
      setTrades([]);
      return;
    }
    setLoading(true);
    try {
      const accSnap = await getDoc(doc(db, 'demoAccounts', user.uid));
      if (accSnap.exists()) {
        setAccount(accSnap.data() as DemoAccount);
        const tSnap = await getDocs(
          query(collection(db, `demoAccounts/${user.uid}/trades`), where('ownerId', '==', user.uid), limit(250)),
        );
        const list = tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DemoTrade, 'id'>) }));
        list.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setTrades(list);
      } else {
        setAccount(null);
        setTrades([]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `demoAccounts/${user.uid}`);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadLeaderboard = useCallback(async () => {
    if (!user) {
      setLeaderboard([]);
      return;
    }
    try {
      const snap = await getDocs(
        query(collection(db, 'demoLeaderboard'), where('isSimulated', '==', true), limit(50)),
      );
      const rows = snap.docs.map((d) => d.data() as DemoLeaderboardEntry);
      rows.sort((a, b) => b.returnPct - a.returnPct);
      setLeaderboard(rows.slice(0, 25));
    } catch {
      setLeaderboard([]);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      void loadDemoData();
      void loadLeaderboard();
    }
  }, [authReady, user, loadDemoData, loadLeaderboard]);

  const demoState = useMemo(() => {
    if (!account) return null;
    return computeDemoState(trades, account.cashBalance, account.startingBalance, account.resetEpoch, demoQuotes);
  }, [account, trades, demoQuotes]);

  const quote = demoQuotes[ticker];
  const execPrice = quote?.price ?? null;
  const qty = Number(qtyStr);
  const validQty = Number.isFinite(qty) && qty > 0 && qty <= 100_000_000;
  const consideration = execPrice !== null && validQty ? round2(execPrice * qty) : 0;
  const simulatedFee = includeFee ? round2(consideration * 0.0025) : 0;
  const totalBuy = round2(consideration + simulatedFee);
  const totalSell = round2(Math.max(0.01, consideration - simulatedFee));
  const currentHolding = demoState?.holdings.find((h) => h.ticker === ticker);

  async function handleStartDemoAccount() {
    if (!user || !emailVerified) return;
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'demoAccounts', user.uid), {
        ownerId: user.uid,
        cashBalance: STARTING_BALANCE,
        startingBalance: STARTING_BALANCE,
        currency: 'ZAR',
        isSimulated: true,
        resetEpoch: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await loadDemoData();
      showToast('Simulated demo account created with R100,000.00 virtual ZAR.', 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.CREATE, `demoAccounts/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExecuteSimulatedOrder(e: React.FormEvent) {
    e.preventDefault();
    setOrderError('');
    if (!user || !account || !emailVerified) return;
    if (execPrice === null || execPrice <= 0) {
      setOrderError('No practice reference price is available for this instrument.');
      return;
    }
    if (!validQty) {
      setOrderError('Enter a valid positive quantity.');
      return;
    }

    let nextCash = account.cashBalance;
    let totalAmount = 0;

    if (side === 'BUY') {
      if (totalBuy > account.cashBalance) {
        setOrderError(`Insufficient virtual cash. Need ${formatCurrency(totalBuy)}, available ${formatCurrency(account.cashBalance)}.`);
        return;
      }
      nextCash = round2(account.cashBalance - totalBuy);
      totalAmount = totalBuy;
    } else {
      const held = currentHolding?.quantity ?? 0;
      if (qty > held) {
        setOrderError(`You hold ${formatNumber(held, 4)} simulated shares of ${ticker}.`);
        return;
      }
      nextCash = round2(account.cashBalance + totalSell);
      totalAmount = totalSell;
    }

    setSubmitting(true);
    try {
      const batch = writeBatch(db);
      const accRef = doc(db, 'demoAccounts', user.uid);
      const tradeRef = doc(collection(db, `demoAccounts/${user.uid}/trades`));
      batch.update(accRef, {
        cashBalance: nextCash,
        updatedAt: serverTimestamp(),
      });
      batch.set(tradeRef, {
        ownerId: user.uid,
        ticker,
        side,
        quantity: qty,
        executionPrice: execPrice,
        simulatedFee,
        totalAmount,
        priceLabel: usingVerifiedQuotes ? `SIMULATED · ${quote?.label || 'Verified ref'}` : 'SIMULATED · Sample Practice Price (Not Live)',
        priceSource: quote?.source || 'Illustrative Demo Dataset (Not Live)',
        epoch: account.resetEpoch,
        isSimulated: true,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await loadDemoData();
      showToast(`SIMULATED ${side}: ${qty} ${ticker} @ ${formatCurrency(execPrice)} (virtual ZAR).`, 'success');
    } catch (err) {
      setOrderError(extractFriendlyFirestoreMessage(err));
      handleFirestoreError(err, OperationType.WRITE, `demoAccounts/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetAccount() {
    if (!user || !account || !emailVerified) return;
    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'demoAccounts', user.uid), {
        cashBalance: STARTING_BALANCE,
        resetEpoch: account.resetEpoch + 1,
        updatedAt: serverTimestamp(),
      });
      setConfirmReset(false);
      await loadDemoData();
      showToast('Simulated account reset to R100,000.00 virtual ZAR.', 'info');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.UPDATE, `demoAccounts/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublishLeaderboard() {
    if (!user || !demoState || !emailVerified) return;
    const cleanAlias = aliasInput.trim().slice(0, LIMITS.aliasMax);
    if (cleanAlias.length < 2) {
      showToast('Choose a display alias of at least 2 characters (your email is never shown).', 'info');
      return;
    }
    setPublishingLb(true);
    try {
      await setDoc(doc(db, 'demoLeaderboard', user.uid), {
        ownerId: user.uid,
        alias: cleanAlias,
        returnPct: demoState.totalReturnPct,
        totalEquityZar: demoState.totalEquity,
        tradesCount: demoState.tradeCount,
        isSimulated: true,
        updatedAt: serverTimestamp(),
      });
      await loadLeaderboard();
      showToast('Published simulated score to the educational leaderboard.', 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.WRITE, `demoLeaderboard/${user.uid}`);
    } finally {
      setPublishingLb(false);
    }
  }

  async function handleLeaveLeaderboard() {
    if (!user || !emailVerified) return;
    try {
      await deleteDoc(doc(db, 'demoLeaderboard', user.uid));
      await loadLeaderboard();
      showToast('Removed your entry from the educational leaderboard.', 'info');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.DELETE, `demoLeaderboard/${user.uid}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Mandatory Prominent SIMULATED Compliance Banner */}
      <div className="bg-[#0B192C] text-white border border-[#D4A63B] rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#D4A63B]">
            SIMULATED TRADING ENVIRONMENT · VIRTUAL MONEY ONLY
          </p>
          <h2 className="text-lg font-bold tracking-tight">Practice without risking real rand</h2>
          <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
            Every order executed here is <strong>SIMULATED</strong> and is never routed to the JSE or any real broker. No real funds are deposited, held, or risked. Reference prices use{' '}
            {usingVerifiedQuotes
              ? 'the connected verified delayed/end-of-day feed.'
              : 'the clearly labelled Illustrative Demo Dataset (not live market prices).'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('portfolio')}
          className="px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
        >
          View Real/Manual Portfolio
        </button>
      </div>

      {!authReady ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">Loading...</div>
      ) : !user ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl">
          <h3 className="text-xl font-bold text-[#0B192C]">Start with R100,000 virtual ZAR</h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sign in to launch your isolated simulated trading account, practice buying and selling JSE equities and ETFs, review how trading fees affect returns, and optionally join the alias-only educational leaderboard.
          </p>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => openAuthModal('register')} className="px-4 py-2.5 text-sm font-medium text-white bg-[#047857] rounded-lg">
              Create free account
            </button>
            <button type="button" onClick={() => openAuthModal('login')} className="px-4 py-2.5 text-sm font-medium text-[#0B192C] border border-slate-300 rounded-lg">
              Sign in
            </button>
          </div>
        </div>
      ) : !account && !loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl">
          <h3 className="text-xl font-bold text-[#0B192C]">Activate your virtual simulator</h3>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Your simulated account begins with <strong className="font-mono">R100,000.00</strong> in virtual ZAR. It stays completely separate from your real manual portfolios.
          </p>
          <button
            type="button"
            disabled={submitting || !emailVerified}
            onClick={() => void handleStartDemoAccount()}
            className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg"
          >
            {submitting ? 'Creating...' : 'Start Demo Account (R100,000 Virtual ZAR)'}
          </button>
        </div>
      ) : account && demoState ? (
        <>
          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total simulated equity</p>
              <p className="mt-1.5 font-mono tabular-nums text-lg font-bold text-[#0B192C]">{formatCurrency(demoState.totalEquity)}</p>
              <p className="text-[11px] text-[#9A6F14]">SIMULATED · Session #{account.resetEpoch}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Virtual cash</p>
              <p className="mt-1.5 font-mono tabular-nums text-lg font-bold text-[#0B192C]">{formatCurrency(account.cashBalance)}</p>
              <p className="text-[11px] text-slate-500">Start: {formatCurrency(account.startingBalance)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Invested value</p>
              <p className="mt-1.5 font-mono tabular-nums text-lg font-bold text-[#0B192C]">{formatCurrency(demoState.investedMarketValue)}</p>
              <p className="text-[11px] text-slate-500">{demoState.holdings.length} open positions</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total P&L (simulated)</p>
              <p className={`mt-1.5 font-mono tabular-nums text-lg font-bold ${demoState.totalPnl >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
                {formatSignedCurrency(demoState.totalPnl)}
              </p>
              <p className={`text-[11px] font-mono tabular-nums ${demoState.totalReturnPct >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
                {formatSignedPercent(demoState.totalReturnPct)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <p className="text-xs text-slate-500">Simulated fees</p>
                <p className="mt-1.5 font-mono tabular-nums text-base font-bold text-[#0B192C]">{formatCurrency(demoState.totalFees)}</p>
              </div>
              {confirmReset ? (
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <button type="button" onClick={() => void handleResetAccount()} className="text-[#B91C1C] font-semibold hover:underline">
                    Confirm reset
                  </button>
                  <button type="button" onClick={() => setConfirmReset(false)} className="text-slate-500">Cancel</button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="mt-2 inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#0B192C]"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset virtual balance</span>
                </button>
              )}
            </div>
          </section>

          {/* Main Grid: Order Ticket + Content Tabs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Simulated Order Ticket */}
            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#9A6F14]">SIMULATED ORDER TICKET</p>
                <h3 className="text-base font-bold text-[#0B192C]">Place practice order</h3>
              </div>

              <div className="flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setSide('BUY');
                    setOrderError('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    side === 'BUY' ? 'bg-[#047857] text-white' : 'text-slate-600'
                  }`}
                >
                  Simulated Buy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSide('SELL');
                    setOrderError('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    side === 'SELL' ? 'bg-[#B91C1C] text-white' : 'text-slate-600'
                  }`}
                >
                  Simulated Sell
                </button>
              </div>

              <form onSubmit={(e) => void handleExecuteSimulatedOrder(e)} className="space-y-3.5">
                <div>
                  <label htmlFor="demo-ticker" className="block text-xs font-medium text-slate-700 mb-1">Security</label>
                  <select
                    id="demo-ticker"
                    value={ticker}
                    onChange={(e) => setTicker(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {catalog
                      .filter((c) => demoQuotes[c.ticker]?.price !== null && demoQuotes[c.ticker]?.price !== undefined)
                      .map((c) => (
                        <option key={c.ticker} value={c.ticker}>
                          {c.ticker} — {c.name} ({formatCurrency(demoQuotes[c.ticker]?.price)})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="text-xs text-slate-600 flex items-center justify-between py-2 border-y border-slate-100">
                  <span>{usingVerifiedQuotes ? 'Reference price' : 'Sample practice price'}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#0B192C]">
                    {formatCurrency(execPrice)}
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="demo-qty" className="text-xs font-medium text-slate-700">Quantity (shares)</label>
                    {side === 'SELL' && currentHolding && (
                      <button
                        type="button"
                        onClick={() => setQtyStr(String(currentHolding.quantity))}
                        className="text-[11px] text-[#047857] hover:underline"
                      >
                        Held: {formatNumber(currentHolding.quantity, 4)}
                      </button>
                    )}
                  </div>
                  <input
                    id="demo-qty"
                    type="number"
                    step="1"
                    min="1"
                    required
                    value={qtyStr}
                    onChange={(e) => setQtyStr(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input type="checkbox" checked={includeFee} onChange={(e) => setIncludeFee(e.target.checked)} />
                  <span>Include illustrative 0.25% simulated brokerage fee</span>
                </label>

                <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Order value</span>
                    <span className="font-mono tabular-nums">{formatCurrency(consideration)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Simulated fee</span>
                    <span className="font-mono tabular-nums">{formatCurrency(simulatedFee)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#0B192C] text-sm pt-1">
                    <span>{side === 'BUY' ? 'Estimated virtual debit' : 'Estimated virtual credit'}</span>
                    <span className="font-mono tabular-nums">{formatCurrency(side === 'BUY' ? totalBuy : totalSell)}</span>
                  </div>
                </div>

                {orderError && <p className="text-xs text-[#B91C1C]">{orderError}</p>}

                <button
                  type="submit"
                  disabled={submitting || !emailVerified || execPrice === null}
                  className={`w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-50 transition-colors ${
                    side === 'BUY' ? 'bg-[#047857] hover:bg-[#065F46]' : 'bg-[#B91C1C] hover:bg-[#991B1B]'
                  }`}
                >
                  {submitting ? 'Executing...' : `Submit SIMULATED ${side}`}
                </button>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Practice only — does not buy or sell real shares on the JSE.
                </p>
              </form>
            </section>

            {/* Right Column Tabs */}
            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-6 overflow-x-auto">
                {(
                  [
                    { id: 'holdings', label: `Holdings (${demoState.holdings.length})` },
                    { id: 'chart', label: `${ticker} Chart` },
                    { id: 'history', label: `Trade History (${trades.length})` },
                    { id: 'leaderboard', label: 'Educational Leaderboard' },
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

              {tab === 'holdings' && (
                <div className="p-5">
                  {demoState.holdings.length === 0 ? (
                    <p className="text-sm text-slate-500 py-8 text-center">
                      No simulated holdings in session #{account.resetEpoch}. Place a simulated buy on the left to practice.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-3">Ticker</th>
                            <th className="py-2.5 px-3 text-right">Qty</th>
                            <th className="py-2.5 px-3 text-right">Avg cost</th>
                            <th className="py-2.5 px-3 text-right">Ref. price</th>
                            <th className="py-2.5 px-3 text-right">Value</th>
                            <th className="py-2.5 pl-3 text-right">Unrealised P&L</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {demoState.holdings.map((h) => (
                            <tr key={h.ticker}>
                              <td className="py-3 pr-3">
                                <button
                                  type="button"
                                  onClick={() => setTicker(h.ticker)}
                                  className="font-mono font-bold text-[#0B192C] hover:text-[#047857]"
                                >
                                  {h.ticker}
                                </button>
                                <p className="text-[10px] text-[#9A6F14]">SIMULATED</p>
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatNumber(h.quantity, 4)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatCurrency(h.avgCost)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{formatCurrency(h.currentPrice)}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">{formatCurrency(h.marketValue)}</td>
                              <td className="py-3 pl-3 text-right font-mono tabular-nums text-xs">
                                {h.unrealisedPnl !== null ? (
                                  <span className={h.unrealisedPnl >= 0 ? 'text-[#047857] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                                    {formatSignedCurrency(h.unrealisedPnl)} ({formatSignedPercent(h.returnPct)})
                                  </span>
                                ) : (
                                  'Unavailable'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === 'chart' && (
                <div className="p-5">
                  <PriceChart ticker={ticker} height={310} forceSample={!usingVerifiedQuotes} />
                </div>
              )}

              {tab === 'history' && (
                <div className="p-5">
                  {trades.length === 0 ? (
                    <p className="text-sm text-slate-500 py-8 text-center">No simulated trades recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-3">Time</th>
                            <th className="py-2 px-2">Label</th>
                            <th className="py-2 px-2">Ticker</th>
                            <th className="py-2 px-2 text-right">Qty</th>
                            <th className="py-2 px-2 text-right">Price</th>
                            <th className="py-2 px-2 text-right">Total</th>
                            <th className="py-2 pl-2">Price source</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {trades.map((t) => (
                            <tr key={t.id}>
                              <td className="py-2.5 pr-3 font-mono whitespace-nowrap">{formatTimestamp(t.createdAt)}</td>
                              <td className="py-2.5 px-2 font-semibold whitespace-nowrap">
                                <span className={t.side === 'BUY' ? 'text-[#047857]' : 'text-[#B91C1C]'}>
                                  SIMULATED {t.side}
                                </span>
                                <span className="text-slate-400 font-normal"> · #{t.epoch}</span>
                              </td>
                              <td className="py-2.5 px-2 font-mono font-bold text-[#0B192C]">{t.ticker}</td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums">{t.quantity}</td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums">{formatCurrency(t.executionPrice)}</td>
                              <td className="py-2.5 px-2 text-right font-mono tabular-nums">{formatCurrency(t.totalAmount)}</td>
                              <td className="py-2.5 pl-2 text-slate-500">{t.priceLabel}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === 'leaderboard' && (
                <div className="p-5 space-y-5">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                    <p className="text-xs text-slate-700 leading-relaxed">
                      <strong className="text-[#0B192C]">Opt-in educational competition (SIMULATED returns only):</strong> Only your chosen alias, simulated return %, total simulated equity, and trade count are shared. Your email address and real portfolio are never displayed.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={LIMITS.aliasMax}
                        value={aliasInput}
                        onChange={(e) => setAliasInput(e.target.value)}
                        placeholder="Public alias (e.g. JoziLearner)"
                        className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        disabled={publishingLb || !emailVerified}
                        onClick={() => void handlePublishLeaderboard()}
                        className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E] disabled:opacity-50"
                      >
                        Publish / update my score
                      </button>
                      {leaderboard.some((r) => r.ownerId === user.uid) && (
                        <button
                          type="button"
                          onClick={() => void handleLeaveLeaderboard()}
                          className="min-h-[40px] px-3 py-2 text-xs font-medium text-[#B91C1C] hover:underline"
                        >
                          Remove me
                        </button>
                      )}
                    </div>
                  </div>

                  {leaderboard.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6">
                      No learners have opted into the educational leaderboard yet. Publish your alias above to appear.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2 pr-3">Rank</th>
                            <th className="py-2 px-3">Alias</th>
                            <th className="py-2 px-3 text-right">Simulated equity</th>
                            <th className="py-2 px-3 text-right">Return %</th>
                            <th className="py-2 pl-3 text-right">Trades</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {leaderboard.map((row, idx) => (
                            <tr key={row.ownerId} className={row.ownerId === user.uid ? 'bg-emerald-50/50' : ''}>
                              <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">#{idx + 1}</td>
                              <td className="py-2.5 px-3 font-medium text-[#0B192C]">
                                {row.alias}
                                {row.ownerId === user.uid && <span className="ml-1.5 text-xs text-[#047857]">(You)</span>}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatCurrency(row.totalEquityZar)}</td>
                              <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${row.returnPct >= 0 ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
                                {formatSignedPercent(row.returnPct)}
                              </td>
                              <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-xs text-slate-600">{row.tradesCount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
