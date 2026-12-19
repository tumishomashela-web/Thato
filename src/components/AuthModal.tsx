import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AuthModalTab } from '../context/AppContext';
import { StockMasterLogo } from './Brand';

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

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in this Firebase project. Use Google Sign-In above, or enable Email/Password in Firebase Console under Authentication → Sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthModal() {
  const {
    authModalOpen,
    authModalTab,
    closeAuthModal,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
  } = useApp();

  const [tab, setTab] = useState<AuthModalTab>(authModalTab);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('South Africa');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setTab(authModalTab);
    setError('');
    setInfo('');
  }, [authModalTab, authModalOpen]);

  if (!authModalOpen) return null;

  async function handleGoogle() {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (tab === 'login') {
        await loginWithEmail(email, password);
      } else if (tab === 'register') {
        if (displayName.trim().length < 2) {
          setError('Please enter your name (at least 2 characters).');
          return;
        }
        await registerWithEmail(displayName, email, password, country);
      } else {
        await sendPasswordReset(email);
        setInfo('If an account exists for that email, a password recovery link has been sent.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06101D]/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 sm:p-8 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <StockMasterLogo size={24} />
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign-in dialog"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#0B192C] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 id="auth-modal-title" className="mt-5 text-xl font-bold text-[#0B192C] tracking-tight">
          {tab === 'login' ? 'Sign in to your account' : tab === 'register' ? 'Create your free account' : 'Recover your password'}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Private portfolios, watchlists, demo trading, and Stock Academy progress stay isolated per account.
        </p>

        <div className="mt-5 flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['login', 'register', 'reset'] as AuthModalTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setError('');
                setInfo('');
              }}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {t === 'login' ? 'Sign in' : t === 'register' ? 'Register' : 'Reset'}
            </button>
          ))}
        </div>

        {tab !== 'reset' && (
          <div className="mt-5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogle()}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#0B192C] text-white text-sm font-medium rounded-lg hover:bg-[#10243E] disabled:opacity-60 transition-colors"
            >
              Continue with Google
            </button>
            <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
              <span className="flex-1 h-px bg-slate-200" />
              <span>or use email</span>
              <span className="flex-1 h-px bg-slate-200" />
            </div>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 mt-4">
          {tab === 'register' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Lerato Mokoena"
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#047857]"
                />
              </div>
              <div>
                <label htmlFor="auth-country" className="block text-xs font-medium text-slate-700 mb-1">
                  Country
                </label>
                <select
                  id="auth-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#047857]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#047857]"
            />
          </div>

          {tab !== 'reset' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#047857]"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3 py-2 leading-relaxed">
              {error}
            </p>
          )}
          {info && (
            <p className="text-xs text-[#047857] bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 leading-relaxed">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] px-4 py-2.5 bg-[#047857] text-white text-sm font-medium rounded-lg hover:bg-[#065F46] disabled:opacity-60 transition-colors"
          >
            {busy
              ? 'Please wait...'
              : tab === 'login'
                ? 'Sign in with email'
                : tab === 'register'
                  ? 'Create free account'
                  : 'Send recovery email'}
          </button>
        </form>

        <p className="mt-5 text-[11px] text-slate-500 leading-relaxed">
          Stock Master SA never asks for your brokerage password or banking PIN, and does not accept or hold investment funds.
        </p>
      </div>
    </div>
  );
}
