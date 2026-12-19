import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, extractFriendlyFirestoreMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency } from '../utils/finance';
import { LIMITS } from '../utils/validation';

export function PlansPage() {
  const { user, profile, emailVerified, platformConfig, openAuthModal, showToast } = useApp();

  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [organisation, setOrganisation] = useState('');
  const [fspNumber, setFspNumber] = useState('');
  const [contactName, setContactName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (profile?.displayName && !contactName) setContactName(profile.displayName);
    else if (user?.displayName && !contactName) setContactName(user.displayName);
  }, [contactName, profile?.displayName, user?.displayName]);

  const currentPlan = profile?.plan ?? 'free';

  async function handleBrokerInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!emailVerified) {
      setError('Please verify your email address before submitting a partnership inquiry.');
      return;
    }
    const cleanOrg = organisation.trim().slice(0, 120);
    const cleanFsp = fspNumber.trim().slice(0, 40);
    const cleanName = contactName.trim().slice(0, LIMITS.displayNameMax);
    const cleanNote = note.trim().slice(0, LIMITS.inquiryNoteMax);
    if (cleanOrg.length < 2) {
      setError('Please enter your organisation name.');
      return;
    }
    if (cleanName.length < 2) {
      setError('Please enter a contact name (at least 2 characters).');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await addDoc(collection(db, 'partnerInquiries'), {
        submitterId: user.uid,
        inquiryType: 'BROKER_PARTNER',
        organisation: cleanOrg,
        fspNumber: cleanFsp,
        contactName: cleanName,
        note: cleanNote,
        status: 'RECEIVED',
        createdAt: serverTimestamp(),
      });
      setOrganisation('');
      setFspNumber('');
      setNote('');
      setSubmitted(true);
      showToast('Broker partnership inquiry submitted for review.', 'success');
    } catch (err) {
      setError(extractFriendlyFirestoreMessage(err));
      handleFirestoreError(err, OperationType.CREATE, 'partnerInquiries');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            Plans &amp; Broker Partnerships
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Built with a free-first approach so South Africans can learn, research, and track portfolios without barriers.
            Configurable preview pricing — no payment card is collected until a verified South African payment gateway is connected.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg self-start shrink-0" role="group" aria-label="Billing interval">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              billing === 'monthly' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              billing === 'annual' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            Annual
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Free-first core</p>
              <h2 className="mt-1 text-xl font-bold text-[#0B192C]">Free</h2>
              <p className="mt-3 text-3xl font-bold font-mono text-[#0B192C] tabular-nums">
                {formatCurrency(platformConfig.freePriceZar)}
                <span className="text-sm font-sans font-normal text-slate-500"> / month</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">
                Everything needed to learn the JSE, read news headlines, and track manual holdings.
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                'Full 12-lesson Stock Academy, quizzes & printable certificate',
                'JSE Company & ETF Directory and Market Dashboard',
                'Stock Research Centre & Dividend Centre',
                `Up to ${platformConfig.freeWatchlistLimit} personal watchlists`,
                'Manual portfolio tracking, CSV import/export & audit ledger',
                'Demo Trading simulator (virtual R100,000, SIMULATED)',
                'Allowlisted Market News headlines & official links',
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            disabled={Boolean(user) && currentPlan === 'free'}
            onClick={() => !user && openAuthModal('register')}
            className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 text-[#0B192C] hover:bg-slate-50 disabled:opacity-60 disabled:cursor-default whitespace-nowrap"
          >
            {user ? (currentPlan === 'free' ? 'Current plan' : 'Included in Premium') : 'Start free'}
          </button>
        </article>

        <article className="bg-[#0B192C] text-white border border-[#1B3556] rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A63B]">
                Configurable preview tier
              </p>
              <h2 className="mt-1 text-xl font-bold">Premium</h2>
              <p className="mt-3 text-3xl font-bold font-mono tabular-nums">
                {billing === 'monthly'
                  ? formatCurrency(platformConfig.premiumPriceZar)
                  : formatCurrency(platformConfig.premiumAnnualZar)}
                <span className="text-sm font-sans font-normal text-slate-300">
                  {billing === 'monthly' ? ' / month' : ' / year'}
                </span>
              </p>
              <p className="mt-2 text-xs text-slate-300">
                Planned for active learners and long-term investors as licensed data tiers expand.
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-slate-200">
              {[
                'Everything in Free',
                `Up to ${platformConfig.premiumWatchlistLimit} watchlists across ZA & international lists`,
                'Priority access to verified market alerts (once feed connected)',
                'Expanded portfolio & dividend comparison exports',
                'Licensed data-tier access when enabled by Stock Master SA',
                'Early access to approved brokerage partner integrations',
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-lg bg-white/15 text-white/85 cursor-not-allowed whitespace-nowrap"
            >
              {user && currentPlan === 'premium' ? 'Current plan (admin assigned)' : 'Billing gateway not yet connected'}
            </button>
            <p className="text-[11px] text-slate-400 text-center">
              No card details are collected during preview.
            </p>
          </div>
        </article>

        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F14]">
                Institutional &amp; FSP
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#0B192C]">Broker Partnerships</h2>
              <p className="mt-3 text-2xl font-bold text-[#0B192C]">Custom agreement</p>
              <p className="mt-2 text-xs text-slate-600">
                For FSCA-authorised stockbrokers, ETF issuers, and regulated financial data providers.
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                'Partner-gated Trading Centre API & delegated OAuth integration',
                'Segregated custody remains strictly with your licensed entity',
                'Transparent FSP number and fee-schedule disclosure',
                'Clearly labelled educational sponsorships only',
                'No undisclosed payment for order flow or biased rankings',
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#9A6F14] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <a
            href="#broker-inquiry"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('broker-inquiry')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium rounded-lg bg-[#0B192C] text-white hover:bg-[#10243E] whitespace-nowrap"
          >
            Submit partnership inquiry
          </a>
        </article>
      </section>

      <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 text-xs sm:text-sm text-amber-950 leading-relaxed">
        <strong className="font-semibold">Commercial independence &amp; sponsorship disclosure:</strong>{' '}
        {platformConfig.sponsoredDisclosureText}
      </section>

      <section id="broker-inquiry" className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-2.5">
          <h2 className="text-lg font-bold text-[#0B192C]">Brokerage &amp; sponsor inquiry</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Represent an FSCA-authorised brokerage, licensed data vendor, or educational sponsor? Submit your organisation
            details below for review by the Built By Tumi Digital team.
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            Current status: <strong className="text-[#0B192C]">{platformConfig.brokerPartnerStatus}</strong>
          </p>
        </div>
        <div className="lg:col-span-7">
          {!user ? (
            <div className="bg-[#F7F9FC] rounded-lg p-6 space-y-3">
              <p className="text-sm text-slate-700">Sign in to submit an authenticated partnership inquiry.</p>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
              >
                Sign in to continue
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleBrokerInquiry(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="bp-org" className="block text-xs font-medium text-slate-700 mb-1">
                    Organisation name
                  </label>
                  <input
                    id="bp-org"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={organisation}
                    onChange={(e) => setOrganisation(e.target.value)}
                    placeholder="e.g. Example Securities (Pty) Ltd"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="bp-fsp" className="block text-xs font-medium text-slate-700 mb-1">
                    FSCA FSP number (if applicable)
                  </label>
                  <input
                    id="bp-fsp"
                    type="text"
                    maxLength={40}
                    value={fspNumber}
                    onChange={(e) => setFspNumber(e.target.value)}
                    placeholder="e.g. FSP 12345"
                    className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="bp-contact" className="block text-xs font-medium text-slate-700 mb-1">
                  Contact person
                </label>
                <input
                  id="bp-contact"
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
                <label htmlFor="bp-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Partnership details
                </label>
                <textarea
                  id="bp-note"
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Briefly outline your brokerage API, data feed, or sponsorship proposal."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
              {submitted && (
                <p className="text-xs text-[#047857] bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  Thank you — your partnership inquiry has been saved and will appear in the Admin queue for review.
                </p>
              )}
              <button
                type="submit"
                disabled={busy || !emailVerified}
                className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                {busy ? 'Submitting...' : 'Send inquiry'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
