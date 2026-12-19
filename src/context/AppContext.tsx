import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  extractFriendlyFirestoreMessage,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { DEFAULT_PLATFORM_CONFIG, JSE_CATALOG } from '../data/jseCatalog';
import type {
  AppRoute,
  CompanyRecord,
  CurrencyCode,
  MarketSnapshotResponse,
  NewsResponse,
  PlatformConfig,
  UserProfile,
} from '../types/domain';
import { LIMITS } from '../utils/validation';

export type AuthModalTab = 'login' | 'register' | 'reset';

interface ToastState {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

interface AppContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  emailVerified: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string, country: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateUserProfile: (patch: {
    displayName: string;
    country: string;
    preferredCurrency: CurrencyCode;
    leaderboardOptIn: boolean;
    leaderboardAlias: string;
  }) => Promise<void>;
  reloadProfile: () => Promise<void>;

  platformConfig: PlatformConfig;
  reloadPlatformConfig: () => Promise<void>;

  catalog: CompanyRecord[];
  reloadCatalog: () => Promise<void>;

  sampleMode: boolean;
  setSampleMode: (next: boolean) => void;
  snapshot: MarketSnapshotResponse | null;
  snapshotLoading: boolean;
  refreshSnapshot: (force?: boolean, modeOverride?: boolean) => Promise<void>;

  news: NewsResponse | null;
  newsLoading: boolean;
  refreshNews: (force?: boolean) => Promise<void>;

  route: AppRoute;
  activeTicker: string;
  navigate: (nextRoute: AppRoute, ticker?: string) => void;

  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;

  reportModalTicker: string | null;
  openReportModal: (ticker?: string) => void;
  closeReportModal: () => void;

  showToast: (message: string, kind?: ToastState['kind']) => void;
}

const VALID_ROUTES = new Set<AppRoute>([
  'home',
  'markets',
  'directory',
  'company',
  'research',
  'academy',
  'portfolio',
  'demo',
  'trading',
  'watchlists',
  'dividends',
  'news',
  'assistant',
  'plans',
  'account',
  'admin',
]);

