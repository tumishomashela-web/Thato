export type DataClassification =
  | 'REAL_TIME'
  | 'DELAYED'
  | 'END_OF_DAY'
  | 'UNAVAILABLE'
  | 'SAMPLE_DEMO';

export type InstrumentType = 'EQUITY' | 'ETF' | 'ETN';
export type CurrencyCode = 'ZAR' | 'USD' | 'GBP' | 'EUR';
export type MarketCode = 'ZA' | 'INTL';

export interface CompanyRecord {
  ticker: string;
  name: string;
  sector: string;
  industry: string;
  instrumentType: InstrumentType;
  exchange: string;
  market: MarketCode;
  exposureRegion: 'South Africa' | 'International';
  currency: CurrencyCode;
  website: string;
  investorRelationsUrl?: string;
  description: string;
  primaryBoard?: string;
  popular?: boolean;
  isCustom?: boolean;
  active?: boolean;
}

export interface MarketIndexMeta {
  code: string;
  name: string;
  description: string;
  exchange: string;
}

export interface MarketQuote {
  ticker: string;
  price: number | null;
  previousClose: number | null;
  change: number | null;
  changePct: number | null;
  volume: number | null;
  marketCapZar: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  currency: CurrencyCode;
  classification: DataClassification;
  label: string;
  source: string;
  lastUpdated: string | null;
  isSample: boolean;
}

export interface MarketIndexQuote {
  code: string;
  name: string;
  value: number | null;
  change: number | null;
  changePct: number | null;
  classification: DataClassification;
  label: string;
  source: string;
  lastUpdated: string | null;
  isSample: boolean;
}

export interface MarketSessionStatus {
  state: 'OPENING_AUCTION' | 'CONTINUOUS_TRADING' | 'CLOSING_AUCTION' | 'POST_CLOSE' | 'CLOSED';
  label: string;
  detail: string;
  sastTimeLabel: string;
  sastDateLabel: string;
  exchange: string;
  holidayNote: string;
}

export interface MarketSnapshotResponse {
  mode: 'verified' | 'sample';
  providerConfigured: boolean;
  providerName: string;
  classification: DataClassification;
  session: MarketSessionStatus;
  indices: MarketIndexQuote[];
  quotes: Record<string, MarketQuote>;
  fetchedAt: string;
  notice: string;
}

export type HistoryRange = '1M' | '3M' | '6M' | '1Y';

export interface HistoricalPoint {
  date: string;
  close: number;
  volume: number | null;
}

export interface MarketHistoryResponse {
  ticker: string;
  range: HistoryRange;
  currency: CurrencyCode;
  classification: DataClassification;
  label: string;
  source: string;
  isSample: boolean;
  points: HistoricalPoint[];
  notice: string;
}

export interface SourcedMetric {
  value: number | null;
  unit: 'ZAR' | 'ZAR_M' | 'ZAR_PER_SHARE' | 'RATIO' | 'PCT';
  period: string;
  source: string;
  dataDate: string;
  currency: CurrencyCode;
  note?: string;
}

export interface CompanyFundamentals {
  ticker: string;
  available: boolean;
  classification: DataClassification;
  isSample: boolean;
  revenue: SourcedMetric;
  netProfit: SourcedMetric;
  eps: SourcedMetric;
  dividendPerShareAnnual: SourcedMetric;
  totalDebt: SourcedMetric;
  totalAssets: SourcedMetric;
  totalLiabilities: SourcedMetric;
  shareholdersEquity: SourcedMetric;
  operatingCashFlow: SourcedMetric;
  freeCashFlow: SourcedMetric;
  notice: string;
}

export interface DeclaredDividend {
  id: string;
  ticker: string;
  companyName: string;
  dividendType: 'Interim' | 'Final' | 'Special' | 'Distribution';
  declarationDate: string;
  exDividendDate: string;
  paymentDate: string;
  grossAmountPerShare: number;
  currency: CurrencyCode;
  classification: DataClassification;
  source: string;
  isSample: boolean;
}

export interface NewsArticle {
  id: string;
  headline: string;
  publisher: string;
  publishedAt: string | null;
  url: string;
  tickers: string[];
  isSponsored: boolean;
  disclosure?: string;
}

export interface NewsResponse {
  status: 'ok' | 'partial' | 'unavailable';
  items: NewsArticle[];
  sourcesChecked: string[];
  lastCheckedAt: string;
  message: string;
}

