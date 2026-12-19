import React, { useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Coins,
  CreditCard,
  FileSearch,
  Home,
  LineChart,
  Menu,
  MessageSquare,
  Newspaper,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppRoute } from '../types/domain';
import { EmailVerificationBanner, StockMasterLogo } from './Brand';

interface NavItem {
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { route: 'home', label: 'Home', icon: Home },
      { route: 'markets', label: 'Markets', icon: BarChart3 },
      { route: 'news', label: 'Market News', icon: Newspaper },
    ],
  },
  {
    title: 'Companies & Research',
    items: [
      { route: 'directory', label: 'JSE Directory', icon: Building2 },
      { route: 'research', label: 'Research Centre', icon: FileSearch },
      { route: 'dividends', label: 'Dividend Centre', icon: Coins },
    ],
  },
  {
    title: 'Wealth & Practice',
    items: [
      { route: 'portfolio', label: 'My Portfolio', icon: Briefcase },
      { route: 'watchlists', label: 'Watchlists & Alerts', icon: Bell },
      { route: 'demo', label: 'Demo Trading', icon: LineChart },
      { route: 'trading', label: 'Trading Centre', icon: ArrowLeftRight },
    ],
  },
  {
    title: 'Learn',
    items: [
      { route: 'academy', label: 'Stock Academy', icon: BookOpen },
      { route: 'assistant', label: 'Education Assistant', icon: MessageSquare },
    ],
  },
  {
    title: 'Account',
    items: [
      { route: 'plans', label: 'Plans & Partners', icon: CreditCard },
      { route: 'account', label: 'Account Settings', icon: UserCircle2 },
    ],
  },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  home: 'Home',
  markets: 'Stock Market Dashboard',
  directory: 'JSE Company Directory',
  company: 'Company Profile',
  research: 'Stock Research Centre',
  academy: 'Stock Academy',
  portfolio: 'My Portfolio',
  demo: 'Demo Trading Simulator',
  trading: 'Trading Centre',
  watchlists: 'Watchlists & Alerts',
  dividends: 'Dividend Centre',
  news: 'Market News',
  assistant: 'Stock Master Assistant',
  plans: 'Plans & Partnerships',
  account: 'Account & Profile',
  admin: 'Admin Dashboard',
};

