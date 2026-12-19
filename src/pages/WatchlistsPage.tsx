import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Plus, Trash2, X } from 'lucide-react';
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
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, extractFriendlyFirestoreMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import type { AlertCondition, PriceAlert, Watchlist } from '../types/domain';
import { formatCurrency } from '../utils/finance';
import { LIMITS } from '../utils/validation';
import { DataStatusText, DeltaText, SampleModeBar } from '../components/Brand';

const CONDITION_LABELS: Record<AlertCondition, string> = {
  PRICE_ABOVE: 'Price rises above (ZAR)',
  PRICE_BELOW: 'Price drops below (ZAR)',
  CHANGE_PCT_ABOVE: 'Daily % rises above (%)',
  CHANGE_PCT_BELOW: 'Daily % drops below (%)',
};

export function WatchlistsPage() {
  const {
    user,
    profile,
    authReady,
    emailVerified,
    openAuthModal,
    platformConfig,
    catalog,
    snapshot,
    navigate,
    showToast,
  } = useApp();

  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [selectedWlId, setSelectedWlId] = useState('');
  const [newWlName, setNewWlName] = useState('');
  const [tickerToAdd, setTickerToAdd] = useState('FSR');

  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [alertTicker, setAlertTicker] = useState('FSR');
  const [alertCond, setAlertCond] = useState<AlertCondition>('PRICE_ABOVE');
  const [alertThreshold, setAlertThreshold] = useState('');
  const [browserNotify, setBrowserNotify] = useState(false);

  const plan = profile?.plan ?? 'free';
  const maxWatchlists = plan === 'premium' ? platformConfig.premiumWatchlistLimit : platformConfig.freeWatchlistLimit;
  const quotes = snapshot?.quotes ?? {};
  const isVerifiedFeedActive =
    Boolean(snapshot) &&
    snapshot?.mode === 'verified' &&
    snapshot?.classification !== 'UNAVAILABLE' &&
    snapshot?.classification !== 'SAMPLE_DEMO';

  const loadData = useCallback(async () => {
    if (!user) {
      setWatchlists([]);
      setAlerts([]);
      return;
    }
    try {
      const [wSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'watchlists'), where('ownerId', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'alerts'), where('ownerId', '==', user.uid), limit(100))),
      ]);
      const wList = wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Watchlist, 'id'>) }));
      wList.sort((a, b) => a.name.localeCompare(b.name));
      setWatchlists(wList);
      setSelectedWlId((prev) => (prev && wList.some((w) => w.id === prev) ? prev : wList[0]?.id ?? ''));
      setAlerts(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PriceAlert, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'watchlists');
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) void loadData();
  }, [authReady, user, loadData]);

  const selectedWl = watchlists.find((w) => w.id === selectedWlId) ?? null;

  async function handleCreateWatchlist(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !emailVerified) return;
    if (watchlists.length >= maxWatchlists) {
      showToast(`Your ${plan} plan supports up to ${maxWatchlists} watchlists.`, 'info');
      return;
    }
    const name = newWlName.trim().slice(0, LIMITS.watchlistNameMax);
    if (!name) return;
    try {
      const ref = await addDoc(collection(db, 'watchlists'), {
        ownerId: user.uid,
        name,
        tickers: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewWlName('');
      await loadData();
      setSelectedWlId(ref.id);
      showToast(`Watchlist "${name}" created.`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.CREATE, 'watchlists');
    }
  }

  async function handleAddTicker() {
    if (!user || !emailVerified || !selectedWl) return;
    if (selectedWl.tickers.includes(tickerToAdd)) {
      showToast(`${tickerToAdd} is already in "${selectedWl.name}".`, 'info');
      return;
    }
    if (selectedWl.tickers.length >= LIMITS.watchlistTickersMax) {
      showToast(`Up to ${LIMITS.watchlistTickersMax} securities per watchlist.`, 'error');
      return;
    }
    const next = [...selectedWl.tickers, tickerToAdd];
    try {
      await updateDoc(doc(db, 'watchlists', selectedWl.id), {
        tickers: next,
        updatedAt: serverTimestamp(),
      });
      setWatchlists((prev) => prev.map((w) => (w.id === selectedWl.id ? { ...w, tickers: next } : w)));
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.UPDATE, `watchlists/${selectedWl.id}`);
    }
  }

  async function handleRemoveTicker(ticker: string) {
    if (!user || !emailVerified || !selectedWl) return;
    const next = selectedWl.tickers.filter((t) => t !== ticker);
    try {
      await updateDoc(doc(db, 'watchlists', selectedWl.id), {
        tickers: next,
        updatedAt: serverTimestamp(),
      });
      setWatchlists((prev) => prev.map((w) => (w.id === selectedWl.id ? { ...w, tickers: next } : w)));
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.UPDATE, `watchlists/${selectedWl.id}`);
    }
  }

  async function handleDeleteWatchlist(id: string) {
    if (!user || !emailVerified) return;
    try {
      await deleteDoc(doc(db, 'watchlists', id));
      await loadData();
      showToast('Watchlist deleted.', 'info');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.DELETE, `watchlists/${id}`);
    }
  }

  async function handleCreateAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !emailVerified) return;
    const threshold = Number(alertThreshold);
    if (!Number.isFinite(threshold)) return;

    let notifyAllowed = false;
    if (browserNotify && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') notifyAllowed = true;
      else if (Notification.permission !== 'denied') {
        const perm = await Notification.requestPermission();
        notifyAllowed = perm === 'granted';
      }
    }

    try {
      await addDoc(collection(db, 'alerts'), {
        ownerId: user.uid,
        ticker: alertTicker,
        condition: alertCond,
        threshold,
        active: true,
        browserNotify: notifyAllowed,
        lastStatus: isVerifiedFeedActive ? 'Active — monitoring verified feed' : 'Waiting for verified market feed',
        lastTriggeredAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAlertThreshold('');
      await loadData();
      showToast(
        isVerifiedFeedActive
          ? `Alert saved for ${alertTicker}.`
          : `Alert saved for ${alertTicker}. It will only trigger once a verified market data feed is connected.`,
        'success',
      );
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.CREATE, 'alerts');
    }
  }

  async function handleEvaluateAlertsNow() {
    if (!isVerifiedFeedActive || !user || !emailVerified) {
      showToast('Alerts cannot be evaluated because no verified market data feed is connected. Sample data never triggers alerts.', 'info');
      return;
    }
    let triggeredCount = 0;
    const nowIso = new Date().toISOString();
    for (const a of alerts) {
      if (!a.active) continue;
      const q = quotes[a.ticker];
      if (!q || q.isSample || q.classification === 'UNAVAILABLE' || q.classification === 'SAMPLE_DEMO') continue;
      let hit = false;
      if (a.condition === 'PRICE_ABOVE' && q.price !== null && q.price >= a.threshold) hit = true;
      if (a.condition === 'PRICE_BELOW' && q.price !== null && q.price <= a.threshold) hit = true;
      if (a.condition === 'CHANGE_PCT_ABOVE' && q.changePct !== null && q.changePct >= a.threshold) hit = true;
      if (a.condition === 'CHANGE_PCT_BELOW' && q.changePct !== null && q.changePct <= a.threshold) hit = true;

      if (hit) {
        triggeredCount += 1;
        await updateDoc(doc(db, 'alerts', a.id), {
          lastStatus: `Triggered (${q.label})`,
          lastTriggeredAt: nowIso.slice(0, 19) + 'Z',
          updatedAt: serverTimestamp(),
        });
        if (a.browserNotify && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(`Stock Master SA Alert: ${a.ticker}`, {
            body: `${CONDITION_LABELS[a.condition]} ${a.threshold} (${q.label})`,
          });
        }
      }
    }
    await loadData();
    showToast(
      triggeredCount > 0 ? `${triggeredCount} verified alert${triggeredCount === 1 ? '' : 's'} triggered.` : 'Checked active alerts against verified feed — none triggered.',
      triggeredCount > 0 ? 'success' : 'info',
    );
  }

  async function handleToggleAlert(a: PriceAlert) {
    if (!user || !emailVerified) return;
    try {
      await updateDoc(doc(db, 'alerts', a.id), {
        active: !a.active,
        updatedAt: serverTimestamp(),
      });
      setAlerts((prev) => prev.map((x) => (x.id === a.id ? { ...x, active: !a.active } : x)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `alerts/${a.id}`);
    }
  }

  async function handleDeleteAlert(id: string) {
    if (!user || !emailVerified) return;
    try {
      await deleteDoc(doc(db, 'alerts', id));
      setAlerts((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `alerts/${id}`);
    }
  }

  if (!authReady) return <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">Loading...</div>;

  if (!user) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl">
        <h2 className="text-2xl font-bold text-[#0B192C]">Watchlists & verified alerts</h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Sign in to save JSE companies and ETFs across multiple watchlists and configure price or percentage movement alerts evaluated strictly against verified market data.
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
    );
  }

  return (
    <div className="space-y-6">
      <SampleModeBar />

      {/* Watchlists */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0B192C]">My watchlists</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Using {watchlists.length} of {maxWatchlists} watchlists ({plan === 'premium' ? 'Premium' : 'Free'} plan).{' '}
              {plan === 'free' && (
                <button type="button" onClick={() => navigate('plans')} className="text-[#047857] font-medium hover:underline">
                  Compare plans
                </button>
              )}
            </p>
          </div>
          <form onSubmit={(e) => void handleCreateWatchlist(e)} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={LIMITS.watchlistNameMax}
              value={newWlName}
              onChange={(e) => setNewWlName(e.target.value)}
              placeholder="New watchlist name"
              className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={!emailVerified || watchlists.length >= maxWatchlists}
              className="min-h-[40px] inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E] disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Create</span>
            </button>
          </form>
        </div>

        {watchlists.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-100">
            {watchlists.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedWlId(w.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  w.id === selectedWlId
                    ? 'bg-[#0B192C] text-white border-[#0B192C]'
                    : 'bg-white text-[#0B192C] border-slate-200 hover:bg-slate-50'
                }`}
              >
                {w.name} ({w.tickers.length})
              </button>
            ))}
          </div>
        )}

        {selectedWl ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select security to add"
                  value={tickerToAdd}
                  onChange={(e) => setTickerToAdd(e.target.value)}
                  className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {catalog.map((c) => (
                    <option key={c.ticker} value={c.ticker}>
                      {c.ticker} — {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleAddTicker()}
                  disabled={!emailVerified}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg whitespace-nowrap disabled:opacity-50"
                >
                  Add ticker
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteWatchlist(selectedWl.id)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#B91C1C]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete watchlist</span>
              </button>
            </div>

            {selectedWl.tickers.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No securities added to “{selectedWl.name}” yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4">Instrument</th>
                      <th className="py-2 px-3 text-right">Price</th>
                      <th className="py-2 px-3 text-right">Daily %</th>
                      <th className="py-2 px-3 text-right">Status</th>
                      <th className="py-2 pl-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedWl.tickers.map((t) => {
                      const comp = catalog.find((c) => c.ticker === t);
                      const q = quotes[t];
                      return (
                        <tr key={t}>
                          <td className="py-3 pr-4">
                            <button
                              type="button"
                              onClick={() => navigate('company', t)}
                              className="font-mono font-bold text-[#0B192C] hover:text-[#047857]"
                            >
                              {t}
                            </button>
                            {comp && <span className="ml-2 text-slate-600 text-xs">{comp.name}</span>}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{formatCurrency(q?.price)}</td>
                          <td className="py-3 px-3 text-right text-xs"><DeltaText pct={q?.changePct} /></td>
                          <td className="py-3 px-3 text-right text-xs"><DataStatusText classification={q?.classification ?? 'UNAVAILABLE'} /></td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => void handleRemoveTicker(t)}
                              aria-label={`Remove ${t}`}
                              className="p-1.5 text-slate-400 hover:text-[#B91C1C]"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Create your first watchlist above to start tracking JSE shares and ETFs.</p>
        )}
      </section>

      {/* Alerts Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0B192C]">Price & movement alerts</h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-2xl">
              Alerts evaluate <strong>strictly against verified market data</strong> (Real-time, Delayed, or End-of-day). Sample/demo prices never trigger notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleEvaluateAlertsNow()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Check against verified feed</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleCreateAlert(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-4 border-b border-slate-100">
          <div className="sm:col-span-3">
            <label htmlFor="al-ticker" className="block text-xs font-medium text-slate-700 mb-1">Ticker</label>
            <select
              id="al-ticker"
              value={alertTicker}
              onChange={(e) => setAlertTicker(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {catalog.map((c) => (
                <option key={c.ticker} value={c.ticker}>{c.ticker} — {c.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="al-cond" className="block text-xs font-medium text-slate-700 mb-1">Condition</label>
            <select
              id="al-cond"
              value={alertCond}
              onChange={(e) => setAlertCond(e.target.value as AlertCondition)}
              className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {(Object.keys(CONDITION_LABELS) as AlertCondition[]).map((k) => (
                <option key={k} value={k}>{CONDITION_LABELS[k]}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="al-thresh" className="block text-xs font-medium text-slate-700 mb-1">Threshold</label>
            <input
              id="al-thresh"
              type="number"
              step="any"
              required
              value={alertThreshold}
              onChange={(e) => setAlertThreshold(e.target.value)}
              placeholder={alertCond.includes('PCT') ? 'e.g. 3.5' : 'e.g. 80.00'}
              className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={!emailVerified}
              className="w-full min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg"
            >
              Save alert
            </button>
          </div>
          <div className="sm:col-span-12">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input type="checkbox" checked={browserNotify} onChange={(e) => setBrowserNotify(e.target.checked)} />
              <span>Send browser notification when supported and triggered by a verified feed</span>
            </label>
          </div>
        </form>

        {alerts.length === 0 ? (
          <p className="text-sm text-slate-500">No alerts configured yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {alerts.map((a) => (
              <div key={a.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium text-[#0B192C]">
                    <span className="font-mono font-bold">{a.ticker}</span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                    <span>{CONDITION_LABELS[a.condition]}</span>{' '}
                    <span className="font-mono tabular-nums font-semibold">{a.threshold}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {a.active ? (isVerifiedFeedActive ? a.lastStatus : 'Paused — Waiting for verified market feed') : 'Disabled'}
                    {a.lastTriggeredAt ? ` · Last triggered ${a.lastTriggeredAt}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleToggleAlert(a)}
                    className="font-medium text-[#0B192C] hover:underline"
                  >
                    {a.active ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAlert(a.id)}
                    className="text-slate-500 hover:text-[#B91C1C]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
