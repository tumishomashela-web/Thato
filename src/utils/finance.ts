import type {
  CompanyFundamentals,
  CurrencyCode,
  DemoTrade,
  MarketQuote,
  PortfolioTransaction,
} from '../types/domain.ts';

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

export function formatCurrency(value: number | null | undefined, currency: CurrencyCode = 'ZAR'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const symbol = currency === 'ZAR' ? 'R' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : '€';
  const formatted = abs.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${symbol}${formatted}`;
}

export function formatCompactCurrency(value: number | null | undefined, currency: CurrencyCode = 'ZAR'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const symbol = currency === 'ZAR' ? 'R' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : '€';
  if (abs >= 1_000_000_000_000) return `${sign}${symbol}${(abs / 1_000_000_000_000).toFixed(2)}T`;
  if (abs >= 1_000_000_000) return `${sign}${symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
  return formatCurrency(value, currency);
}

export function formatNumber(value: number | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  return value.toLocaleString('en-ZA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatSignedPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export function formatSignedCurrency(value: number | null | undefined, currency: CurrencyCode = 'ZAR'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  if (value > 0) return `+${formatCurrency(value, currency)}`;
  return formatCurrency(value, currency);
}

export function isSafeHttpsUrl(raw: string | undefined | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: unknown }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
  }
  return '—';
}

export interface HoldingPosition {
  ticker: string;
  quantity: number;
  averageCostPerShare: number;
  costBasis: number; // includes proportional buy fees
  totalBoughtQty: number;
  totalSoldQty: number;
  realisedPnl: number;
  totalDividendsGross: number;
  totalWithholdingTax: number;
  totalDividendsNet: number;
  totalFees: number;
  currentPrice: number | null;
  priceClassification: string;
  estimatedMarketValue: number | null;
  unrealisedPnl: number | null;
  unrealisedReturnPct: number | null;
  warnings: string[];
}

export interface PortfolioSummary {
  positions: HoldingPosition[];
  closedPositions: HoldingPosition[];
  totalCostBasisOpen: number;
  totalRealisedPnl: number;
  totalDividendsGross: number;
  totalWithholdingTax: number;
  totalDividendsNet: number;
  totalFees: number;
  estimatedMarketValue: number | null; // null if any open position lacks a price
  partialMarketValue: number;
  pricedOpenCount: number;
  totalOpenCount: number;
  unrealisedPnl: number | null;
  unrealisedReturnPct: number | null;
  valuationBasis: 'VERIFIED' | 'SAMPLE_DEMO' | 'UNAVAILABLE' | 'PARTIAL';
  activeTransactionCount: number;
  voidedTransactionCount: number;
}

/**
 * Computes portfolio positions using the Weighted-Average Cost Basis method.
 * Voided transactions are excluded from totals while remaining in the audit ledger.
 * Estimated market value is only returned as complete when every open holding has a valid price.
 */
