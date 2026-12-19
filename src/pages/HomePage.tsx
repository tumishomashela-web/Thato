import React, { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Search } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db } from '../lib/firebase';
import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import { OFFICIAL_SA_SOURCES } from '../data/jseCatalog';
import type { Portfolio, Watchlist } from '../types/domain';
import { formatCurrency, formatTimestamp, isSafeHttpsUrl } from '../utils/finance';
import { DataStatusText, DeltaText, SafeImage, SampleModeBar } from '../components/Brand';
import { PriceChart } from '../components/PriceChart';

const HERO_IMG = '/src/assets/images/hero_sandton_skyline_1797583381795.jpg';
const ACADEMY_IMG = '/src/assets/images/academy_study_desk_1797583383143.jpg';
const TRADING_IMG = '/src/assets/images/trading_architecture_1797583383410.jpg';

export function HomePage() {
  const {
    navigate,
    catalog,
    snapshot,
    sampleMode,
    news,
    user,
    authReady,
    openAuthModal,
  } = useApp();

  const [featuredTicker, setFeaturedTicker] = useState('STX40');
  const [quickSearch, setQuickSearch] = useState('');
  const [userPortfolios, setUserPortfolios] = useState<Portfolio[]>([]);
  const [userWatchlists, setUserWatchlists] = useState<Watchlist[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function loadUserPreview() {
      if (!authReady || !user) {
        setUserPortfolios([]);
        setUserWatchlists([]);
        return;
      }
      try {
        const [pSnap, wSnap] = await Promise.all([
          getDocs(query(collection(db, 'portfolios'), where('ownerId', '==', user.uid), limit(5))),
          getDocs(query(collection(db, 'watchlists'), where('ownerId', '==', user.uid), limit(3))),
        ]);
        if (cancelled) return;
        setUserPortfolios(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Portfolio, 'id'>) })));
        setUserWatchlists(wSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Watchlist, 'id'>) })));
      } catch {
        // Keep preview quiet if user email is pending verification or offline
      }
    }
    void loadUserPreview();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const popularCompanies = catalog.filter((c) => c.popular).slice(0, 8);
  const searchMatches = quickSearch.trim()
    ? catalog
        .filter((c) => {
          const q = quickSearch.trim().toLowerCase();
          return (
            c.ticker.toLowerCase().includes(q) ||
            c.name.toLowerCase().includes(q) ||
            c.sector.toLowerCase().includes(q)
          );
        })
        .slice(0, 5)
    : [];

  const session = snapshot?.session;
  const indices = snapshot?.indices ?? [];
  const quotes = snapshot?.quotes ?? {};
  const beginnerLessons = ACADEMY_CURRICULUM.slice(0, 4);
  const primaryWatchlist = userWatchlists[0] ?? null;

  return (
    <div className="w-full">
      {/* 1. Hero Section (Dark Navy Institutional, Balanced 2-Column items-stretch) */}
      <section className="bg-[#0B192C] text-white border-b border-[#1B3556]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs sm:text-sm text-[#D4A63B] font-medium tracking-wide">
                South Africa (JSE) · Built By Tumi Digital
              </p>
              <h1
                className="mt-3 font-display font-bold text-white tracking-tight leading-[1.08]"
                style={{ fontSize: 'clamp(2.15rem, 4vw, 3.4rem)', textWrap: 'balance' }}
              >
                Understand the Market. Track Your Growth.
              </h1>
              <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-xl tracking-[0.005em]">
                A free-first South African stock market platform to learn investing fundamentals, research JSE-listed companies and ETFs, record your private portfolio with audit integrity, and practice through simulated demo trading.
              </p>

              {/* Quick directory search */}
              <div className="mt-6 relative max-w-md">
                <label htmlFor="home-quick-search" className="sr-only">
                  Search JSE companies and ETFs
                </label>
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="home-quick-search"
                  type="text"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Search JSE ticker or company (e.g. FSR, NPN, STX40)"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm bg-[#10243E] text-white placeholder:text-slate-400 border border-[#1B3556] rounded-lg focus:border-[#10B981]"
                />
                {searchMatches.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white text-[#0B192C] border border-slate-200 rounded-lg shadow-xl z-20 divide-y divide-slate-100">
                    {searchMatches.map((c) => (
                      <button
                        key={c.ticker}
                        type="button"
                        onClick={() => {
                          setQuickSearch('');
                          navigate('company', c.ticker);
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-xs text-[#0B192C]">{c.ticker}</span>
                          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                          <span className="text-sm text-slate-800 truncate">{c.name}</span>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">{c.instrumentType}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('markets')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#047857] hover:bg-[#059669] rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>Explore JSE Markets</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('academy')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-slate-200 hover:text-white underline underline-offset-4 decoration-[#D4A63B]/70 whitespace-nowrap"
                >
                  Start Stock Academy
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-slate-300 hover:text-white whitespace-nowrap"
                  >
                    Create free account
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#1B3556] min-h-[260px] lg:min-h-[380px]">
              <SafeImage
                src={HERO_IMG}
                alt="Twilight view of the Sandton financial district skyline in Johannesburg"
                fallbackTitle="Johannesburg Financial District"
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06101D]/90 via-[#06101D]/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <span className="font-semibold text-white">
                    JSE Status: {session?.label ?? 'Checking schedule...'}
                  </span>
                  <span className="font-mono tabular-nums text-[#D4A63B]">
                    {session ? `${session.sastTimeLabel} · ${session.sastDateLabel}` : 'Africa/Johannesburg'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  {session?.detail || 'Standard continuous equity trading runs 09:00–16:50 SAST, Monday to Friday.'}
                </p>
              </div>
            </div>
          </div>

          {/* Full-width 4-column JSE Market Information Strip below the hero split */}
          <div className="mt-10 pt-8 border-t border-[#1B3556] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-400">Primary market</p>
              <p className="mt-1 text-sm font-semibold text-white">JSE · South Africa (ZAR)</p>
              <p className="mt-0.5 text-xs text-slate-400">{catalog.length} equities & ETFs indexed</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Price feed status</p>
              <p className="mt-1 text-sm font-semibold">
                <DataStatusText classification={snapshot?.classification ?? 'UNAVAILABLE'} tone="dark" />
              </p>
              <p className="mt-0.5 text-xs text-slate-400 truncate">
                {sampleMode ? 'Demo sample mode active' : snapshot?.providerName || 'No invented live prices'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Order execution</p>
              <p className="mt-1 text-sm font-semibold text-white">Partner-gated architecture</p>
              <p className="mt-0.5 text-xs text-slate-400">Awaiting authorised FSCA broker</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Future markets</p>
              <p className="mt-1 text-sm font-semibold text-white">International expansion</p>
              <p className="mt-0.5 text-xs text-slate-400">Multi-currency & ETF-ready</p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        <SampleModeBar />

        {/* 2. Market Overview, Indices & Popular Listed Companies */}
        <section className="space-y-6" aria-labelledby="home-markets-heading">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h2 id="home-markets-heading" className="text-2xl font-bold text-[#0B192C] tracking-tight">
                Market overview & popular JSE listings
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Every figure displays its exact source and status. Switch to Demo sample above to explore illustrative charts.
              </p>
            </div>
            <div className="flex items-center gap-4 text-sm font-medium shrink-0">
              <button type="button" onClick={() => navigate('markets')} className="text-[#047857] hover:underline whitespace-nowrap">
                Full dashboard
              </button>
              <button type="button" onClick={() => navigate('directory')} className="text-[#0B192C] hover:underline whitespace-nowrap">
                Browse all {catalog.length}
              </button>
            </div>
          </div>

          {/* Indices flat strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {indices.map((idx) => (
              <div key={idx.code} className="bg-white border border-slate-200 rounded-lg p-4">
                <p className="text-xs text-slate-500 font-mono">{idx.code}</p>
                <p className="mt-0.5 text-sm font-semibold text-[#0B192C] truncate">{idx.name}</p>
                <p className="mt-2 font-mono tabular-nums text-base font-semibold text-[#0B192C]">
                  {idx.value !== null ? idx.value.toLocaleString('en-ZA', { maximumFractionDigits: 2 }) : 'Unavailable'}
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <DeltaText pct={idx.changePct} />
                </div>
              </div>
            ))}
          </div>

          {/* Popular companies table + Featured chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-[#0B192C]">Popular JSE shares & ETFs</h3>
                <span className="text-xs text-slate-500">Click row for profile</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium bg-slate-50/70">
                      <th className="py-2.5 px-5">Instrument</th>
                      <th className="py-2.5 px-3 text-right">Price (ZAR)</th>
                      <th className="py-2.5 px-3 text-right">Change</th>
                      <th className="py-2.5 px-5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {popularCompanies.map((c) => {
                      const q = quotes[c.ticker];
                      return (
                        <tr
                          key={c.ticker}
                          onClick={() => navigate('company', c.ticker)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-5">
                            <p className="font-semibold text-[#0B192C]">
                              <span className="font-mono">{c.ticker}</span>
                              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                              <span className="font-normal text-slate-700">{c.name}</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {c.sector} · {c.instrumentType}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0B192C] whitespace-nowrap">
                            {formatCurrency(q?.price, c.currency)}
                          </td>
                          <td className="py-3 px-3 text-right text-xs whitespace-nowrap">
                            <DeltaText pct={q?.changePct} />
                          </td>
                          <td className="py-3 px-5 text-right text-xs whitespace-nowrap">
                            <DataStatusText classification={q?.classification ?? 'UNAVAILABLE'} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold text-[#0B192C]">Price history preview</h3>
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  {['STX40', 'FSR', 'NPN', 'SHP'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setFeaturedTicker(t)}
                      className={`px-2 py-1 text-xs font-mono font-medium rounded transition-colors ${
                        featuredTicker === t ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <PriceChart ticker={featuredTicker} height={270} />
            </div>
          </div>
        </section>

        {/* 3. Watchlist Preview & Portfolio Overview */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="Personal tracking overview">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#9A6F14]">Private tracking</p>
              <h2 className="mt-1 text-xl font-bold text-[#0B192C] tracking-tight">Watchlist preview</h2>
              {!user ? (
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Create multiple watchlists to monitor JSE shares and ETFs in one place, and set price or percentage movement alerts evaluated strictly against verified market feeds.
                </p>
              ) : primaryWatchlist && primaryWatchlist.tickers.length > 0 ? (
                <div className="mt-4 divide-y divide-slate-100 border-t border-b border-slate-100">
                  {primaryWatchlist.tickers.slice(0, 5).map((ticker) => {
                    const q = quotes[ticker];
                    return (
                      <button
                        key={ticker}
                        type="button"
                        onClick={() => navigate('company', ticker)}
                        className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 px-1 transition-colors"
                      >
                        <span className="font-mono text-sm font-semibold text-[#0B192C]">{ticker}</span>
                        <span className="flex items-center gap-4 text-xs">
                          <span className="font-mono tabular-nums text-slate-800">{formatCurrency(q?.price)}</span>
                          <DeltaText pct={q?.changePct} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  You have not added any tickers to a watchlist yet. Open Watchlists & Alerts to start tracking JSE companies.
                </p>
              )}
            </div>
            <div className="mt-5 flex items-center gap-4">
              {user ? (
                <button
                  type="button"
                  onClick={() => navigate('watchlists')}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
                >
                  Open Watchlists
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
                >
                  Create free watchlist
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#047857]">Audit-preserved ledger</p>
              <h2 className="mt-1 text-xl font-bold text-[#0B192C] tracking-tight">Portfolio overview</h2>
              {!user ? (
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Record manual buys, sells, brokerage fees, and dividend payments or import a CSV ledger. Stock Master SA keeps your actual holdings strictly separated from simulated demo trading.
                </p>
              ) : (
                <div className="mt-4 space-y-2 text-sm text-slate-700">
                  <p>
                    Active manual portfolios:{' '}
                    <span className="font-mono tabular-nums font-semibold text-[#0B192C]">
                      {userPortfolios.length}
                    </span>
                  </p>
                  {userPortfolios.slice(0, 3).map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-2 border-b border-slate-100 text-xs">
                      <span className="font-medium text-[#0B192C]">{p.name}</span>
                      <span className="text-slate-500">Actual / Manual · {p.currency}</span>
                    </div>
                  ))}
                  {userPortfolios.length === 0 && (
                    <p className="text-slate-600">Create your first manual portfolio to calculate weighted-average cost basis and returns.</p>
                  )}
                </div>
              )}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => (user ? navigate('portfolio') : openAuthModal('register'))}
                className="px-4 py-2 text-sm font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg whitespace-nowrap"
              >
                {user ? 'Open My Portfolio' : 'Start tracking free'}
              </button>
              <button
                type="button"
                onClick={() => navigate('demo')}
                className="text-sm font-medium text-[#0B192C] hover:underline whitespace-nowrap"
              >
                Try Demo Trading (Simulated)
              </button>
            </div>
          </div>
        </section>

        {/* 4. Beginner Learning Section (Stock Academy) */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden" aria-labelledby="home-academy-heading">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative min-h-[240px]">
              <SafeImage
                src={ACADEMY_IMG}
                alt="Minimalist study desk with a navy notebook and brass pen for learning investing"
                fallbackTitle="Stock Academy"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#9A6F14]">Free Stock Academy · 12 core lessons</p>
                <h2 id="home-academy-heading" className="mt-1 text-2xl font-bold text-[#0B192C] tracking-tight">
                  Build sound investing foundations before risking a cent
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Structured beginner, intermediate, and advanced South African lessons covering JSE mechanics, dividends, ETFs, financial statements, trading fees, and avoiding investment scams—complete with quizzes and educational certificates of completion.
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                  {beginnerLessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => navigate('academy')}
                      className="text-left group py-2 border-b border-slate-100"
                    >
                      <p className="text-sm font-semibold text-[#0B192C] group-hover:text-[#047857] transition-colors">
                        {String(lesson.order).padStart(2, '0')}. {lesson.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {lesson.level} · {lesson.readMinutes} min read · 3-question quiz
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('academy')}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
                >
                  Open Stock Academy
                </button>
                <button
                  type="button"
                  onClick={() => navigate('assistant')}
                  className="text-sm font-medium text-[#047857] hover:underline whitespace-nowrap"
                >
                  Ask the Education Assistant
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Market News & Authorised Trading Centre */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-[#0B192C] tracking-tight">Market news & official sources</h2>
                <button type="button" onClick={() => navigate('news')} className="text-xs font-medium text-[#047857] hover:underline whitespace-nowrap">
                  View all
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Headlines, publisher, date, and direct original source links only. Never fabricated.
              </p>

              {news && news.items.length > 0 ? (
                <div className="mt-4 divide-y divide-slate-100">
                  {news.items.slice(0, 5).map((item, idx) => (
                    <a
                      key={`${item.id}-${item.url}-${idx}`}
                      href={isSafeHttpsUrl(item.url) ? item.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block py-3 group"
                    >
                      <p className="text-sm font-medium text-[#0B192C] group-hover:text-[#047857] leading-snug">
                        {item.headline}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <span>{item.publisher}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimestamp(item.publishedAt)}</span>
                        {item.tickers.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[#0B192C]">{item.tickers.join(', ')}</span>
                          </>
                        )}
                      </p>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {news?.message || 'External news headlines are currently unavailable from this environment. Visit official South African sources directly:'}
                  </p>
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {OFFICIAL_SA_SOURCES.slice(0, 4).map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 flex items-center justify-between gap-2 text-sm text-[#0B192C] hover:text-[#047857]"
                      >
                        <span className="font-medium">{src.name}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#0B192C] text-white border border-[#1B3556] rounded-xl overflow-hidden flex flex-col">
            <div className="relative h-48">
              <SafeImage
                src={TRADING_IMG}
                alt="Minimalist institutional financial atrium"
                fallbackTitle="Trading Centre"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B192C] via-[#0B192C]/35 to-transparent" />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#D4A63B]">Trading Centre · Partner readiness</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight">
                  Real trading, only through authorised brokers
                </h2>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Stock Master SA never collects or holds customer investment funds and never simulates fake live order execution. The Trading Centre prepares the broker-selection, onboarding, order-preview, and fee-disclosure flow for future FSCA-authorised brokerage partners.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('trading')}
                  className="px-4 py-2 text-sm font-medium text-[#0B192C] bg-white hover:bg-slate-100 rounded-lg whitespace-nowrap"
                >
                  Inspect Trading Centre
                </button>
                <button
                  type="button"
                  onClick={() => navigate('plans')}
                  className="text-sm font-medium text-[#D4A63B] hover:underline whitespace-nowrap"
                >
                  View Plans & Broker Partnerships
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