function AppFooter() {
  const { navigate, isAdmin, openReportModal } = useApp();
  return (
    <footer className="bg-[#0B192C] text-slate-300 border-t border-[#1B3556] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#1B3556]">
          <div className="md:col-span-4 space-y-3">
            <StockMasterLogo tone="light" size={24} />
            <p className="text-sm text-slate-300 leading-relaxed max-w-xs">
              Understand the Market. Track Your Growth. Primary market: South Africa (JSE), architected for future international markets.
            </p>
            <p className="text-xs text-[#D4A63B] font-medium">Developed by Built By Tumi Digital</p>
          </div>

          <div className="md:col-span-2 space-y-2 text-sm">
            <h3 className="font-display text-white font-semibold text-xs mb-3">Markets</h3>
            <button type="button" onClick={() => navigate('markets')} className="block hover:text-white transition-colors">Market Dashboard</button>
            <button type="button" onClick={() => navigate('directory')} className="block hover:text-white transition-colors">JSE Directory</button>
            <button type="button" onClick={() => navigate('research')} className="block hover:text-white transition-colors">Research Centre</button>
            <button type="button" onClick={() => navigate('dividends')} className="block hover:text-white transition-colors">Dividend Centre</button>
            <button type="button" onClick={() => navigate('news')} className="block hover:text-white transition-colors">Market News</button>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <h3 className="font-display text-white font-semibold text-xs mb-3">Track & Practice</h3>
            <button type="button" onClick={() => navigate('portfolio')} className="block hover:text-white transition-colors">My Portfolio</button>
            <button type="button" onClick={() => navigate('watchlists')} className="block hover:text-white transition-colors">Watchlists & Alerts</button>
            <button type="button" onClick={() => navigate('demo')} className="block hover:text-white transition-colors">Demo Trading (Simulated)</button>
            <button type="button" onClick={() => navigate('trading')} className="block hover:text-white transition-colors">Trading Centre</button>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <h3 className="font-display text-white font-semibold text-xs mb-3">Platform</h3>
            <button type="button" onClick={() => navigate('academy')} className="block hover:text-white transition-colors">Stock Academy</button>
            <button type="button" onClick={() => navigate('assistant')} className="block hover:text-white transition-colors">Education Assistant</button>
            <button type="button" onClick={() => navigate('plans')} className="block hover:text-white transition-colors">Plans & Broker Partners</button>
            <button type="button" onClick={() => openReportModal('')} className="block hover:text-white transition-colors">Report an Issue or Scam</button>
            {isAdmin && (
              <button type="button" onClick={() => navigate('admin')} className="block text-[#D4A63B] hover:text-white transition-colors">
                Admin Dashboard
              </button>
            )}
          </div>
        </div>

        <div className="pt-6 space-y-2 text-xs text-slate-400 leading-relaxed">
          <p>
            <strong className="text-slate-200 font-medium">Risk & regulatory disclosure:</strong> Stock Master SA is an educational, research, and portfolio-tracking platform built by Built By Tumi Digital. It does not provide regulated financial advice, personalised buy or sell recommendations, or intermediary services, and does not accept or hold customer investment funds. Real share trading will only be enabled through an appropriately FSCA-authorised brokerage partner once integration and regulatory arrangements are completed. Investing in shares involves risk, including possible loss of capital; past performance does not guarantee future results, and dividends are never guaranteed.
          </p>
          <p className="text-slate-500">
            © {new Date().getFullYear()} Built By Tumi Digital · Stock Master SA · All market data is labelled by source and status; demo mode displays illustrative sample figures only.
          </p>
        </div>
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { route, activeTicker, navigate, user, profile, isAdmin, openAuthModal } = useApp();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const accountLabel = profile?.displayName?.split(' ')[0] || user?.displayName?.split(' ')[0] || 'Account';

  // ---------------------------------------------------------------------------
  // 1. Homepage (Strict 1-row, 3-zone Top Bar Contract)
  // ---------------------------------------------------------------------------
  if (route === 'home') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
        <header className="sticky top-0 z-30 h-16 bg-[#0B192C]/95 backdrop-blur-md border-b border-[#1B3556] no-print">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line brand wordmark */}
            <button
              type="button"
              onClick={() => navigate('home')}
              className="whitespace-nowrap shrink-0 text-left"
              aria-label="Stock Master SA Home"
            >
              <StockMasterLogo tone="light" size={24} />
            </button>

            {/* Zone 2: 5 concise single-line nav links */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-200">
              <button type="button" onClick={() => navigate('markets')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Markets
              </button>
              <button type="button" onClick={() => navigate('directory')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Directory
              </button>
              <button type="button" onClick={() => navigate('academy')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Academy
              </button>
              <button type="button" onClick={() => navigate('portfolio')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Portfolio
              </button>
              <button type="button" onClick={() => navigate('trading')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Trading
              </button>
            </nav>

            {/* Zone 3: 1 primary action (plus compact menu toggle strictly on mobile < lg) */}
            <div className="flex items-center gap-2 shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => navigate('account')}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-[#0B192C] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[140px] truncate"
                >
                  {accountLabel}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#047857] hover:bg-[#059669] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Sign in
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-white hover:bg-[#10243E] rounded-lg"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>
        <AppFooter />

        {/* Mobile slide-up / full navigation sheet for Homepage */}
        {mobileDrawerOpen && (
          <MobileNavDrawer
            currentRoute={route}
            isAdmin={isAdmin}
            onClose={() => setMobileDrawerOpen(false)}
            onSelect={(r) => {
              setMobileDrawerOpen(false);
              navigate(r);
            }}
          />
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Application Workspace Shell (Desktop Sidebar + Mobile Bottom Tab Bar)
  // ---------------------------------------------------------------------------
  const headerTitle = route === 'company' ? `Company Profile / ${activeTicker}` : ROUTE_TITLES[route];

  return (
    <div className="min-h-screen flex bg-[#F7F9FC]">
      {/* Desktop Dark Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B192C] text-slate-200 border-r border-[#1B3556] no-print z-20">
        <div className="h-16 px-5 flex items-center border-b border-[#1B3556]">
          <button type="button" onClick={() => navigate('home')} className="text-left">
            <StockMasterLogo tone="light" size={24} />
          </button>
        </div>
        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-2 text-xs font-medium text-slate-400">{group.title}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = route === item.route || (item.route === 'directory' && route === 'company');
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => navigate(item.route)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                        active
                          ? 'bg-[#10243E] text-white'
                          : 'text-slate-300 hover:bg-[#10243E]/60 hover:text-white'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4A63B]' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {isAdmin && (
            <div>
              <p className="px-3 mb-2 text-xs font-medium text-[#D4A63B]">Administration</p>
              <button
                type="button"
                onClick={() => navigate('admin')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left whitespace-nowrap ${
                  route === 'admin'
                    ? 'bg-[#10243E] text-white'
                    : 'text-slate-300 hover:bg-[#10243E]/60 hover:text-white'
                }`}
              >
                <ShieldCheck className={`w-4 h-4 shrink-0 ${route === 'admin' ? 'text-[#D4A63B]' : 'text-slate-400'}`} />
                <span>Admin Dashboard</span>
              </button>
            </div>
          )}
        </nav>
        <div className="px-5 py-3.5 border-t border-[#1B3556] text-[11px] text-slate-400">
          Built By Tumi Digital · JSE (ZA)
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Sticky Top Header (Mobile h-12 = 48px + Bottom Bar h-14 = 56px -> 104px <= 15% of mobile viewport) */}
        <header className="sticky top-0 z-20 h-12 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="lg:hidden shrink-0"
              aria-label="Stock Master SA Home"
            >
              <StockMasterLogo size={22} showWordmark={false} />
            </button>
            <h1 className="font-display text-sm sm:text-base font-bold text-[#0B192C] truncate">
              {headerTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => navigate('account')}
                className="px-3 py-1.5 text-xs sm:text-sm font-medium text-[#0B192C] border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 max-w-[140px] truncate"
              >
                {accountLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 lg:pb-12 space-y-6">
          <EmailVerificationBanner />
          {children}
        </main>

        <div className="hidden lg:block">
          <AppFooter />
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (56px compact, 44px+ hitboxes) */}
      <nav
        aria-label="Mobile primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-14">
          {(
            [
              { route: 'home', label: 'Home', icon: Home },
              { route: 'markets', label: 'Markets', icon: BarChart3 },
              { route: 'portfolio', label: 'Portfolio', icon: Briefcase },
              { route: 'academy', label: 'Academy', icon: BookOpen },
            ] as NavItem[]
          ).map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  active ? 'text-[#047857]' : 'text-slate-600'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5 whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
              mobileDrawerOpen ? 'text-[#047857]' : 'text-slate-600'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-0.5 whitespace-nowrap">More</span>
          </button>
        </div>
      </nav>

      {mobileDrawerOpen && (
        <MobileNavDrawer
          currentRoute={route}
          isAdmin={isAdmin}
          onClose={() => setMobileDrawerOpen(false)}
          onSelect={(r) => {
            setMobileDrawerOpen(false);
            navigate(r);
          }}
        />
      )}
    </div>
  );
}

function MobileNavDrawer({
  currentRoute,
  isAdmin,
  onClose,
  onSelect,
}: {
  currentRoute: AppRoute;
  isAdmin: boolean;
  onClose: () => void;
  onSelect: (route: AppRoute) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#06101D]/60 backdrop-blur-xs flex items-end lg:hidden no-print"
      role="dialog"
      aria-modal="true"
      aria-label="All sections"
      onClick={onClose}
    >
      <div
        className="w-full bg-white rounded-t-2xl max-h-[82vh] flex flex-col border-t border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 mb-1" />
        <div className="px-5 py-3 flex items-center justify-between border-b border-slate-100">
          <span className="font-display font-bold text-[#0B192C]">Stock Master SA</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 space-y-5 pb-8">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="text-xs font-medium text-slate-500 mb-2">{group.title}</p>
              <div className="grid grid-cols-2 gap-2">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = currentRoute === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => onSelect(item.route)}
                      className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs font-medium text-left transition-colors ${
                        active
                          ? 'bg-[#0B192C] text-white border-[#0B192C]'
                          : 'bg-white text-[#0B192C] border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onSelect('admin')}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B192C] text-[#D4A63B] text-sm font-medium"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Admin Dashboard</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