export function computePortfolioSummary(
  transactions: PortfolioTransaction[],
  quotes: Record<string, MarketQuote>,
  allowSampleQuotes: boolean,
): PortfolioSummary {
  const active = transactions.filter((t) => !t.voided);
  const voidedCount = transactions.length - active.length;

  // Deterministic chronological order: tradeDate asc, BUY before SELL/DIVIDEND on same date
  const typeRank: Record<PortfolioTransaction['type'], number> = {
    BUY: 0,
    DIVIDEND: 1,
    SELL: 2,
  };
  const sorted = [...active].sort((a, b) => {
    const dc = a.tradeDate.localeCompare(b.tradeDate);
    if (dc !== 0) return dc;
    return typeRank[a.type] - typeRank[b.type];
  });

  const acc = new Map<string, {
    qty: number;
    costBasis: number;
    totalBoughtQty: number;
    totalSoldQty: number;
    realisedPnl: number;
    divGross: number;
    divTax: number;
    fees: number;
    warnings: string[];
  }>();

  for (const tx of sorted) {
    const ticker = tx.ticker.toUpperCase();
    const state = acc.get(ticker) ?? {
      qty: 0,
      costBasis: 0,
      totalBoughtQty: 0,
      totalSoldQty: 0,
      realisedPnl: 0,
      divGross: 0,
      divTax: 0,
      fees: 0,
      warnings: [],
    };

    const qty = Number(tx.quantity);
    const price = Number(tx.pricePerShare);
    const fees = Number(tx.fees) || 0;
    const tax = Number(tx.withholdingTax) || 0;

    if (!Number.isFinite(qty) || !Number.isFinite(price) || qty <= 0 || price < 0) {
      state.warnings.push(`Skipped invalid transaction on ${tx.tradeDate}.`);
      acc.set(ticker, state);
      continue;
    }

    if (tx.type === 'BUY') {
      state.qty = round4(state.qty + qty);
      state.costBasis = round2(state.costBasis + qty * price + fees);
      state.totalBoughtQty = round4(state.totalBoughtQty + qty);
      state.fees = round2(state.fees + fees);
    } else if (tx.type === 'SELL') {
      const proceedsNet = qty * price - fees;
      if (state.qty <= 0) {
        state.warnings.push(`Sale of ${qty} shares on ${tx.tradeDate} exceeds recorded holdings; realised cost basis set to zero.`);
        state.realisedPnl = round2(state.realisedPnl + proceedsNet);
      } else {
        const sellQtyForBasis = Math.min(qty, state.qty);
        const avgCost = state.costBasis / state.qty;
        const removedBasis = avgCost * sellQtyForBasis;
        state.realisedPnl = round2(state.realisedPnl + (proceedsNet - removedBasis));
        state.qty = round4(Math.max(0, state.qty - qty));
        state.costBasis = state.qty === 0 ? 0 : round2(Math.max(0, state.costBasis - removedBasis));
        if (qty > sellQtyForBasis) {
          state.warnings.push(`Sale on ${tx.tradeDate} exceeded recorded holdings by ${round4(qty - sellQtyForBasis)} shares.`);
        }
      }
      state.totalSoldQty = round4(state.totalSoldQty + qty);
      state.fees = round2(state.fees + fees);
    } else if (tx.type === 'DIVIDEND') {
      const gross = qty * price;
      state.divGross = round2(state.divGross + gross);
      state.divTax = round2(state.divTax + tax);
      state.fees = round2(state.fees + fees);
    }

    acc.set(ticker, state);
  }

  const openPositions: HoldingPosition[] = [];
  const closedPositions: HoldingPosition[] = [];

  let totalCostBasisOpen = 0;
  let totalRealisedPnl = 0;
  let totalDividendsGross = 0;
  let totalWithholdingTax = 0;
  let totalFees = 0;
  let partialMarketValue = 0;
  let pricedOpenCount = 0;
  let anySample = false;
  let anyVerified = false;

  for (const [ticker, st] of acc.entries()) {
    const q = quotes[ticker];
    const usablePrice =
      q && q.price !== null && Number.isFinite(q.price) && (!q.isSample || allowSampleQuotes)
        ? q.price
        : null;
    const priceClass = usablePrice !== null && q ? q.label : 'Unavailable';

    const avgCost = st.qty > 0 ? st.costBasis / st.qty : 0;
    const estVal = st.qty > 0 && usablePrice !== null ? round2(st.qty * usablePrice) : null;
    const unrealised = estVal !== null ? round2(estVal - st.costBasis) : null;
    const unrealisedPct =
      unrealised !== null && st.costBasis > 0 ? round2((unrealised / st.costBasis) * 100) : null;

    const pos: HoldingPosition = {
      ticker,
      quantity: st.qty,
      averageCostPerShare: round2(avgCost),
      costBasis: round2(st.costBasis),
      totalBoughtQty: st.totalBoughtQty,
      totalSoldQty: st.totalSoldQty,
      realisedPnl: round2(st.realisedPnl),
      totalDividendsGross: round2(st.divGross),
      totalWithholdingTax: round2(st.divTax),
      totalDividendsNet: round2(st.divGross - st.divTax - 0),
      totalFees: round2(st.fees),
      currentPrice: usablePrice,
      priceClassification: priceClass,
      estimatedMarketValue: estVal,
      unrealisedPnl: unrealised,
      unrealisedReturnPct: unrealisedPct,
      warnings: st.warnings,
    };

    totalRealisedPnl = round2(totalRealisedPnl + pos.realisedPnl);
    totalDividendsGross = round2(totalDividendsGross + pos.totalDividendsGross);
    totalWithholdingTax = round2(totalWithholdingTax + pos.totalWithholdingTax);
    totalFees = round2(totalFees + pos.totalFees);

    if (pos.quantity > 0) {
      openPositions.push(pos);
      totalCostBasisOpen = round2(totalCostBasisOpen + pos.costBasis);
      if (estVal !== null && q) {
        partialMarketValue = round2(partialMarketValue + estVal);
        pricedOpenCount += 1;
        if (q.isSample) anySample = true;
        else anyVerified = true;
      }
    } else {
      closedPositions.push(pos);
    }
  }

  openPositions.sort((a, b) => (b.estimatedMarketValue ?? b.costBasis) - (a.estimatedMarketValue ?? a.costBasis));
  closedPositions.sort((a, b) => a.ticker.localeCompare(b.ticker));

  const allPriced = openPositions.length > 0 && pricedOpenCount === openPositions.length;
  const estimatedMarketValue = openPositions.length === 0 ? 0 : allPriced ? partialMarketValue : null;
  const unrealisedPnl = estimatedMarketValue !== null ? round2(estimatedMarketValue - totalCostBasisOpen) : null;
  const unrealisedReturnPct =
    unrealisedPnl !== null && totalCostBasisOpen > 0 ? round2((unrealisedPnl / totalCostBasisOpen) * 100) : null;

  let valuationBasis: PortfolioSummary['valuationBasis'] = 'UNAVAILABLE';
  if (openPositions.length === 0) {
    valuationBasis = 'VERIFIED';
  } else if (pricedOpenCount === 0) {
    valuationBasis = 'UNAVAILABLE';
  } else if (pricedOpenCount < openPositions.length) {
    valuationBasis = 'PARTIAL';
  } else if (anySample) {
    valuationBasis = 'SAMPLE_DEMO';
  } else if (anyVerified) {
    valuationBasis = 'VERIFIED';
  }

  return {
    positions: openPositions,
    closedPositions,
    totalCostBasisOpen,
    totalRealisedPnl,
    totalDividendsGross,
    totalWithholdingTax,
    totalDividendsNet: round2(totalDividendsGross - totalWithholdingTax),
    totalFees,
    estimatedMarketValue,
    partialMarketValue,
    pricedOpenCount,
    totalOpenCount: openPositions.length,
    unrealisedPnl,
    unrealisedReturnPct,
    valuationBasis,
    activeTransactionCount: active.length,
    voidedTransactionCount: voidedCount,
  };
}

