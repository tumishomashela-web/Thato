/**
 * Verbatim validation regexes and volumetric limits synchronized with
 * firebase-blueprint.json and firestore.rules.
 */
export const PATTERNS = {
  id: /^[a-zA-Z0-9_\-]+$/,
  ticker: /^[A-Z0-9.\-]+$/,
  isoDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  httpsUrl: /^https:\/\/.*$/,
};

export const LIMITS = {
  displayNameMax: 80,
  countryMax: 64,
  aliasMax: 32,
  portfolioNameMax: 60,
  portfolioDescMax: 240,
  watchlistNameMax: 60,
  watchlistTickersMax: 40,
  txNotesMax: 300,
  voidReasonMax: 160,
  tickerMax: 16,
  reportMessageMin: 10,
  reportMessageMax: 1000,
  inquiryNoteMax: 500,
  urlMax: 300,
};

export function normalizeTicker(input: string): string {
  return input.trim().toUpperCase().slice(0, LIMITS.tickerMax);
}

export function isValidTickerInput(input: string): boolean {
  const t = normalizeTicker(input);
  return t.length >= 1 && t.length <= LIMITS.tickerMax && PATTERNS.ticker.test(t);
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}
