import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, extractFriendlyFirestoreMessage } from '../lib/firebase';
import type {
  AuditLog,
  CompanyRecord,
  CurrencyCode,
  HealthResponse,
  InstrumentType,
  MarketCode,
  NewsSourceRecord,
  PartnerInquiry,
  UserProfile,
  UserReport,
} from '../types/domain';
import { formatCurrency, formatTimestamp, isSafeHttpsUrl } from '../utils/finance';
import { isValidTickerInput, normalizeTicker } from '../utils/validation';

type AdminTab =
  | 'overview'
  | 'users'
  | 'directory'
  | 'data'
  | 'news'
  | 'academy'
  | 'subscriptions'
  | 'reports'
  | 'audit';

interface DirectoryDoc extends CompanyRecord {
  id: string;
}

interface CustomLessonAdmin {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  body: string;
  readMinutes: number;
  published: boolean;
  updatedAt?: unknown;
}

interface MarketStatusResponse {
  configured: boolean;
  providerKey: string;
  providerName: string;
  classification: string;
  label: string;
  supportedProviders: string[];
  serverTimeIso: string;
}

const ADMIN_TABS: Array<{ id: AdminTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'directory', label: 'Directory' },
  { id: 'data', label: 'Data sources' },
  { id: 'news', label: 'News sources' },
  { id: 'academy', label: 'Academy' },
  { id: 'subscriptions', label: 'Subscriptions' },
  { id: 'reports', label: 'Reports & inquiries' },
  { id: 'audit', label: 'Audit logs' },
];