export interface DemoHolding {
  ticker: string;
  quantity: number;
  avgCost: number;
  costBasis: number;
  currentPrice: number | null;
  marketValue: number | null;
  unrealisedPnl: number | null;
  returnPct: number | null;
  realisedPnl: number;
}

export interface DemoPortfolioState {
  holdings: DemoHolding[];
  investedMarketValue: number;
  investedCostBasis: number;
  totalEquity: number;
  totalPnl: number;
  totalReturnPct: number;
  totalRealisedPnl: number;
  totalFees: number;
  tradeCount: number;
}

export function computeDemoState(
  trades: DemoTrade[],
  cashBalance: number,
  startingBalance: number,
  resetEpoch: number,
  quotes: Record<string, MarketQuote>,
): DemoPortfolioState {
  const epochTrades = trades
    .filter((t) => t.epoch === resetEpoch)
    .slice()
    .reverse(); // oldest first when input is desc

  const map = new Map<string, { qty: number; cost: number; realised: number }>();
  let totalFees = 0;

  for (const t of epochTrades) {
    const st = map.get(t.ticker) ?? { qty: 0, cost: 0, realised: 0 };
    totalFees = round2(totalFees + t.simulatedFee);
    if (t.side === 'BUY') {
      st.qty = round4(st.qty + t.quantity);
      st.cost = round2(st.cost + t.quantity * t.executionPrice + t.simulatedFee);
    } else {
      const avg = st.qty > 0 ? st.cost / st.qty : 0;
      const soldQty = Math.min(t.quantity, st.qty);
      const removed = avg * soldQty;
      const netProceeds = t.quantity * t.executionPrice - t.simulatedFee;
      st.realised = round2(st.realised + (netProceeds - removed));
      st.qty = round4(Math.max(0, st.qty - t.quantity));
      st.cost = st.qty === 0 ? 0 : round2(Math.max(0, st.cost - removed));
    }
    map.set(t.ticker, st);
  }

  const holdings: DemoHolding[] = [];
  let investedMarketValue = 0;
  let investedCostBasis = 0;
  let totalRealisedPnl = 0;

  for (const [ticker, st] of map.entries()) {
    totalRealisedPnl = round2(totalRealisedPnl + st.realised);
    if (st.qty <= 0) continue;
    const price = quotes[ticker]?.price ?? null;
    const mv = price !== null ? round2(price * st.qty) : null;
    const pnl = mv !== null ? round2(mv - st.cost) : null;
    const pct = pnl !== null && st.cost > 0 ? round2((pnl / st.cost) * 100) : null;
    holdings.push({
      ticker,
      quantity: st.qty,
      avgCost: round2(st.cost / st.qty),
      costBasis: round2(st.cost),
      currentPrice: price,
      marketValue: mv,
      unrealisedPnl: pnl,
      returnPct: pct,
      realisedPnl: st.realised,
    });
    investedCostBasis = round2(investedCostBasis + st.cost);
    investedMarketValue = round2(investedMarketValue + (mv ?? st.cost));
  }

  holdings.sort((a, b) => (b.marketValue ?? b.costBasis) - (a.marketValue ?? a.costBasis));
  const totalEquity = round2(cashBalance + investedMarketValue);
  const totalPnl = round2(totalEquity - startingBalance);
  const totalReturnPct = startingBalance > 0 ? round2((totalPnl / startingBalance) * 100) : 0;

  return {
    holdings,
    investedMarketValue,
    investedCostBasis,
    totalEquity,
    totalPnl,
    totalReturnPct,
    totalRealisedPnl,
    totalFees,
    tradeCount: epochTrades.length,
  };
}

