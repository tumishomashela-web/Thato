import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookmarkPlus, ExternalLink, Flag } from 'lucide-react';
import {
  addDoc,
  collection,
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
import type { CompanyFundamentals, DeclaredDividend, Watchlist } from '../types/domain';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatTimestamp,
  isSafeHttpsUrl,
} from '../utils/finance';
import { DataStatusText, DeltaText, SampleModeBar } from '../components/Brand';
import { PriceChart } from '../components/PriceChart';

export function CompanyProfilePage() {
  const {
    activeTicker,
    catalog,
    snapshot,
    sampleMode,
    news,
    navigate,
    user,
    emailVerified,
    openAuthModal,
    openReportModal,
    showToast,
  } = useApp();

  const company = catalog.find((c) => c.ticker === activeTicker);
  const quote = snapshot?.quotes?.[activeTicker];

  const [tab, setTab] = useState<'overview' | 'financials' | 'dividends'>('overview');
  const [fundamentals, setFundamentals] = useState<CompanyFundamentals | null>(null);
  const [dividends, setDividends] = useState<DeclaredDividend[]>([]);
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [wlMenuOpen, setWlMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadDetails() {
      const qs = sampleMode ? '?mode=sample' : '';
      try {
        const [fRes, dRes] = await Promise.all([
          fetch(`/api/market/fundamentals/${encodeURIComponent(activeTicker)}${qs}`),
          fetch(`/api/market/dividends?ticker=${encodeURIComponent(activeTicker)}${sampleMode ? '&mode=sample' : ''}`),
        ]);
        if (!cancelled && fRes.ok) setFundamentals((await fRes.json()) as CompanyFundamentals);
        if (!cancelled && dRes.ok) {
          const dj = (await dRes.json()) as { items: DeclaredDividend[] };
          setDividends(dj.items ?? []);
        }
      } catch {
        // Leave null/empty cleanly
      }
    }
    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [activeTicker, sampleMode]);

  useEffect(() => {
    let cancelled = false;
    async function loadWl() {
      if (!user) {
        setWatchlists([]);
        return;
      }
      try {
        const snap = await getDocs(query(collection(db, 'watchlists'), where('ownerId', '==', user.uid), limit(20)));
        if (!cancelled) {
          setWatchlists(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Watchlist, 'id'>) })));
        }
      } catch {
        // ignore
      }
    }
    void loadWl();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function addToWatchlist(wlId: string | 'NEW') {
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!emailVerified) {
      showToast('Please verify your email address before saving to a watchlist.', 'info');
      return;
    }
    setWlMenuOpen(false);
    try {
      if (wlId === 'NEW') {
        const ref = await addDoc(collection(db, 'watchlists'), {
          ownerId: user.uid,
          name: 'My JSE Watchlist',
          tickers: [activeTicker],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setWatchlists((prev) => [
          ...prev,
          { id: ref.id, ownerId: user.uid, name: 'My JSE Watchlist', tickers: [activeTicker] },
        ]);
        showToast(`Created "My JSE Watchlist" with ${activeTicker}.`, 'success');
        return;
      }
      const target = watchlists.find((w) => w.id === wlId);
      if (!target) return;
      if (target.tickers.includes(activeTicker)) {
        showToast(`${activeTicker} is already in "${target.name}".`, 'info');
        return;
      }
      if (target.tickers.length >= 40) {
        showToast('A watchlist can contain up to 40 securities.', 'error');
        return;
      }
      const next = [...target.tickers, activeTicker];
      await updateDoc(doc(db, 'watchlists', wlId), {
        tickers: next,
        updatedAt: serverTimestamp(),
      });
      setWatchlists((prev) => prev.map((w) => (w.id === wlId ? { ...w, tickers: next } : w)));
      showToast(`Added ${activeTicker} to "${target.name}".`, 'success');
    } catch (err) {
      showToast(extractFriendlyFirestoreMessage(err), 'error');
      handleFirestoreError(err, OperationType.WRITE, 'watchlists');
    }
  }

  if (!company) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-base font-bold text-[#0B192C]">Instrument not found in directory</p>
        <p className="mt-1 text-sm text-slate-600">Ticker “{activeTicker}” is not currently listed in our reference catalog.</p>
        <button
          type="button"
          onClick={() => navigate('directory')}
          className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#0B192C] rounded-lg"
        >
          Back to Directory
        </button>
      </div>
    );
  }

  const relatedNews = (news?.items ?? []).filter((n) => n.tickers.includes(company.ticker));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('directory')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B192C]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Directory</span>
        </button>
        <button
          type="button"
          onClick={() => openReportModal(company.ticker)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0B192C]"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Report discrepancy</span>
        </button>
      </div>

      <SampleModeBar />

      {/* Header Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs text-slate-500">
              {company.exchange}: <span className="font-mono font-semibold text-[#0B192C]">{company.ticker}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              {company.instrumentType}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {company.sector}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {company.industry}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">{company.name}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{company.description}</p>
          </div>

          <div className="lg:text-right shrink-0 space-y-1">
            <p className="font-mono tabular-nums text-3xl font-bold text-[#0B192C]">
              {formatCurrency(quote?.price, company.currency)}
            </p>
            <div className="flex lg:justify-end items-center gap-2 text-sm">
              <DeltaText pct={quote?.changePct} />
              <span className="text-slate-300" aria-hidden="true">·</span>
              <DataStatusText classification={quote?.classification ?? 'UNAVAILABLE'} />
            </div>
            <p className="text-xs text-slate-500">
              Source: {quote?.source ?? 'No verified provider connected'}
            </p>
            {quote?.lastUpdated && (
              <p className="text-[11px] font-mono text-slate-400">Updated: {formatTimestamp(quote.lastUpdated)}</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openAuthModal('login');
                  return;
                }
                setWlMenuOpen((o) => !o);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
            >
              <BookmarkPlus className="w-4 h-4" />
              <span>Add to watchlist</span>
            </button>
            {wlMenuOpen && (
              <div className="absolute left-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-lg shadow-lg z-20 py-1">
                {watchlists.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => void addToWatchlist(w.id)}
                    className="w-full px-3.5 py-2 text-left text-xs text-[#0B192C] hover:bg-slate-50 flex items-center justify-between"
                  >
                    <span className="truncate">{w.name}</span>
                    {w.tickers.includes(company.ticker) && <span className="text-[#047857]">Saved</span>}
                  </button>
                ))}
                {watchlists.length === 0 && (
                  <button
                    type="button"
                    onClick={() => void addToWatchlist('NEW')}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#047857] hover:bg-slate-50"
                  >
                    Create “My JSE Watchlist”
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('research', company.ticker)}
            className="min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            Research Centre
          </button>
          <button
            type="button"
            onClick={() => navigate('demo', company.ticker)}
            className="min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#047857] border border-[#047857]/40 rounded-lg hover:bg-emerald-50 whitespace-nowrap"
          >
            Practice in Demo (Simulated)
          </button>
          <button
            type="button"
            onClick={() => navigate('portfolio')}
            className="min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#0B192C] border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            Log in Portfolio
          </button>
          {isSafeHttpsUrl(company.website) && (
            <a
              href={company.website}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-[#0B192C] whitespace-nowrap"
            >
              <span>Official website</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </section>

      {/* Price Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <PriceChart ticker={company.ticker} height={310} />
      </section>

      {/* Key Statistics Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-bold text-[#0B192C] mb-4">Key market & reference figures</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 text-sm">
          <StatCell label="Previous close" value={formatCurrency(quote?.previousClose, company.currency)} />
          <StatCell label="Day range" value={quote?.dayLow !== null && quote?.dayLow !== undefined && quote?.dayHigh !== null && quote?.dayHigh !== undefined ? `${formatCurrency(quote.dayLow)} – ${formatCurrency(quote.dayHigh)}` : 'Unavailable'} />
          <StatCell label="Volume" value={quote?.volume !== null && quote?.volume !== undefined ? formatNumber(quote.volume, 0) : 'Unavailable'} />
          <StatCell label="Market cap" value={quote?.marketCapZar !== null && quote?.marketCapZar !== undefined ? formatCompactCurrency(quote.marketCapZar, 'ZAR') : 'Unavailable'} />
          <StatCell label="Exchange / Board" value={`${company.exchange} · ${company.primaryBoard || 'Main'}`} />
          <StatCell label="Instrument type" value={company.instrumentType} />
          <StatCell label="Exposure region" value={company.exposureRegion} />
          <StatCell label="Reporting currency" value={company.currency} />
        </div>
      </section>

      {/* Tabbed Sections */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 pt-4 border-b border-slate-200 flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Announcements & News' },
              { id: 'financials', label: 'Financial Statements' },
              { id: 'dividends', label: 'Dividends' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-[#047857] text-[#0B192C]'
                  : 'border-transparent text-slate-500 hover:text-[#0B192C]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {tab === 'overview' && (
            <div className="space-y-5">
              <div>
                <h4 className="text-sm font-bold text-[#0B192C]">Official company announcements (SENS)</h4>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Verify price-sensitive announcements, trading statements, and annual reports directly from primary sources.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <a
                    href="https://www.jse.co.za/services/market-data/sens"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <span>Open JSE SENS</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {isSafeHttpsUrl(company.investorRelationsUrl) && (
                    <a
                      href={company.investorRelationsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      <span>{company.ticker} Investor Relations</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="text-sm font-bold text-[#0B192C]">Related verified headlines</h4>
                {relatedNews.length > 0 ? (
                  <div className="mt-2 divide-y divide-slate-100">
                    {relatedNews.map((n, idx) => (
                      <a
                        key={`${n.id}-${n.url}-${idx}`}
                        href={isSafeHttpsUrl(n.url) ? n.url : '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block py-2.5 hover:text-[#047857]"
                      >
                        <p className="text-sm font-medium text-[#0B192C]">{n.headline}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {n.publisher} · {formatTimestamp(n.publishedAt)}
                        </p>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    No matching headlines in the current authorised RSS feed window for {company.ticker}.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'financials' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">{fundamentals?.notice || 'Loading...'}</p>
              {fundamentals && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                  {(
                    [
                      ['Revenue', fundamentals.revenue],
                      ['Net profit', fundamentals.netProfit],
                      ['EPS', fundamentals.eps],
                      ['Total assets', fundamentals.totalAssets],
                      ['Shareholders’ equity', fundamentals.shareholdersEquity],
                      ['Operating cash flow', fundamentals.operatingCashFlow],
                    ] as const
                  ).map(([label, m]) => (
                    <div key={label} className="border-b border-slate-100 pb-3">
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className="mt-1 font-mono tabular-nums font-semibold text-[#0B192C]">
                        {m.value === null
                          ? 'Unavailable'
                          : m.unit === 'ZAR_M'
                            ? formatCompactCurrency(m.value * 1_000_000, m.currency)
                            : formatCurrency(m.value, m.currency)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {m.period} · {m.dataDate}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">Source: {m.source}</p>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate('research', company.ticker)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E]"
              >
                Open full Research Centre & comparison
              </button>
            </div>
          )}

          {tab === 'dividends' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Company-declared dividends are separated from your manually recorded dividend income. Future dividends are never guaranteed.
              </p>
              {dividends.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  No verified company-declared dividend records are currently loaded for {company.ticker}. Check JSE SENS or switch to Demo sample to inspect the layout.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Declared</th>
                        <th className="py-2 pr-4">Ex-dividend</th>
                        <th className="py-2 pr-4">Payment</th>
                        <th className="py-2 pr-4 text-right">Gross / share</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dividends.map((d) => (
                        <tr key={d.id}>
                          <td className="py-2.5 pr-4 font-medium text-[#0B192C]">{d.dividendType}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">{d.declarationDate}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">{d.exDividendDate}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">{d.paymentDate}</td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums font-semibold">
                            {formatCurrency(d.grossAmountPerShare, d.currency)}
                          </td>
                          <td className="py-2.5 text-right text-xs">
                            <DataStatusText classification={d.classification} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-mono tabular-nums font-semibold text-[#0B192C]">{value}</p>
    </div>
  );
}
