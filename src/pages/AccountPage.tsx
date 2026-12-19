import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Flag,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db } from '../lib/firebase';
import type { CurrencyCode, UserReport } from '../types/domain';
import { formatTimestamp } from '../utils/finance';
import { LIMITS } from '../utils/validation';

const COUNTRIES = [
  'South Africa',
  'Namibia',
  'Botswana',
  'Eswatini',
  'Lesotho',
  'Zimbabwe',
  'Kenya',
  'Nigeria',
  'United Kingdom',
  'United States',
  'Other',
];

const CURRENCIES: CurrencyCode[] = ['ZAR', 'USD', 'GBP', 'EUR'];

export function AccountPage() {
  const {
    authReady,
    user,
    profile,
    isAdmin,
    emailVerified,
    openAuthModal,
    openReportModal,
    logout,
    sendPasswordReset,
    updateUserProfile,
    navigate,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState('');
  const [country, setCountry] = useState('South Africa');
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>('ZAR');
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);
  const [leaderboardAlias, setLeaderboardAlias] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const [reports, setReports] = useState<UserReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setCountry(profile.country || 'South Africa');
      setPreferredCurrency(profile.preferredCurrency || 'ZAR');
      setLeaderboardOptIn(Boolean(profile.leaderboardOptIn));
      setLeaderboardAlias(profile.leaderboardAlias || '');
    } else if (user) {
      setDisplayName(user.displayName || '');
    }
  }, [profile, user]);

  const loadReports = useCallback(async () => {
    if (!user) {
      setReports([]);
      return;
    }
    setReportsLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'reports'), where('reporterId', '==', user.uid), limit(30)),
      );
      setReports(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserReport, 'id'>) })));
    } catch {
      setReports([]);
    } finally {
      setReportsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady) void loadReports();
  }, [authReady, loadReports]);

  if (!authReady) {
    return <div className="p-8 text-sm text-slate-500">Loading account...</div>;
  }

  if (!user) {
    return (
      <section className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="mx-auto w-11 h-11 rounded-lg bg-[#F7F9FC] flex items-center justify-center text-[#0B192C]">
          <UserCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#0B192C]">Account &amp; Profile</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Sign in or register to manage your preferences, private portfolios, watchlists, demo trading account, and Stock Academy progress.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-[#0B192C] border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            Create free account
          </button>
        </div>
      </section>
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!emailVerified || !profile) {
      setFormError('Verify your email address first so your profile can be saved.');
      return;
    }
    const cleanName = displayName.trim().slice(0, LIMITS.displayNameMax);
    const cleanAlias = leaderboardAlias.trim().slice(0, LIMITS.aliasMax);
    if (cleanName.length < 1) {
      setFormError('Display name is required.');
      return;
    }
    if (leaderboardOptIn && cleanAlias.length < 2) {
      setFormError('Choose a leaderboard alias of at least 2 characters when opting in.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await updateUserProfile({
        displayName: cleanName,
        country,
        preferredCurrency,
        leaderboardOptIn,
        leaderboardAlias: cleanAlias,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordReset() {
    if (!user?.email) return;
    setResetBusy(true);
    try {
      await sendPasswordReset(user.email);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send password reset email.', 'error');
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="space-y-8 max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            Account &amp; Profile
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[#0B192C]">{user.email}</span>
            <span aria-hidden="true">·</span>
            <span className={emailVerified ? 'text-[#047857] font-medium' : 'text-[#9A6F14] font-medium'}>
              {emailVerified ? 'Email verified' : 'Verification pending'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{profile?.plan ?? 'free'} plan</span>
            {isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#9A6F14] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Administrator
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="min-h-[42px] px-3.5 py-2 text-xs font-medium text-white bg-[#9A6F14] hover:bg-[#7E5A0F] rounded-lg whitespace-nowrap"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            disabled={resetBusy}
            onClick={() => void handlePasswordReset()}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap disabled:opacity-60"
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset password</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-medium text-[#B91C1C] bg-white border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
          <h2 className="text-base font-bold text-[#0B192C]">Profile preferences</h2>
          <p className="text-xs text-slate-600 mt-1">
            Your email address and private portfolio records are never shared publicly. Only your chosen leaderboard alias
            is shown if you opt in to the simulated demo leaderboard.
          </p>

          <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="acc-name" className="block text-xs font-medium text-slate-700 mb-1">
                Display name
              </label>
              <input
                id="acc-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="acc-country" className="block text-xs font-medium text-slate-700 mb-1">
                  Country
                </label>
                <select
                  id="acc-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="acc-currency" className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred display currency
                </label>
                <select
                  id="acc-currency"
                  value={preferredCurrency}
                  onChange={(e) => setPreferredCurrency(e.target.value as CurrencyCode)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-3">
              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leaderboardOptIn}
                  onChange={(e) => setLeaderboardOptIn(e.target.checked)}
                  className="mt-1 accent-[#047857]"
                />
                <span>
                  <strong className="font-medium text-[#0B192C]">Opt in to the SIMULATED demo leaderboard</strong>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    When enabled, you can publish your alias and simulated return percentage from Demo Trading.
                  </span>
                </span>
              </label>

              <div>
                <label htmlFor="acc-alias" className="block text-xs font-medium text-slate-700 mb-1">
                  Public leaderboard alias (no email or real surname required)
                </label>
                <input
                  id="acc-alias"
                  type="text"
                  maxLength={32}
                  value={leaderboardAlias}
                  onChange={(e) => setLeaderboardAlias(e.target.value)}
                  placeholder="e.g. SandtonLearner"
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {formError && <p className="text-xs text-[#B91C1C]">{formError}</p>}

            <button
              type="submit"
              disabled={saving || !emailVerified || !profile}
              className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </section>

        <aside className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-[#0B192C]">Your workspaces</h2>
            <div className="divide-y divide-slate-100">
              {[
                { label: 'My Portfolio', route: 'portfolio' as const, desc: 'Actual & manual holdings, CSV & audit log' },
                { label: 'Watchlists & Alerts', route: 'watchlists' as const, desc: 'Saved JSE securities & verified alerts' },
                { label: 'Demo Trading', route: 'demo' as const, desc: 'Virtual R100,000 practice account' },
                { label: 'Stock Academy', route: 'academy' as const, desc: 'Lessons, quizzes & certificate' },
                { label: 'Dividend Centre', route: 'dividends' as const, desc: 'Declared & user-recorded payouts' },
              ].map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-[#047857] transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0B192C]">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0B192C]">My submitted reports</h2>
              <button
                type="button"
                onClick={() => openReportModal('')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] hover:underline whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New report</span>
              </button>
            </div>
            {reportsLoading ? (
              <p className="text-xs text-slate-500">Loading reports...</p>
            ) : reports.length === 0 ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                You have not submitted any information or scam-alert reports yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {reports.map((rep) => (
                  <li key={rep.id} className="py-3 space-y-1">
                    <p className="font-medium text-[#0B192C] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {rep.category.replace('_', ' ')}
                        {rep.ticker ? ` · ${rep.ticker}` : ''}
                      </span>
                      <span className="font-mono text-slate-600">{rep.status}</span>
                    </p>
                    <p className="text-slate-600 leading-relaxed">{rep.message}</p>
                    {rep.adminNote && (
                      <p className="text-[#047857] pt-0.5">Reviewer note: {rep.adminNote}</p>
                    )}
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {formatTimestamp(rep.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