export interface CalculatedRatio {
  value: number | null;
  display: string;
  reason?: string;
}

/**
 * Computes P/E ratio ONLY when price & EPS are present, share the same currency,
 * and EPS is strictly positive. Never calculates ratios from missing or incompatible data.
 */
export function computeSafePeRatio(
  quote: MarketQuote | undefined,
  fundamentals: CompanyFundamentals | null,
): CalculatedRatio {
  if (!quote || quote.price === null || !fundamentals || !fundamentals.available) {
    return { value: null, display: 'Unavailable', reason: 'Missing verified price or EPS data.' };
  }
  const eps = fundamentals.eps;
  if (eps.value === null) {
    return { value: null, display: 'Not calculated', reason: 'EPS is missing for the selected period.' };
  }
  if (quote.currency !== eps.currency) {
    return {
      value: null,
      display: 'Not calculated',
      reason: `Incompatible currencies (${quote.currency} price vs ${eps.currency} EPS).`,
    };
  }
  if (eps.value <= 0) {
    return { value: null, display: 'Not meaningful', reason: 'EPS is zero or negative for the reporting period.' };
  }
  const pe = round2(quote.price / eps.value);
  return { value: pe, display: `${pe.toFixed(2)}×` };
}

export function computeSafeDividendYield(
  quote: MarketQuote | undefined,
  fundamentals: CompanyFundamentals | null,
): CalculatedRatio {
  if (!quote || quote.price === null || quote.price <= 0 || !fundamentals || !fundamentals.available) {
    return { value: null, display: 'Unavailable', reason: 'Missing price or annual dividend data.' };
  }
  const dps = fundamentals.dividendPerShareAnnual;
  if (dps.value === null) {
    return { value: null, display: 'Not calculated', reason: 'Annual dividend per share is missing.' };
  }
  if (quote.currency !== dps.currency) {
    return {
      value: null,
      display: 'Not calculated',
      reason: `Incompatible currencies (${quote.currency} price vs ${dps.currency} dividend).`,
    };
  }
  if (dps.value < 0) {
    return { value: null, display: 'Not calculated', reason: 'Invalid negative dividend figure.' };
  }
  const pct = round2((dps.value / quote.price) * 100);
  return { value: pct, display: `${pct.toFixed(2)}%` };
}