function parseHash(): { route: AppRoute; ticker: string } {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { route: 'home', ticker: 'FSR' };
  const [seg0, seg1] = raw.split('/');
  const r = seg0 as AppRoute;
  if (!VALID_ROUTES.has(r)) return { route: 'home', ticker: 'FSR' };
  const ticker = seg1 ? decodeURIComponent(seg1).toUpperCase().slice(0, 16) : 'FSR';
  return { route: r, ticker };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const initialHash = useMemo(() => parseHash(), []);
  const [route, setRoute] = useState<AppRoute>(initialHash.route);
  const [activeTicker, setActiveTicker] = useState<string>(initialHash.ticker || 'FSR');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>({
    ...DEFAULT_PLATFORM_CONFIG,
  });
  const [customDirectory, setCustomDirectory] = useState<CompanyRecord[]>([]);

  const [sampleMode, setSampleModeState] = useState(false);
  const [snapshot, setSnapshot] = useState<MarketSnapshotResponse | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);

  const [news, setNews] = useState<NewsResponse | null>(null);
  const [newsLoading, setNewsLoading] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');
  const [reportModalTicker, setReportModalTicker] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, kind: ToastState['kind'] = 'info') => {
    const id = Date.now();
    setToast({ id, kind, message });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, ticker?: string) => {
    const nextTicker = ticker ? ticker.toUpperCase().slice(0, 16) : undefined;
    setRoute(nextRoute);
    if (nextTicker) setActiveTicker(nextTicker);
    const hash = nextRoute === 'company' && (nextTicker || activeTicker)
      ? `#/company/${encodeURIComponent(nextTicker || activeTicker)}`
      : `#/${nextRoute}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTicker]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHash();
      setRoute(parsed.route);
      if (parsed.route === 'company' || parsed.route === 'research') {
        setActiveTicker(parsed.ticker);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const reloadPlatformConfig = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'platformConfig', 'settings'));
      if (snap.exists()) {
        const data = snap.data() as PlatformConfig;
        setPlatformConfig({
          ...DEFAULT_PLATFORM_CONFIG,
          ...data,
        });
        if (!data.demoModeEnabled) {
          setSampleModeState(false);
        }
      }
    } catch {
      // Fall back quietly to defaults if config doc does not exist yet
    }
  }, []);

  const reloadCatalog = useCallback(async () => {
    try {
      const q = query(collection(db, 'directoryEntries'), where('active', '==', true), limit(100));
      const snap = await getDocs(q);
      const rows: CompanyRecord[] = snap.docs.map((d) => {
        const data = d.data() as CompanyRecord;
        return { ...data, isCustom: true, active: true };
      });
      setCustomDirectory(rows);
    } catch {
      setCustomDirectory([]);
    }
  }, []);

  const catalog = useMemo(() => {
    const map = new Map<string, CompanyRecord>();
    for (const c of JSE_CATALOG) map.set(c.ticker, { ...c, active: true });
    for (const c of customDirectory) map.set(c.ticker.toUpperCase(), { ...c, ticker: c.ticker.toUpperCase() });
    return Array.from(map.values()).sort((a, b) => a.ticker.localeCompare(b.ticker));
  }, [customDirectory]);

  const setSampleMode = useCallback(
    (next: boolean) => {
      if (next && !platformConfig.demoModeEnabled) {
        showToast('Demo Sample Mode is currently disabled by the platform administrator.', 'info');
        return;
      }
      setSampleModeState(next);
    },
    [platformConfig.demoModeEnabled, showToast],
  );

  const refreshSnapshot = useCallback(
    async (force = false, modeOverride?: boolean) => {
      const useSample = modeOverride !== undefined ? modeOverride : sampleMode;
      setSnapshotLoading(true);
      try {
        const qs = new URLSearchParams();
        if (useSample) qs.set('mode', 'sample');
        if (force) qs.set('refresh', '1');
        const res = await fetch(`/api/market/snapshot?${qs.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as MarketSnapshotResponse;
        setSnapshot(data);
      } catch (err) {
        console.error('Failed to load market snapshot:', err);
      } finally {
        setSnapshotLoading(false);
      }
    },
    [sampleMode],
  );

  const refreshNews = useCallback(async (force = false) => {
    setNewsLoading(true);
    try {
      const res = await fetch(`/api/news${force ? '?refresh=1' : ''}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as NewsResponse;
      setNews(data);
    } catch (err) {
      console.error('Failed to load news:', err);
    } finally {
      setNewsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadPlatformConfig();
    void reloadCatalog();
    void refreshNews(false);
  }, [reloadPlatformConfig, reloadCatalog, refreshNews]);

  useEffect(() => {
    void refreshSnapshot(false, sampleMode);
  }, [sampleMode, refreshSnapshot]);

  const ensureAndLoadProfile = useCallback(async (firebaseUser: User, pendingCountry?: string) => {
    const uid = firebaseUser.uid;
    const isBootAdmin =
      firebaseUser.emailVerified &&
      typeof firebaseUser.email === 'string' &&
      firebaseUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    let adminFlag = isBootAdmin;
    if (!adminFlag && firebaseUser.emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        adminFlag = adminSnap.exists();
      } catch {
        adminFlag = false;
      }
    }
    setIsAdmin(adminFlag);

    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
        return;
      }
      if (!firebaseUser.emailVerified || !firebaseUser.email) {
        setProfile(null);
        return;
      }
      const displayName = (firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'Investor')
        .trim()
        .slice(0, LIMITS.displayNameMax);
      const aliasBase = displayName.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 20) || 'Investor';
      const newProfile: UserProfile = {
        uid,
        email: firebaseUser.email,
        displayName,
        country: (pendingCountry || 'South Africa').slice(0, LIMITS.countryMax),
        preferredCurrency: 'ZAR',
        plan: 'free',
        leaderboardOptIn: false,
        leaderboardAlias: aliasBase.length >= 2 ? aliasBase : 'InvestorSA',
      };
      await setDoc(userRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setProfile(newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setEmailVerified(Boolean(nextUser?.emailVerified));
      if (nextUser) {
        try {
          await ensureAndLoadProfile(nextUser);
        } catch (err) {
          console.error('Profile sync error:', err);
          setProfile(null);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureAndLoadProfile]);

  const loginWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    setEmailVerified(Boolean(cred.user.emailVerified));
    await ensureAndLoadProfile(cred.user);
    setAuthModalOpen(false);
    showToast('Signed in to Stock Master SA.', 'success');
  }, [ensureAndLoadProfile, showToast]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setEmailVerified(Boolean(cred.user.emailVerified));
      if (cred.user.emailVerified) {
        await ensureAndLoadProfile(cred.user);
      }
      setAuthModalOpen(false);
      showToast(
        cred.user.emailVerified
          ? 'Signed in to Stock Master SA.'
          : 'Signed in. Please verify your email address before saving portfolio records.',
        cred.user.emailVerified ? 'success' : 'info',
      );
    },
    [ensureAndLoadProfile, showToast],
  );

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string, country: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim().slice(0, LIMITS.displayNameMax) || 'Investor';
      await updateProfile(cred.user, { displayName: cleanName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Ignore rate-limit or mailer errors here; user can resend from Account page
      }
      setEmailVerified(Boolean(cred.user.emailVerified));
      if (cred.user.emailVerified) {
        await ensureAndLoadProfile(cred.user, country);
      }
      setAuthModalOpen(false);
      showToast('Account created. Check your inbox for a verification link, or sign in with Google.', 'success');
    },
    [ensureAndLoadProfile, showToast],
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      await sendPasswordResetEmail(auth, email.trim());
      showToast('Password recovery email sent if an account exists for that address.', 'success');
    },
    [showToast],
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('Verification email sent. Check your inbox and spam folder.', 'success');
  }, [showToast]);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerified(verified);
    if (verified) {
      await ensureAndLoadProfile(auth.currentUser);
      showToast('Email verified. Your account is ready to save records.', 'success');
    } else {
      showToast('Your email is still pending verification.', 'info');
    }
    return verified;
  }, [ensureAndLoadProfile, showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
    setEmailVerified(false);
    showToast('You have been signed out.', 'info');
    if (route === 'admin') navigate('home');
  }, [navigate, route, showToast]);

  const reloadProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await ensureAndLoadProfile(auth.currentUser);
  }, [ensureAndLoadProfile]);

  const updateUserProfile = useCallback(
    async (patch: {
      displayName: string;
      country: string;
      preferredCurrency: CurrencyCode;
      leaderboardOptIn: boolean;
      leaderboardAlias: string;
    }) => {
      if (!auth.currentUser) throw new Error('Sign in required.');
      const uid = auth.currentUser.uid;
      const cleanDisplay = patch.displayName.trim().slice(0, LIMITS.displayNameMax);
      const cleanCountry = patch.country.trim().slice(0, LIMITS.countryMax);
      const cleanAlias = patch.leaderboardAlias.trim().slice(0, LIMITS.aliasMax);
      if (cleanDisplay.length < 1) throw new Error('Display name is required.');
      if (cleanCountry.length < 2) throw new Error('Country is required.');
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: cleanDisplay,
          country: cleanCountry,
          preferredCurrency: patch.preferredCurrency,
          leaderboardOptIn: Boolean(patch.leaderboardOptIn),
          leaderboardAlias: cleanAlias,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: cleanDisplay,
                country: cleanCountry,
                preferredCurrency: patch.preferredCurrency,
                leaderboardOptIn: Boolean(patch.leaderboardOptIn),
                leaderboardAlias: cleanAlias,
              }
            : prev,
        );
        showToast('Account settings saved.', 'success');
      } catch (error) {
        showToast(extractFriendlyFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [showToast],
  );

  const openAuthModal = useCallback((tab: AuthModalTab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const openReportModal = useCallback(
    (ticker = '') => {
      if (!user) {
        openAuthModal('login');
        showToast('Please sign in to submit an information report.', 'info');
        return;
      }
      setReportModalTicker(ticker.toUpperCase());
    },
    [openAuthModal, showToast, user],
  );

  const closeReportModal = useCallback(() => setReportModalTicker(null), []);

  const value: AppContextValue = {
    authReady,
    user,
    profile,
    isAdmin,
    emailVerified,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
    updateUserProfile,
    reloadProfile,
    platformConfig,
    reloadPlatformConfig,
    catalog,
    reloadCatalog,
    sampleMode,
    setSampleMode,
    snapshot,
    snapshotLoading,
    refreshSnapshot,
    news,
    newsLoading,
    refreshNews,
    route,
    activeTicker,
    navigate,
    authModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    reportModalTicker,
    openReportModal,
    closeReportModal,
    showToast,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 px-4 py-3 rounded-lg border text-sm font-medium shadow-lg no-print ${
            toast.kind === 'error'
              ? 'bg-[#7F1D1D] text-white border-[#991B1B]'
              : toast.kind === 'success'
                ? 'bg-[#064E3B] text-white border-[#047857]'
                : 'bg-[#0B192C] text-white border-[#1B3556]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-white/80 hover:text-white text-xs shrink-0 whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
