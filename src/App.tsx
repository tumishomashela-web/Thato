import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { AuthModal } from './components/AuthModal';
import { ReportModal } from './components/ReportModal';
import { HomePage } from './pages/HomePage';
import { MarketsPage } from './pages/MarketsPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { CompanyProfilePage } from './pages/CompanyProfilePage';
import { ResearchPage } from './pages/ResearchPage';
import { AcademyPage } from './pages/AcademyPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { DemoTradingPage } from './pages/DemoTradingPage';
import { TradingCentrePage } from './pages/TradingCentrePage';
import { WatchlistsPage } from './pages/WatchlistsPage';
import { DividendsPage } from './pages/DividendsPage';
import { NewsPage } from './pages/NewsPage';
import { AssistantPage } from './pages/AssistantPage';
import { PlansPage } from './pages/PlansPage';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';

function ActivePage() {
  const { route } = useApp();
  switch (route) {
    case 'home':
      return <HomePage />;
    case 'markets':
      return <MarketsPage />;
    case 'directory':
      return <DirectoryPage />;
    case 'company':
      return <CompanyProfilePage />;
    case 'research':
      return <ResearchPage />;
    case 'academy':
      return <AcademyPage />;
    case 'portfolio':
      return <PortfolioPage />;
    case 'demo':
      return <DemoTradingPage />;
    case 'trading':
      return <TradingCentrePage />;
    case 'watchlists':
      return <WatchlistsPage />;
    case 'dividends':
      return <DividendsPage />;
    case 'news':
      return <NewsPage />;
    case 'assistant':
      return <AssistantPage />;
    case 'plans':
      return <PlansPage />;
    case 'account':
      return <AccountPage />;
    case 'admin':
      return <AdminPage />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Layout>
          <ActivePage />
        </Layout>
        <AuthModal />
        <ReportModal />
      </AppProvider>
    </ErrorBoundary>
  );
}
