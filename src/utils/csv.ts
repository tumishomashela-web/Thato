import type { CurrencyCode, PortfolioTransaction, TransactionType } from '../types/domain.ts';

/**
 * Neutralizes spreadsheet formula injection (CSV cells beginning with =, +, -, @, tab, CR).
 */
function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const CSV_TEMPLATE_HEADER =
  'ticker,type,tradeDate,quantity,pricePerShare,fees,withholdingTax,currency,notes';

export function buildTransactionsCsv(transactions: PortfolioTransaction[]): string {
  const header = [
    'ticker',
    'type',
    'tradeDate',
    'quantity',
    'pricePerShare',
    'fees',
    'withholdingTax',
    'currency',
    'source',
    'recordKind',
    'voided',
    'voidReason',
    'notes',
  ].join(',');

  const rows = transactions.map((t) =>
    [
      t.ticker,
      t.type,
      t.tradeDate,
      t.quantity,
      t.pricePerShare,
      t.fees,
      t.withholdingTax,
      t.currency,
      t.source,
      t.recordKind,
      t.voided ? 'YES' : 'NO',
      t.voidReason,
      t.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\r\n');
}

export function buildCsvTemplate(): string {
  return [
    CSV_TEMPLATE_HEADER,
    'STX40,BUY,2026-01-15,10,75.00,15.00,0,ZAR,Example manual entry (replace with your own)',
    'FSR,DIVIDEND,2026-04-20,50,2.10,0,21.00,ZAR,Example dividend with 20% DWT (replace with your own)',
  ].join('\r\n');
}

export function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ParsedCsvTransaction {
  ticker: string;
  type: TransactionType;
  tradeDate: string;
  quantity: number;
  pricePerShare: number;
  fees: number;
  withholdingTax: number;
  currency: CurrencyCode;
  notes: string;
}

export interface CsvParseResult {
  validRows: ParsedCsvTransaction[];
  errors: string[];
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

const VALID_TYPES = new Set<TransactionType>(['BUY', 'SELL', 'DIVIDEND']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['ZAR', 'USD', 'GBP', 'EUR']);
const TICKER_RE = /^[A-Z0-9.\-]{1,16}$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export function parsePortfolioCsv(rawText: string, defaultCurrency: CurrencyCode = 'ZAR'): CsvParseResult {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { validRows: [], errors: ['The CSV file is empty.'] };
  }
  if (lines.length > 201) {
    return { validRows: [], errors: ['Please import up to 200 transaction rows per file.'] };
  }

  const headerCells = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const idx = (name: string) => headerCells.indexOf(name.toLowerCase());

  const iTicker = idx('ticker');
  const iType = idx('type');
  const iDate = idx('tradedate');
  const iQty = idx('quantity');
  const iPrice = idx('pricepershare');
  const iFees = idx('fees');
  const iTax = idx('withholdingtax');
  const iCurr = idx('currency');
  const iNotes = idx('notes');

  if (iTicker < 0 || iType < 0 || iDate < 0 || iQty < 0 || iPrice < 0) {
    return {
      validRows: [],
      errors: [
        'Missing required CSV columns. Expected header: ticker,type,tradeDate,quantity,pricePerShare,fees,withholdingTax,currency,notes',
      ],
    };
  }

  const validRows: ParsedCsvTransaction[] = [];
  const errors: string[] = [];

  for (let r = 1; r < lines.length; r += 1) {
    const cells = splitCsvLine(lines[r]);
    const rowNum = r + 1;
    const ticker = (cells[iTicker] ?? '').toUpperCase().replace(/^'/, '');
    const type = (cells[iType] ?? '').toUpperCase() as TransactionType;
    const tradeDate = (cells[iDate] ?? '').trim();
    const quantity = Number(cells[iQty]);
    const pricePerShare = Number(cells[iPrice]);
    const fees = iFees >= 0 && cells[iFees] !== '' ? Number(cells[iFees]) : 0;
    const withholdingTax = iTax >= 0 && cells[iTax] !== '' ? Number(cells[iTax]) : 0;
    const currencyRaw = (iCurr >= 0 && cells[iCurr] ? cells[iCurr].toUpperCase() : defaultCurrency) as CurrencyCode;
    const notes = (iNotes >= 0 ? cells[iNotes] ?? '' : '').slice(0, 300);

    if (!TICKER_RE.test(ticker)) {
      errors.push(`Row ${rowNum}: Invalid ticker "${ticker}".`);
      continue;
    }
    if (!VALID_TYPES.has(type)) {
      errors.push(`Row ${rowNum}: Type must be BUY, SELL, or DIVIDEND.`);
      continue;
    }
    if (!DATE_RE.test(tradeDate) || Number.isNaN(Date.parse(tradeDate))) {
      errors.push(`Row ${rowNum}: tradeDate must be YYYY-MM-DD.`);
      continue;
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000_000) {
      errors.push(`Row ${rowNum}: quantity must be a positive number.`);
      continue;
    }
    if (!Number.isFinite(pricePerShare) || pricePerShare < 0 || pricePerShare > 1_000_000_000) {
      errors.push(`Row ${rowNum}: pricePerShare must be zero or positive.`);
      continue;
    }
    if (!Number.isFinite(fees) || fees < 0 || fees > 100_000_000) {
      errors.push(`Row ${rowNum}: fees must be zero or positive.`);
      continue;
    }
    if (!Number.isFinite(withholdingTax) || withholdingTax < 0 || withholdingTax > 100_000_000) {
      errors.push(`Row ${rowNum}: withholdingTax must be zero or positive.`);
      continue;
    }
    if (!VALID_CURRENCIES.has(currencyRaw)) {
      errors.push(`Row ${rowNum}: currency must be ZAR, USD, GBP, or EUR.`);
      continue;
    }

    validRows.push({
      ticker,
      type,
      tradeDate,
      quantity,
      pricePerShare,
      fees,
      withholdingTax,
      currency: currencyRaw,
      notes,
    });
  }

  return { validRows, errors };
}