export function AdminPage() {
  const {
    authReady,
    user,
    isAdmin,
    platformConfig,
    reloadPlatformConfig,
    reloadCatalog,
    navigate,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [busy, setBusy] = useState(false);

  const [counts, setCounts] = useState<Record<string, number>>({});
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [marketStatus, setMarketStatus] = useState<MarketStatusResponse | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [directory, setDirectory] = useState<DirectoryDoc[]>([]);
  const [newsSources, setNewsSources] = useState<NewsSourceRecord[]>([]);
  const [customLessons, setCustomLessons] = useState<CustomLessonAdmin[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Directory add form (metadata only — strictly no price fields)
  const [dirTicker, setDirTicker] = useState('');
  const [dirName, setDirName] = useState('');
  const [dirSector, setDirSector] = useState('Financials');
  const [dirIndustry, setDirIndustry] = useState('Diversified');
  const [dirType, setDirType] = useState<InstrumentType>('EQUITY');
  const [dirExchange, setDirExchange] = useState('JSE');
  const [dirMarket, setDirMarket] = useState<MarketCode>('ZA');
  const [dirRegion, setDirRegion] = useState<'South Africa' | 'International'>('South Africa');
  const [dirCurrency, setDirCurrency] = useState<CurrencyCode>('ZAR');
  const [dirWebsite, setDirWebsite] = useState('https://');
  const [dirDesc, setDirDesc] = useState('');

  // News source add form
  const [nsName, setNsName] = useState('');
  const [nsUrl, setNsUrl] = useState('https://');
  const [nsCat, setNsCat] = useState<'OFFICIAL_REGULATOR' | 'EXCHANGE' | 'NEWS_PUBLISHER'>('NEWS_PUBLISHER');
  const [nsFeedType, setNsFeedType] = useState<'RSS' | 'DIRECTORY_LINK'>('DIRECTORY_LINK');
  const [nsSponsored, setNsSponsored] = useState(false);
  const [nsDisclosure, setNsDisclosure] = useState('');

  // Academy lesson add form
  const [lesTitle, setLesTitle] = useState('');
  const [lesLevel, setLesLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [lesSummary, setLesSummary] = useState('');
  const [lesBody, setLesBody] = useState('');
  const [lesMinutes, setLesMinutes] = useState('5');

  // Platform config form
  const [cfgFree, setCfgFree] = useState(String(platformConfig.freePriceZar));
  const [cfgPrem, setCfgPrem] = useState(String(platformConfig.premiumPriceZar));
  const [cfgPremAnnual, setCfgPremAnnual] = useState(String(platformConfig.premiumAnnualZar));
  const [cfgFreeWl, setCfgFreeWl] = useState(String(platformConfig.freeWatchlistLimit));
  const [cfgPremWl, setCfgPremWl] = useState(String(platformConfig.premiumWatchlistLimit));
  const [cfgDisclosure, setCfgDisclosure] = useState(platformConfig.sponsoredDisclosureText);
  const [cfgBrokerStatus, setCfgBrokerStatus] = useState(platformConfig.brokerPartnerStatus);

  // Report review draft notes
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setCfgFree(String(platformConfig.freePriceZar));
    setCfgPrem(String(platformConfig.premiumPriceZar));
    setCfgPremAnnual(String(platformConfig.premiumAnnualZar));
    setCfgFreeWl(String(platformConfig.freeWatchlistLimit));
    setCfgPremWl(String(platformConfig.premiumWatchlistLimit));
    setCfgDisclosure(platformConfig.sponsoredDisclosureText);
    setCfgBrokerStatus(platformConfig.brokerPartnerStatus);
  }, [platformConfig]);

  const logAuditAction = useCallback(
    async (action: string, targetCollection: string, targetId: string, summary: string) => {
      if (!user) return;
      try {
        await addDoc(collection(db, 'auditLogs'), {
          actorId: user.uid,
          actorEmail: (user.email || '').slice(0, 160),
          action: action.slice(0, 80),
          targetCollection: targetCollection.slice(0, 60),
          targetId: targetId.slice(0, 128),
          summary: summary.slice(0, 300),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Failed to write audit log:', err);
      }
    },
    [user],
  );

  const loadOverview = useCallback(async () => {
    try {
      const [
        uCnt,
        lbCnt,
        repCnt,
        inqCnt,
        dirCnt,
        lesCnt,
        nsCnt,
        audCnt,
        healthRes,
        statusRes,
      ] = await Promise.all([
        getCountFromServer(collection(db, 'users')),
        getCountFromServer(query(collection(db, 'demoLeaderboard'), where('isSimulated', '==', true))),
        getCountFromServer(collection(db, 'reports')),
        getCountFromServer(collection(db, 'partnerInquiries')),
        getCountFromServer(collection(db, 'directoryEntries')),
        getCountFromServer(collection(db, 'academyCustomLessons')),
        getCountFromServer(collection(db, 'newsSources')),
        getCountFromServer(collection(db, 'auditLogs')),
        fetch('/api/health').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/market/status').then((r) => (r.ok ? r.json() : null)),
      ]);
      setCounts({
        users: uCnt.data().count,
        leaderboard: lbCnt.data().count,
        reports: repCnt.data().count,
        inquiries: inqCnt.data().count,
        directory: dirCnt.data().count,
        lessons: lesCnt.data().count,
        newsSources: nsCnt.data().count,
        auditLogs: audCnt.data().count,
      });
      setHealth(healthRes as HealthResponse | null);
      setMarketStatus(statusRes as MarketStatusResponse | null);
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    }
  }, [showToast]);

  const loadTabData = useCallback(
    async (active: AdminTab) => {
      if (!isAdmin) return;
      try {
        if (active === 'overview' || active === 'data') {
          await loadOverview();
        } else if (active === 'users') {
          const snap = await getDocs(query(collection(db, 'users'), limit(100)));
          setUsers(snap.docs.map((d) => d.data() as UserProfile));
        } else if (active === 'directory') {
          const snap = await getDocs(query(collection(db, 'directoryEntries'), limit(100)));
          setDirectory(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as CompanyRecord) }))
              .sort((a, b) => a.ticker.localeCompare(b.ticker)),
          );
        } else if (active === 'news') {
          const snap = await getDocs(query(collection(db, 'newsSources'), limit(100)));
          setNewsSources(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsSourceRecord, 'id'>) })));
        } else if (active === 'academy') {
          const snap = await getDocs(query(collection(db, 'academyCustomLessons'), limit(100)));
          setCustomLessons(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomLessonAdmin, 'id'>) })));
        } else if (active === 'reports') {
          const [rSnap, iSnap] = await Promise.all([
            getDocs(query(collection(db, 'reports'), limit(100))),
            getDocs(query(collection(db, 'partnerInquiries'), limit(100))),
          ]);
          const rList = rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserReport, 'id'>) }));
          const iList = iSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PartnerInquiry, 'id'>) }));
          setReports(rList);
          setInquiries(iList);
        } else if (active === 'audit') {
          const snap = await getDocs(query(collection(db, 'auditLogs'), limit(150)));
          const logs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
          logs.sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
          setAuditLogs(logs);
        }
      } catch (err) {
        showToast(extractFriendlyFirestoreMessage(err), 'error');
      }
    },
    [isAdmin, loadOverview, showToast],
  );

  useEffect(() => {
    if (authReady && isAdmin) void loadTabData(tab);
  }, [authReady, isAdmin, tab, loadTabData]);

  if (!authReady) {
    return <div className="p-8 text-sm text-slate-500">Checking permissions...</div>;
  }

  if (!user || !isAdmin) {
    return (
      <section className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="mx-auto w-11 h-11 rounded-lg bg-red-50 text-[#B91C1C] flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#0B192C]">Access restricted</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          The Admin Dashboard is restricted to verified Stock Master SA administrators.
        </p>
        <button
          type="button"
          onClick={() => navigate('home')}
          className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
        >
          Return to Home
        </button>
      </section>
    );
  }

  async function savePlatformConfig(overrides: Partial<typeof platformConfig>, auditSummary: string) {
    if (!user) return;
    setBusy(true);
    try {
      const merged = {
        freePriceZar: Math.max(0, Math.min(100000, Number(overrides.freePriceZar ?? platformConfig.freePriceZar) || 0)),
        premiumPriceZar: Math.max(0, Math.min(100000, Number(overrides.premiumPriceZar ?? platformConfig.premiumPriceZar) || 0)),
        premiumAnnualZar: Math.max(0, Math.min(1000000, Number(overrides.premiumAnnualZar ?? platformConfig.premiumAnnualZar) || 0)),
        freeWatchlistLimit: Math.max(1, Math.min(20, Math.round(Number(overrides.freeWatchlistLimit ?? platformConfig.freeWatchlistLimit) || 1))),
        premiumWatchlistLimit: Math.max(1, Math.min(100, Math.round(Number(overrides.premiumWatchlistLimit ?? platformConfig.premiumWatchlistLimit) || 1))),
        demoModeEnabled: Boolean(overrides.demoModeEnabled ?? platformConfig.demoModeEnabled),
        sponsoredDisclosureText: String(overrides.sponsoredDisclosureText ?? platformConfig.sponsoredDisclosureText).trim().slice(0, 400),
        brokerPartnerStatus: String(overrides.brokerPartnerStatus ?? platformConfig.brokerPartnerStatus).trim().slice(0, 160),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (merged.sponsoredDisclosureText.length < 10) {
        showToast('Sponsored disclosure text must be at least 10 characters.', 'error');
        return;
      }
      if (merged.brokerPartnerStatus.length < 2) {
        showToast('Broker partner status must be at least 2 characters.', 'error');
        return;
      }
      await setDoc(doc(db, 'platformConfig', 'settings'), merged);
      await logAuditAction('UPDATE_CONFIG', 'platformConfig', 'settings', auditSummary);
      await reloadPlatformConfig();
      showToast('Platform configuration saved.', 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleUserPlan(target: UserProfile) {
    const nextPlan = target.plan === 'premium' ? 'free' : 'premium';
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        plan: nextPlan,
        updatedAt: serverTimestamp(),
      });
      await logAuditAction('UPDATE_USER_PLAN', 'users', target.uid, `Changed plan for ${target.email} to ${nextPlan}.`);
      await loadTabData('users');
      showToast(`Updated ${target.displayName} to ${nextPlan}.`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddDirectory(e: React.FormEvent) {
    e.preventDefault();
    const cleanTicker = normalizeTicker(dirTicker);
    if (!isValidTickerInput(cleanTicker)) {
      showToast('Ticker must be 1–16 uppercase letters, digits, dots, or hyphens.', 'error');
      return;
    }
    if (!isSafeHttpsUrl(dirWebsite.trim())) {
      showToast('Official website must start with https://', 'error');
      return;
    }
    if (dirDesc.trim().length < 10) {
      showToast('Description must be at least 10 characters.', 'error');
      return;
    }
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'directoryEntries'), {
        ticker: cleanTicker,
        name: dirName.trim().slice(0, 120),
        sector: dirSector.trim().slice(0, 80),
        industry: dirIndustry.trim().slice(0, 80),
        instrumentType: dirType,
        exchange: dirExchange.trim().slice(0, 16),
        market: dirMarket,
        exposureRegion: dirRegion,
        currency: dirCurrency,
        website: dirWebsite.trim().slice(0, 300),
        description: dirDesc.trim().slice(0, 600),
        active: true,
        updatedAt: serverTimestamp(),
      });
      await logAuditAction('ADD_DIRECTORY_ENTRY', 'directoryEntries', ref.id, `Added reference listing ${cleanTicker} (${dirName.trim()}).`);
      setDirTicker('');
      setDirName('');
      setDirDesc('');
      setDirWebsite('https://');
      await Promise.all([loadTabData('directory'), reloadCatalog()]);
      showToast(`Added ${cleanTicker} to directory (metadata only).`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDirectory(entry: DirectoryDoc) {
    setBusy(true);
    try {
      const next = !entry.active;
      await updateDoc(doc(db, 'directoryEntries', entry.id), {
        active: next,
        updatedAt: serverTimestamp(),
      });
      await logAuditAction('TOGGLE_DIRECTORY_ENTRY', 'directoryEntries', entry.id, `Set ${entry.ticker} active=${next}.`);
      await Promise.all([loadTabData('directory'), reloadCatalog()]);
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDirectory(entry: DirectoryDoc) {
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'directoryEntries', entry.id));
      await logAuditAction('DELETE_DIRECTORY_ENTRY', 'directoryEntries', entry.id, `Deleted directory entry ${entry.ticker}.`);
      await Promise.all([loadTabData('directory'), reloadCatalog()]);
      showToast(`Removed ${entry.ticker}.`, 'info');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddNewsSource(e: React.FormEvent) {
    e.preventDefault();
    if (!isSafeHttpsUrl(nsUrl.trim())) {
      showToast('URL must start with https://', 'error');
      return;
    }
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'newsSources'), {
        name: nsName.trim().slice(0, 100),
        url: nsUrl.trim().slice(0, 300),
        category: nsCat,
        feedType: nsFeedType,
        isSponsored: nsSponsored,
        disclosureNote: nsDisclosure.trim().slice(0, 240),
        active: true,
        updatedAt: serverTimestamp(),
      });
      await logAuditAction('ADD_NEWS_SOURCE', 'newsSources', ref.id, `Added news source ${nsName.trim()}.`);
      setNsName('');
      setNsUrl('https://');
      setNsDisclosure('');
      setNsSponsored(false);
      await loadTabData('news');
      showToast('News source added.', 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    if (lesSummary.trim().length < 10 || lesBody.trim().length < 20) {
      showToast('Summary needs at least 10 characters and body at least 20 characters.', 'error');
      return;
    }
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'academyCustomLessons'), {
        title: lesTitle.trim().slice(0, 140),
        level: lesLevel,
        summary: lesSummary.trim().slice(0, 320),
        body: lesBody.trim().slice(0, 6000),
        readMinutes: Math.max(1, Math.min(120, Math.round(Number(lesMinutes) || 5))),
        published: true,
        updatedAt: serverTimestamp(),
      });
      await logAuditAction('ADD_ACADEMY_LESSON', 'academyCustomLessons', ref.id, `Published supplementary lesson "${lesTitle.trim()}".`);
      setLesTitle('');
      setLesSummary('');
      setLesBody('');
      await loadTabData('academy');
      showToast('Supplementary lesson published.', 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateReport(rep: UserReport, status: UserReport['status']) {
    setBusy(true);
    try {
      const note = (reportNotes[rep.id] ?? rep.adminNote ?? '').trim().slice(0, 400);
      await updateDoc(doc(db, 'reports', rep.id), {
        status,
        adminNote: note,
        updatedAt: serverTimestamp(),
      });
      await logAuditAction('UPDATE_REPORT', 'reports', rep.id, `Marked report ${rep.id} as ${status}.`);
      await loadTabData('reports');
      showToast(`Report marked ${status}.`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewInquiry(inq: PartnerInquiry) {
    if (inq.status !== 'RECEIVED') return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'partnerInquiries', inq.id), {
        status: 'REVIEWED',
      });
      await logAuditAction('REVIEW_INQUIRY', 'partnerInquiries', inq.id, `Marked ${inq.inquiryType} inquiry from ${inq.contactName} as REVIEWED.`);
      await loadTabData('reports');
      showToast('Inquiry marked reviewed.', 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Signed in as <span className="font-mono text-[#0B192C]">{user.email}</span> · All administrative changes are logged immutably. Admins cannot modify private user transactions or fabricate share prices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTabData(tab)}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#0B192C] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 pb-2" role="tablist" aria-label="Admin sections">
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'border-[#0B192C] text-[#0B192C]'
                : 'border-transparent text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Registered profiles', val: counts.users ?? '—' },
              { label: 'Demo leaderboard (SIM)', val: counts.leaderboard ?? '—' },
              { label: 'User reports', val: counts.reports ?? '—' },
              { label: 'Waitlist & partner inquiries', val: counts.inquiries ?? '—' },
              { label: 'Custom directory listings', val: counts.directory ?? '—' },
              { label: 'Custom academy lessons', val: counts.lessons ?? '—' },
              { label: 'Custom news sources', val: counts.newsSources ?? '—' },
              { label: 'Audit log entries', val: counts.auditLogs ?? '—' },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-600">{k.label}</p>
                <p className="mt-1.5 text-2xl font-bold font-mono text-[#0B192C] tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-[#0B192C]">Server &amp; integration readiness</h2>
            {health ? (
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs sm:text-sm">
                <div>
                  <dt className="text-slate-500">API server</dt>
                  <dd className="mt-0.5 font-medium text-[#047857]">{health.ok ? 'Responding' : 'Error'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">JSE session clock</dt>
                  <dd className="mt-0.5 font-mono text-[#0B192C]">{health.session.label} ({health.session.sastTimeLabel})</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Market data provider</dt>
                  <dd className="mt-0.5 font-medium text-[#0B192C]">
                    {health.marketProvider.providerName} ({health.marketProvider.classification})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">News RSS feeds</dt>
                  <dd className="mt-0.5 font-medium text-[#0B192C]">{health.newsRssEnabled ? 'Enabled (allowlisted)' : 'Disabled'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Education assistant key</dt>
                  <dd className="mt-0.5 font-medium text-[#0B192C]">
                    {health.assistantConfigured ? 'Configured on server' : 'Not configured'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Demo Sample Mode</dt>
                  <dd className="mt-0.5 font-medium text-[#0B192C]">{platformConfig.demoModeEnabled ? 'Enabled' : 'Disabled'}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-slate-500">Loading server health...</p>
            )}
          </section>
        </div>
      )}

      {tab === 'users' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#0B192C]">User accounts ({users.length})</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Admins may update plan tiers only. Private portfolios, transactions, and watchlists are strictly isolated from admin reads and edits by Firestore rules.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9FC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="px-4 py-3 font-medium text-[#0B192C]">{u.displayName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.country}</td>
                    <td className="px-4 py-3 text-xs font-semibold uppercase text-[#0B192C]">{u.plan}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleUserPlan(u)}
                        className="text-xs font-semibold text-[#047857] hover:underline disabled:opacity-50 whitespace-nowrap"
                      >
                        Switch to {u.plan === 'premium' ? 'Free' : 'Premium'}
                      </button>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-xs text-slate-500">No user profiles found yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'directory' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleAddDirectory(e)} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#0B192C]">Add supplementary company or ETF listing</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Reference metadata only. Share price fields are rejected by Firestore rules and cannot be manually entered.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input required maxLength={16} placeholder="Ticker (e.g. STXRES)" value={dirTicker} onChange={(e) => setDirTicker(e.target.value.toUpperCase())} className="min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <input required minLength={2} maxLength={120} placeholder="Company / ETF name" value={dirName} onChange={(e) => setDirName(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg sm:col-span-2" />
              <select value={dirType} onChange={(e) => setDirType(e.target.value as InstrumentType)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="EQUITY">EQUITY</option>
                <option value="ETF">ETF</option>
                <option value="ETN">ETN</option>
              </select>
              <input required minLength={2} maxLength={80} placeholder="Sector" value={dirSector} onChange={(e) => setDirSector(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input required minLength={2} maxLength={80} placeholder="Industry" value={dirIndustry} onChange={(e) => setDirIndustry(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input required minLength={2} maxLength={16} placeholder="Exchange (e.g. JSE)" value={dirExchange} onChange={(e) => setDirExchange(e.target.value.toUpperCase())} className="min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
              <select value={dirMarket} onChange={(e) => setDirMarket(e.target.value as MarketCode)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="ZA">ZA</option>
                <option value="INTL">INTL</option>
              </select>
              <select value={dirRegion} onChange={(e) => setDirRegion(e.target.value as 'South Africa' | 'International')} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="South Africa">South Africa</option>
                <option value="International">International</option>
              </select>
              <select value={dirCurrency} onChange={(e) => setDirCurrency(e.target.value as CurrencyCode)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="ZAR">ZAR</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
              </select>
              <input required type="url" maxLength={300} placeholder="https://official-website..." value={dirWebsite} onChange={(e) => setDirWebsite(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg sm:col-span-2" />
            </div>
            <textarea required minLength={10} maxLength={600} rows={2} placeholder="Short factual description (min 10 characters)" value={dirDesc} onChange={(e) => setDirDesc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg">
              Add listing
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 text-sm font-bold text-[#0B192C]">
              Custom directory entries ({directory.length})
            </div>
            <ul className="divide-y divide-slate-100 text-sm">
              {directory.map((entry) => (
                <li key={entry.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#0B192C]">
                      <span className="font-mono">{entry.ticker}</span> · {entry.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {entry.instrumentType} · {entry.exchange} · {entry.sector} · {entry.active ? 'Active' : 'Hidden'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button type="button" disabled={busy} onClick={() => void handleToggleDirectory(entry)} className="font-semibold text-[#047857] hover:underline">
                      {entry.active ? 'Hide' : 'Activate'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void handleDeleteDirectory(entry)} className="text-[#B91C1C] hover:underline inline-flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              ))}
              {directory.length === 0 && (
                <li className="p-5 text-xs text-slate-500">No custom listings added yet (the 24 core JSE stocks &amp; ETFs remain bundled).</li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === 'data' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#0B192C]">Replaceable market data provider architecture</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed max-w-2xl">
              API keys are configured strictly as server-side environment secrets (<code className="font-mono">MARKET_DATA_PROVIDER</code> and <code className="font-mono">MARKET_DATA_API_KEY</code>) — never stored in Firestore or exposed to the browser.
            </p>
          </div>
          {marketStatus && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F9FC] rounded-lg p-5 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Active provider</dt>
                <dd className="font-semibold text-[#0B192C] mt-0.5">{marketStatus.providerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Classification</dt>
                <dd className="font-mono text-[#0B192C] mt-0.5">{marketStatus.label}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Supported adapters</dt>
                <dd className="font-mono text-xs text-slate-700 mt-0.5">{marketStatus.supportedProviders.join(' · ')}</dd>
              </div>
            </dl>
          )}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#0B192C]">Demo Sample Mode toggle</p>
              <p className="text-xs text-slate-600">
                When enabled, users can explicitly opt into clearly labelled illustrative sample data for learning and practice.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void savePlatformConfig(
                  { demoModeEnabled: !platformConfig.demoModeEnabled },
                  `Set demoModeEnabled to ${!platformConfig.demoModeEnabled}.`,
                )
              }
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              {platformConfig.demoModeEnabled ? 'Disable Demo Sample Mode' : 'Enable Demo Sample Mode'}
            </button>
          </div>
        </section>
      )}

      {tab === 'news' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleAddNewsSource(e)} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0B192C]">Add news or official source link</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required minLength={2} maxLength={100} placeholder="Source name" value={nsName} onChange={(e) => setNsName(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <input required type="url" maxLength={300} placeholder="https://..." value={nsUrl} onChange={(e) => setNsUrl(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              <select value={nsCat} onChange={(e) => setNsCat(e.target.value as typeof nsCat)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="NEWS_PUBLISHER">News Publisher</option>
                <option value="EXCHANGE">Exchange</option>
                <option value="OFFICIAL_REGULATOR">Official Regulator</option>
              </select>
              <select value={nsFeedType} onChange={(e) => setNsFeedType(e.target.value as typeof nsFeedType)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="DIRECTORY_LINK">Directory link</option>
                <option value="RSS">RSS (server allowlist required)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={nsSponsored} onChange={(e) => setNsSponsored(e.target.checked)} className="accent-[#047857]" />
              <span>Mark as sponsored source</span>
            </label>
            <input maxLength={240} placeholder="Description or sponsorship disclosure note" value={nsDisclosure} onChange={(e) => setNsDisclosure(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg">
              Add source
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <ul className="divide-y divide-slate-100 text-sm">
              {newsSources.map((s) => (
                <li key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#0B192C]">
                      {s.name} {s.isSponsored ? '· Sponsored' : ''}
                    </p>
                    <p className="text-xs text-slate-500 font-mono truncate max-w-md">{s.url}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await updateDoc(doc(db, 'newsSources', s.id), { active: !s.active, updatedAt: serverTimestamp() });
                        await logAuditAction('TOGGLE_NEWS_SOURCE', 'newsSources', s.id, `Set ${s.name} active=${!s.active}.`);
                        await loadTabData('news');
                      }}
                      className="font-semibold text-[#047857] hover:underline"
                    >
                      {s.active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await deleteDoc(doc(db, 'newsSources', s.id));
                        await logAuditAction('DELETE_NEWS_SOURCE', 'newsSources', s.id, `Deleted news source ${s.name}.`);
                        await loadTabData('news');
                      }}
                      className="text-[#B91C1C] hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
              {newsSources.length === 0 && (
                <li className="p-5 text-xs text-slate-500">No custom news sources added yet.</li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === 'academy' && (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleAddLesson(e)} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0B192C]">Publish supplementary Stock Academy lesson</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input required minLength={3} maxLength={140} placeholder="Lesson title" value={lesTitle} onChange={(e) => setLesTitle(e.target.value)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg sm:col-span-2" />
              <select value={lesLevel} onChange={(e) => setLesLevel(e.target.value as typeof lesLevel)} className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <input type="number" min={1} max={120} value={lesMinutes} onChange={(e) => setLesMinutes(e.target.value)} placeholder="Minutes" className="min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <input required minLength={10} maxLength={320} placeholder="Short summary (min 10 chars)" value={lesSummary} onChange={(e) => setLesSummary(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <textarea required minLength={20} maxLength={6000} rows={5} placeholder="Lesson body (separate paragraphs with a blank line; never promise guaranteed profits)" value={lesBody} onChange={(e) => setLesBody(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="min-h-[42px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg">
              Publish lesson
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <ul className="divide-y divide-slate-100 text-sm">
              {customLessons.map((l) => (
                <li key={l.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#0B192C]">{l.title}</p>
                    <p className="text-xs text-slate-500">
                      {l.level} · {l.readMinutes} min · {l.published ? 'Published' : 'Draft'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await updateDoc(doc(db, 'academyCustomLessons', l.id), { published: !l.published, updatedAt: serverTimestamp() });
                        await logAuditAction('TOGGLE_LESSON', 'academyCustomLessons', l.id, `Set lesson "${l.title}" published=${!l.published}.`);
                        await loadTabData('academy');
                      }}
                      className="font-semibold text-[#047857] hover:underline"
                    >
                      {l.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await deleteDoc(doc(db, 'academyCustomLessons', l.id));
                        await logAuditAction('DELETE_LESSON', 'academyCustomLessons', l.id, `Deleted lesson "${l.title}".`);
                        await loadTabData('academy');
                      }}
                      className="text-[#B91C1C] hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
              {customLessons.length === 0 && (
                <li className="p-5 text-xs text-slate-500">No supplementary lessons added yet.</li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === 'subscriptions' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void savePlatformConfig(
              {
                freePriceZar: Number(cfgFree),
                premiumPriceZar: Number(cfgPrem),
                premiumAnnualZar: Number(cfgPremAnnual),
                freeWatchlistLimit: Number(cfgFreeWl),
                premiumWatchlistLimit: Number(cfgPremWl),
                sponsoredDisclosureText: cfgDisclosure,
                brokerPartnerStatus: cfgBrokerStatus,
              },
              `Updated pricing (Premium R${cfgPrem}/mo, R${cfgPremAnnual}/yr) and platform disclosures.`,
            );
          }}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-3xl"
        >
          <h2 className="text-base font-bold text-[#0B192C]">Configurable plans, limits &amp; disclosures</h2>
          <p className="text-xs text-slate-600">
            Current preview display: Free {formatCurrency(platformConfig.freePriceZar)} · Premium {formatCurrency(platformConfig.premiumPriceZar)}/mo or {formatCurrency(platformConfig.premiumAnnualZar)}/yr.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Free price (ZAR)</label>
              <input type="number" min={0} max={100000} value={cfgFree} onChange={(e) => setCfgFree(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Premium monthly (ZAR)</label>
              <input type="number" min={0} max={100000} value={cfgPrem} onChange={(e) => setCfgPrem(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Premium annual (ZAR)</label>
              <input type="number" min={0} max={1000000} value={cfgPremAnnual} onChange={(e) => setCfgPremAnnual(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Free watchlist limit (1–20)</label>
              <input type="number" min={1} max={20} step={1} value={cfgFreeWl} onChange={(e) => setCfgFreeWl(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Premium watchlist limit (1–100)</label>
              <input type="number" min={1} max={100} step={1} value={cfgPremWl} onChange={(e) => setCfgPremWl(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Broker partner status line</label>
            <input required minLength={2} maxLength={160} value={cfgBrokerStatus} onChange={(e) => setCfgBrokerStatus(e.target.value)} className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Sponsored content disclosure text</label>
            <textarea required minLength={10} maxLength={400} rows={3} value={cfgDisclosure} onChange={(e) => setCfgDisclosure(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <button type="submit" disabled={busy} className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg">
            Save configuration
          </button>
        </form>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 text-sm font-bold text-[#0B192C]">
              User reports ({reports.length})
            </div>
            <ul className="divide-y divide-slate-200">
              {reports.map((rep) => (
                <li key={rep.id} className="p-5 space-y-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0B192C]">
                      {rep.category} {rep.ticker ? `· ${rep.ticker}` : ''} · {rep.status}
                    </span>
                    <span className="font-mono text-slate-500">{formatTimestamp(rep.createdAt)}</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{rep.message}</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      maxLength={400}
                      placeholder="Admin review note..."
                      value={reportNotes[rep.id] ?? rep.adminNote ?? ''}
                      onChange={(e) => setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                      className="flex-1 min-h-[40px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button type="button" disabled={busy} onClick={() => void handleUpdateReport(rep, 'REVIEWED')} className="min-h-[40px] px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50">
                        Mark reviewed
                      </button>
                      <button type="button" disabled={busy} onClick={() => void handleUpdateReport(rep, 'RESOLVED')} className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-white bg-[#047857] rounded-lg hover:bg-[#065F46]">
                        Resolve
                      </button>
                    </div>
                  </div>
                </li>
              ))}
              {reports.length === 0 && (
                <li className="p-5 text-xs text-slate-500">No user reports submitted yet.</li>
              )}
            </ul>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 text-sm font-bold text-[#0B192C]">
              Trading waitlist &amp; broker inquiries ({inquiries.length})
            </div>
            <ul className="divide-y divide-slate-200">
              {inquiries.map((inq) => (
                <li key={inq.id} className="p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#9A6F14]">
                      {inq.inquiryType === 'BROKER_PARTNER' ? 'Broker Partner' : 'Trading Waitlist'} · {inq.status}
                    </p>
                    <p className="font-semibold text-[#0B192C]">
                      {inq.contactName}
                      {inq.organisation ? ` — ${inq.organisation}` : ''}
                      {inq.fspNumber ? ` (${inq.fspNumber})` : ''}
                    </p>
                    {inq.note && <p className="text-xs text-slate-600 leading-relaxed">{inq.note}</p>}
                    <p className="text-[11px] font-mono text-slate-400">{formatTimestamp(inq.createdAt)}</p>
                  </div>
                  {inq.status === 'RECEIVED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReviewInquiry(inq)}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap shrink-0"
                    >
                      Mark reviewed
                    </button>
                  )}
                </li>
              ))}
              {inquiries.length === 0 && (
                <li className="p-5 text-xs text-slate-500">No inquiries received yet.</li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === 'audit' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#0B192C]">Immutable admin audit log ({auditLogs.length})</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Append-only records. Updates and deletes are blocked at the database rules level.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F9FC] font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                      {formatTimestamp(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">{log.actorEmail}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#0B192C] whitespace-nowrap">{log.action}</td>
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {log.targetCollection}/{log.targetId.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-slate-500">No admin actions logged yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