export function computeSafeDebtToEquity(fundamentals: CompanyFundamentals | null): CalculatedRatio {
  if (!fundamentals || !fundamentals.available) {
    return { value: null, display: 'Unavailable', reason: 'Missing balance sheet data.' };
  }
  const debt = fundamentals.totalDebt;
  const eq = fundamentals.shareholdersEquity;
  if (debt.value === null || eq.value === null) {
    return {
      value: null,
      display: 'Not calculated',
      reason: debt.note || eq.note || 'Total debt or shareholders’ equity is missing.',
    };
  }
  if (debt.period !== eq.period || debt.currency !== eq.currency) {
    return { value: null, display: 'Not calculated', reason: 'Debt and equity belong to incompatible periods or currencies.' };
  }
  if (eq.value <= 0) {
    return { value: null, display: 'Not meaningful', reason: 'Shareholders’ equity is zero or negative.' };
  }
  const ratio = round2(debt.value / eq.value);
  return { value: ratio, display: `${ratio.toFixed(2)}×` };
}

export interface IllustrativeSaOrderCosts {
  consideration: number;
  brokerageEstimate: number;
  stt: number; // Securities Transfer Tax 0.25% on JSE equity buys (0 on sells & ETFs)
  iplEstimate: number; // Investor Protection Levy ~0.0002%
  vatOnBrokerage: number; // 15% SA VAT
  totalEstimatedFees: number;
  estimatedTotal: number;
}

/**
 * Illustrative South African statutory cost preview for educational and Trading Centre previews.
 * Final charges always come from the authorised brokerage partner's schedule.
 */
export function estimateSaOrderCosts(
  side: 'BUY' | 'SELL',
  quantity: number,
  price: number,
  brokerageRatePct: number,
  isEtf: boolean,
): IllustrativeSaOrderCosts {
  const consideration = round2(Math.max(0, quantity * price));
  const brokerageEstimate = round2(consideration * (Math.max(0, brokerageRatePct) / 100));
  const stt = side === 'BUY' && !isEtf ? round2(consideration * 0.0025) : 0;
  const iplEstimate = round2(consideration * 0.000002);
  const vatOnBrokerage = round2(brokerageEstimate * 0.15);
  const totalEstimatedFees = round2(brokerageEstimate + stt + iplEstimate + vatOnBrokerage);
  const estimatedTotal =
    side === 'BUY' ? round2(consideration + totalEstimatedFees) : round2(Math.max(0, consideration - totalEstimatedFees));
  return {
    consideration,
    brokerageEstimate,
    stt,
    iplEstimate,
    vatOnBrokerage,
    totalEstimatedFees,
    estimatedTotal,
  };
}