export interface OfficialSource {
  id: string;
  name: string;
  url: string;
  category: 'OFFICIAL_REGULATOR' | 'EXCHANGE' | 'NEWS_PUBLISHER';
  description: string;
  isSponsored: boolean;
  disclosureNote?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  country: string;
  preferredCurrency: CurrencyCode;
  plan: 'free' | 'premium';
  leaderboardOptIn: boolean;
  leaderboardAlias: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Portfolio {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  currency: CurrencyCode;
  portfolioType: 'ACTUAL_MANUAL';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TransactionType = 'BUY' | 'SELL' | 'DIVIDEND';

export interface TransactionSnapshot {
  ticker: string;
  type: TransactionType;
  tradeDate: string;
  quantity: number;
  pricePerShare: number;
  fees: number;
  withholdingTax: number;
}

export interface PortfolioTransaction {
  id: string;
  ownerId: string;
  portfolioId: string;
  ticker: string;
  type: TransactionType;
  tradeDate: string;
  quantity: number;
  pricePerShare: number;
  fees: number;
  withholdingTax: number;
  currency: CurrencyCode;
  source: 'MANUAL' | 'CSV_IMPORT';
  recordKind: 'ACTUAL_MANUAL';
  notes: string;
  voided: boolean;
  voidReason: string;
  originalSnapshot: TransactionSnapshot;
  createdAt?: unknown;
}

export interface Watchlist {
  id: string;
  ownerId: string;
  name: string;
  tickers: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AlertCondition =
  | 'PRICE_ABOVE'
  | 'PRICE_BELOW'
  | 'CHANGE_PCT_ABOVE'
  | 'CHANGE_PCT_BELOW';

export interface PriceAlert {
  id: string;
  ownerId: string;
  ticker: string;
  condition: AlertCondition;
  threshold: number;
  active: boolean;
  browserNotify: boolean;
  lastStatus: string;
  lastTriggeredAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DemoAccount {
  ownerId: string;
  cashBalance: number;
  startingBalance: number;
  currency: 'ZAR';
  isSimulated: true;
  resetEpoch: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DemoTrade {
  id: string;
  ownerId: string;
  ticker: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  executionPrice: number;
  simulatedFee: number;
  totalAmount: number;
  priceLabel: string;
  priceSource: string;
  epoch: number;
  isSimulated: true;
  createdAt?: unknown;
}

export interface DemoLeaderboardEntry {
  ownerId: string;
  alias: string;
  returnPct: number;
  totalEquityZar: number;
  tradesCount: number;
  isSimulated: true;
  updatedAt?: unknown;
}

export interface AcademyQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyLesson {
  id: string;
  order: number;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  readMinutes: number;
  summary: string;
  sections: { heading: string; paragraphs: string[] }[];
  keyTakeaways: string[];
  saGlossary: { term: string; definition: string };
  quiz: AcademyQuizQuestion[];
  isCustom?: boolean;
}

export interface AcademyProgress {
  ownerId: string;
  completedLessonIds: string[];
  quizScores: Record<string, number>;
  certificateIssuedAt: string;
  certificateId: string;
  updatedAt?: unknown;
}

export interface PlatformConfig {
  freePriceZar: number;
  premiumPriceZar: number;
  premiumAnnualZar: number;
  freeWatchlistLimit: number;
  premiumWatchlistLimit: number;
  demoModeEnabled: boolean;
  sponsoredDisclosureText: string;
  brokerPartnerStatus: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface UserReport {
  id: string;
  reporterId: string;
  category: 'COMPANY_INFO' | 'MARKET_DATA' | 'NEWS' | 'SCAM_ALERT' | 'OTHER';
  ticker: string;
  message: string;
  status: 'OPEN' | 'REVIEWED' | 'RESOLVED';
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PartnerInquiry {
  id: string;
  submitterId: string;
  inquiryType: 'TRADING_WAITLIST' | 'BROKER_PARTNER';
  organisation: string;
  fspNumber: string;
  contactName: string;
  note: string;
  status: 'RECEIVED' | 'REVIEWED';
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface NewsSourceRecord {
  id: string;
  name: string;
  url: string;
  category: 'OFFICIAL_REGULATOR' | 'EXCHANGE' | 'NEWS_PUBLISHER';
  feedType: 'RSS' | 'DIRECTORY_LINK';
  isSponsored: boolean;
  disclosureNote: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type AppRoute =
  | 'home'
  | 'markets'
  | 'directory'
  | 'company'
  | 'research'
  | 'academy'
  | 'portfolio'
  | 'demo'
  | 'trading'
  | 'watchlists'
  | 'dividends'
  | 'news'
  | 'assistant'
  | 'plans'
  | 'account'
  | 'admin';

export interface HealthResponse {
  ok: boolean;
  serverTimeIso: string;
  session: MarketSessionStatus;
  marketProvider: {
    configured: boolean;
    providerName: string;
    classification: DataClassification;
  };
  newsRssEnabled: boolean;
  assistantConfigured: boolean;
}
