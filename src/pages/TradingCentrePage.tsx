import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  Link2,
  Lock,
  ReceiptText,
  ShieldAlert,
} from 'lucide-react';
import {
  addDoc,
  collection,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, extractFriendlyFirestoreMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import type { PartnerInquiry } from '../types/domain';
import { estimateSaOrderCosts, formatCurrency, formatTimestamp } from '../utils/finance';
import { LIMITS } from '../utils/validation';
import { DataStatusText, SafeImage } from '../components/Brand';

type TradingTab = 'brokers' | 'onboarding' | 'connect' | 'preview' | 'orders';

const ARCHITECTURE_TABS: Array<{ id: TradingTab; label: string }> = [
  { id: 'brokers', label: 'Broker selection' },
  { id: 'onboarding', label: 'Onboarding & KYC' },
  { id: 'connect', label: 'Account connection' },
  { id: 'preview', label: 'Order preview' },
  { id: 'orders', label: 'Orders, history & balances' },
];

export function TradingCentrePage() {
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

  const [tab, setTab] = useState<TradingTab>('brokers');

  // Interactive non-executing order preview state
  const [ticker, setTicker] = useState('FSR');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState('50');
  const [limitPrice, setLimitPrice] = useState('');
  const [brokeragePct, setBrokeragePct] = useState('0.25');

  // Waitlist expression of interest
  const [contactName, setContactName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [myInquiries, setMyInquiries] = useState<PartnerInquiry[]>([]);

  useEffect(() => {
    if (profile?.displayName && !contactName) setContactName(profile.displayName);
    else if (user?.displayName && !contactName) setContactName(user.displayName);
  }, [contactName, profile?.displayName, user?.displayName]);

  const loadMyInquiries = useCallback(async () => {
    if (!user) {
      setMyInquiries([]);
      return;
    }
    try {
      const snap = await getDocs(
        query(collection(db, 'partnerInquiries'), where('submitterId', '==', user.uid), limit(20)),
      );
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerInquiry, 'id'>) }))
        .filter((r) => r.inquiryType === 'TRADING_WAITLIST');
      setMyInquiries(rows);
    } catch {
      setMyInquiries([]);
    }
  }, [user]);

  useEffect(() => {
    if (authReady) void loadMyInquiries();
  }, [authReady, loadMyInquiries]);

  const selectedCompany = useMemo(
    () => catalog.find((c) => c.ticker === ticker) ?? catalog[0],
    [catalog, ticker],
  );
  const quote = snapshot?.quotes?.[ticker];
  const isEtf = selectedCompany?.instrumentType === 'ETF' || selectedCompany?.instrumentType === 'ETN';

  const effectivePrice = useMemo(() => {
    const manual = Number(limitPrice);
    if (limitPrice.trim() !== '' && Number.isFinite(manual) && manual > 0) return manual;
    if (quote && quote.price !== null && quote.price > 0) return quote.price;
    return 0;
  }, [limitPrice, quote]);

  const parsedQty = Math.max(0, Number(quantity) || 0);
  const parsedBrok = Math.max(0, Math.min(5, Number(brokeragePct) || 0));

  const preview = useMemo(
    () => estimateSaOrderCosts(side, parsedQty, effectivePrice, parsedBrok, Boolean(isEtf)),
    [effectivePrice, isEtf, parsedBrok, parsedQty, side],
  );

  async function handleJoinWaitlist(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!emailVerified) {
      setFormError('Please verify your email address before registering your interest.');
      return;
    }
    const cleanName = contactName.trim().slice(0, LIMITS.displayNameMax);
    const cleanNote = note.trim().slice(0, LIMITS.inquiryNoteMax);
    if (cleanName.length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await addDoc(collection(db, 'partnerInquiries'), {
        submitterId: user.uid,
        inquiryType: 'TRADING_WAITLIST',
        organisation: '',
        fspNumber: '',
        contactName: cleanName,
        note: cleanNote,
        status: 'RECEIVED',
        createdAt: serverTimestamp(),
      });
      setNote('');
      await loadMyInquiries();
      showToast('Your trading waitlist interest has been recorded.', 'success');
    } catch (err) {
      setFormError(extractFriendlyFirestoreMessage(err));
      handleFirestoreError(err, OperationType.CREATE, 'partnerInquiries');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="bg-[#0B192C] text-white rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4A63B]">
            Trading Centre · Partner-gated architecture
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
            Real trading via authorised brokerage partners only
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            Real order execution is currently inactive until an appropriately FSCA-authorised brokerage partner completes
            technical integration and all required regulatory arrangements.
          </p>
          <div className="pt-3 border-t border-[#1B3556] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-200">
            <span>
              <strong className="text-white font-semibold">Partner status:</strong>{' '}
              {platformConfig.brokerPartnerStatus}
            </span>
          </div>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('demo')}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Practice in Demo Trading</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('plans')}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-white border border-white/25 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Broker partnership inquiry</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[220px]">
          <SafeImage
            src="/src/assets/images/trading_architecture_1797583383410.jpg"
            alt="Architectural dark navy steel and warm limestone atrium"
            className="w-full h-full object-cover"
            fallbackTitle="Trading Centre Architecture"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B192C]/65 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0B192C]/55 lg:to-transparent" />
        </div>
      </section>

      <div className="bg-amber-50/80 border border-amber-300 rounded-xl p-4 sm:p-5 flex items-start gap-3 text-xs sm:text-sm text-amber-950 leading-relaxed">
        <ShieldAlert className="w-5 h-5 text-[#9A6F14] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Custody &amp; safety notice:</strong> Stock Master SA does not accept, hold, or
          pool customer investment funds, does not act as a stockbroker, and never asks for your brokerage password or banking
          PIN. When live trading launches, funds and custody remain exclusively with the authorised brokerage partner.
        </p>
      </div>

      <section className="space-y-5">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-2" role="tablist" aria-label="Trading Centre modules">
          {ARCHITECTURE_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`min-h-[42px] px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0B192C] text-[#0B192C]'
                    : 'border-transparent text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'brokers' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <Building2 className="w-5 h-5 text-[#0B192C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#0B192C]">Authorised brokerage partner selection</h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  No brokerage partner is currently activated. Every listed partner will be required to hold valid FSCA
                  authorisation and appropriate JSE membership or clearing arrangements before activation.
                </p>
              </div>
            </div>
            <div className="bg-[#F7F9FC] rounded-lg p-5 space-y-2 text-sm text-slate-700">
              <p className="font-semibold text-[#0B192C]">Minimum requirements before any broker appears here:</p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <li>Active FSCA Financial Services Provider (FSP) licence verified against the public FSCA register.</li>
                <li>Signed API / partner integration agreement with segregated client fund custody.</li>
                <li>Published, transparent fee schedule (brokerage, Strate, STT, IPL, and VAT).</li>
                <li>Token-based OAuth / delegated session authorisation — never raw password sharing.</li>
              </ul>
            </div>
          </div>
        )}

        {tab === 'onboarding' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <FileCheck2 className="w-5 h-5 text-[#0B192C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#0B192C]">Customer onboarding &amp; identity verification (FICA / KYC)</h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Identity verification is conducted directly by the authorised brokerage partner once active. Do not enter
                  South African ID numbers, passport scans, or proof-of-address documents on this page.
                </p>
              </div>
            </div>
            <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              {[
                {
                  step: '01 · Partner handoff',
                  detail: 'Select an authorised partner and review their disclosures, FSP number, and fee schedule.',
                },
                {
                  step: '02 · FICA verification',
                  detail: 'Complete identity, address, and tax-residency checks directly inside the broker’s secure portal.',
                },
                {
                  step: '03 · Account approval',
                  detail: 'Once the broker approves your account, connect via scoped authorisation to view balances and preview orders.',
                },
              ].map((s) => (
                <li key={s.step} className="bg-[#F7F9FC] rounded-lg p-4 space-y-1.5">
                  <p className="font-mono text-xs font-semibold text-[#9A6F14]">{s.step}</p>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{s.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {tab === 'connect' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <Link2 className="w-5 h-5 text-[#0B192C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#0B192C]">Broker account connection</h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Account linking uses standard delegated authorisation tokens supplied directly by the partner broker. You will
                  be able to revoke access at any time from your account settings or inside your broker portal.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F7F9FC] rounded-lg p-5">
              <div className="space-y-1 text-xs sm:text-sm">
                <p className="font-semibold text-[#0B192C]">Connected brokerage accounts: 0</p>
                <p className="text-slate-600">Connection buttons remain locked until a partner integration is active.</p>
              </div>
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-slate-500 bg-slate-200 rounded-lg cursor-not-allowed whitespace-nowrap"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Connect broker — unavailable</span>
              </button>
            </div>
          </div>
        )}

        {tab === 'preview' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#0B192C]">Illustrative order preview</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                  Estimate South African statutory charges (such as 0.25% STT on equity purchases) before live trading launches.
                  This preview never submits or routes an order.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Order side">
                {(['BUY', 'SELL'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSide(s)}
                    className={`min-h-[44px] text-sm font-semibold rounded-lg border transition-colors ${
                      side === s
                        ? s === 'BUY'
                          ? 'bg-[#047857] text-white border-[#047857]'
                          : 'bg-[#0B192C] text-white border-[#0B192C]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {s === 'BUY' ? 'Buy preview' : 'Sell preview'}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="tc-ticker" className="block text-xs font-medium text-slate-700 mb-1">
                  JSE security
                </label>
                <select
                  id="tc-ticker"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {catalog.map((c) => (
                    <option key={c.ticker} value={c.ticker}>
                      {c.ticker} — {c.name} ({c.instrumentType})
                    </option>
                  ))}
                </select>
                {quote && (
                  <p className="mt-1 text-xs text-slate-500">
                    Feed price:{' '}
                    <span className="font-mono tabular-nums text-[#0B192C]">
                      {formatCurrency(quote.price, quote.currency)}
                    </span>{' '}
                    · <DataStatusText classification={quote.classification} />
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="tc-qty" className="block text-xs font-medium text-slate-700 mb-1">
                    Quantity
                  </label>
                  <input
                    id="tc-qty"
                    type="number"
                    min="0"
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="tc-price" className="block text-xs font-medium text-slate-700 mb-1">
                    Assumed price (ZAR)
                  </label>
                  <input
                    id="tc-price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={limitPrice}
                    onChange={(e) => setLimitPrice(e.target.value)}
                    placeholder={quote?.price ? String(quote.price) : 'Enter price'}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="tc-brok" className="block text-xs font-medium text-slate-700 mb-1">
                    Brokerage (%)
                  </label>
                  <input
                    id="tc-brok"
                    type="number"
                    min="0"
                    max="5"
                    step="0.05"
                    value={brokeragePct}
                    onChange={(e) => setBrokeragePct(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#F7F9FC] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <span className="text-sm font-bold text-[#0B192C] inline-flex items-center gap-2">
                    <ReceiptText className="w-4 h-4" aria-hidden="true" />
                    Illustrative fee breakdown
                  </span>
                  <span className="text-xs font-mono text-slate-600">{isEtf ? 'ETF/ETN' : 'Equity'}</span>
                </div>
                {effectivePrice <= 0 ? (
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Enter an assumed share price in ZAR to preview estimated fees (no live price is connected).
                  </p>
                ) : (
                  <dl className="space-y-2.5 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-600">Consideration ({parsedQty} × {formatCurrency(effectivePrice)})</dt>
                      <dd className="font-mono font-medium text-[#0B192C] tabular-nums">{formatCurrency(preview.consideration)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-600">Estimated brokerage ({parsedBrok}%)</dt>
                      <dd className="font-mono text-slate-700 tabular-nums">{formatCurrency(preview.brokerageEstimate)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-600">
                        STT ({side === 'BUY' && !isEtf ? '0.25% on equity buys' : 'Exempt on sells & ETFs'})
                      </dt>
                      <dd className="font-mono text-slate-700 tabular-nums">{formatCurrency(preview.stt)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-600">IPL estimate (~0.0002%)</dt>
                      <dd className="font-mono text-slate-700 tabular-nums">{formatCurrency(preview.iplEstimate)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-600">VAT on brokerage (15%)</dt>
                      <dd className="font-mono text-slate-700 tabular-nums">{formatCurrency(preview.vatOnBrokerage)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 pt-3 border-t border-slate-200 font-semibold text-[#0B192C]">
                      <dt>{side === 'BUY' ? 'Estimated total debit' : 'Estimated net proceeds'}</dt>
                      <dd className="font-mono text-base tabular-nums">{formatCurrency(preview.estimatedTotal)}</dd>
                    </div>
                  </dl>
                )}
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Illustrative estimate only. Excludes Strate settlement minimums and partner-specific platform charges.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold text-slate-500 bg-slate-200 rounded-lg cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Real trading unavailable — partner not active</span>
                </button>
                <p className="text-center text-xs text-slate-600">
                  Want to practice with virtual R100,000?{' '}
                  <button
                    type="button"
                    onClick={() => navigate('demo')}
                    className="font-semibold text-[#047857] hover:underline"
                  >
                    Open Demo Trading
                  </button>
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Open order status', text: 'No open orders. Connect an authorised brokerage partner once active.' },
              { title: 'Broker transaction history', text: 'No synced broker executions. Your manual records live in My Portfolio.' },
              { title: 'Brokerage account balances', text: 'Unavailable. Stock Master SA does not hold or display custody balances without a connected partner.' },
            ].map((item) => (
              <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
                <h3 className="text-sm font-bold text-[#0B192C]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-2.5">
          <h2 className="text-lg font-bold text-[#0B192C]">Notify me when partner trading launches</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Register an expression of interest to be informed when our first FSCA-authorised brokerage partner is ready.
            Please do not include ID numbers, bank details, or brokerage credentials.
          </p>
          {myInquiries.length > 0 && (
            <div className="pt-3 space-y-1.5">
              <p className="text-xs font-semibold text-[#047857] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>You have {myInquiries.length} recorded waitlist {myInquiries.length === 1 ? 'request' : 'requests'}</span>
              </p>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Latest status: {myInquiries[0].status} · {formatTimestamp(myInquiries[0].createdAt)}
              </p>
            </div>
          )}
        </div>
        <div className="lg:col-span-7">
          {!user ? (
            <div className="bg-[#F7F9FC] rounded-lg p-6 space-y-3">
              <p className="text-sm text-slate-700">Sign in to register your interest in future partner-integrated trading.</p>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
              >
                Sign in to register interest
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleJoinWaitlist(e)} className="space-y-4">
              <div>
                <label htmlFor="wl-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Your name
                </label>
                <input
                  id="wl-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="wl-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Optional note (e.g. broker you currently use, features you want)
                </label>
                <textarea
                  id="wl-note"
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Do not include ID numbers, bank details, or passwords."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              {formError && <p className="text-xs text-[#B91C1C]">{formError}</p>}
              <button
                type="submit"
                disabled={submitting || !emailVerified}
                className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                {submitting ? 'Submitting...' : 'Join trading waitlist'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
