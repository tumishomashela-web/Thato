import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, RefreshCw } from 'lucide-react';
import type { DataClassification } from '../types/domain';
import { formatSignedPercent, formatTimestamp } from '../utils/finance';
import { useApp } from '../context/AppContext';

export function StockMasterLogo({
  tone = 'dark',
  size = 24,
  showWordmark = true,
}: {
  tone?: 'dark' | 'light';
  size?: number;
  showWordmark?: boolean;
}) {
  const primary = tone === 'light' ? '#FFFFFF' : '#0B192C';
  const emerald = tone === 'light' ? '#10B981' : '#047857';
  const gold = tone === 'light' ? '#D4A63B' : '#B4831D';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="28" height="28" rx="6" fill={tone === 'light' ? '#10243E' : '#0B192C'} stroke={gold} strokeWidth="1.25" />
        <rect x="7.5" y="18" width="3.5" height="7" rx="1" fill="#94A3B8" />
        <rect x="14.25" y="13.5" width="3.5" height="11.5" rx="1" fill={emerald} />
        <rect x="21" y="9" width="3.5" height="16" rx="1" fill={gold} />
        <path d="M8.5 14.5L15.75 9.5L23.25 6.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {showWordmark && (
        <span
          className="font-display font-bold tracking-tight text-base whitespace-nowrap shrink-0"
          style={{ color: primary }}
        >
          Stock Master SA
        </span>
      )}
    </span>
  );
}

/**
 * Clean, unboxed zero-pill status text for market data classification.
 */
export function DataStatusText({
  classification,
  label,
  tone = 'light',
}: {
  classification: DataClassification;
  label?: string;
  tone?: 'light' | 'dark';
}) {
  const defaultLabel: Record<DataClassification, string> = {
    REAL_TIME: 'Real-time',
    DELAYED: 'Delayed',
    END_OF_DAY: 'End-of-day',
    UNAVAILABLE: 'Unavailable',
    SAMPLE_DEMO: 'Sample (Demo)',
  };
  const colorClass =
    classification === 'REAL_TIME'
      ? tone === 'dark'
        ? 'text-emerald-400'
        : 'text-[#047857]'
      : classification === 'DELAYED' || classification === 'END_OF_DAY'
        ? tone === 'dark'
          ? 'text-sky-300'
          : 'text-[#0369A1]'
        : classification === 'SAMPLE_DEMO'
          ? tone === 'dark'
            ? 'text-amber-300'
            : 'text-[#92400E]'
          : tone === 'dark'
            ? 'text-slate-300'
            : 'text-slate-600';

  return (
    <span className={`font-medium whitespace-nowrap ${colorClass}`}>
      {label || defaultLabel[classification]}
    </span>
  );
}

/**
 * Signed percentage change display — always pairs color with directional icon & explicit sign.
 */
export function DeltaText({
  pct,
  tone = 'light',
  className = '',
}: {
  pct: number | null | undefined;
  tone?: 'light' | 'dark';
  className?: string;
}) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) {
    return (
      <span className={`font-mono tabular-nums text-slate-500 ${className}`}>
        Unavailable
      </span>
    );
  }
  const isPos = pct > 0;
  const isNeg = pct < 0;
  const color = isPos
    ? tone === 'dark'
      ? 'text-emerald-400'
      : 'text-[#047857]'
    : isNeg
      ? tone === 'dark'
        ? 'text-rose-400'
        : 'text-[#B91C1C]'
      : tone === 'dark'
        ? 'text-slate-300'
        : 'text-slate-600';

  return (
    <span className={`inline-flex items-center gap-0.5 font-mono tabular-nums whitespace-nowrap ${color} ${className}`}>
      {isPos ? (
        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : isNeg ? (
        <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{formatSignedPercent(pct)}</span>
    </span>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-[#0B192C] via-[#10243E] to-[#1B3556] flex items-end p-6 text-white/90 ${className}`}
      >
        <span className="font-display text-sm font-semibold">{fallbackTitle || 'Stock Master SA'}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

/**
 * Compact workspace data-source attribution strip + Demo Sample Mode switch.
 */
export function SampleModeBar() {
  const { snapshot, snapshotLoading, sampleMode, setSampleMode, refreshSnapshot, platformConfig } = useApp();

  const classification = snapshot?.classification ?? 'UNAVAILABLE';
  const sourceLabel = sampleMode
    ? 'Illustrative Demo Dataset (Not Live)'
    : snapshot?.providerName || 'No verified provider connected';

  return (
    <div
      className={`border rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs ${
        sampleMode
          ? 'bg-amber-50/80 border-amber-300/80 text-amber-950'
          : 'bg-white border-slate-200 text-slate-700'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-relaxed">
        <span className="font-semibold text-[#0B192C]">Data status:</span>
        <DataStatusText classification={classification} />
        <span className="text-slate-400" aria-hidden="true">·</span>
        <span>Source: {sourceLabel}</span>
        {snapshot?.fetchedAt && (
          <>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {sampleMode ? 'Sample reference — not live' : `Checked ${formatTimestamp(snapshot.fetchedAt)}`}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {platformConfig.demoModeEnabled && (
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md" role="group" aria-label="Market data mode">
            <button
              type="button"
              onClick={() => setSampleMode(false)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                !sampleMode ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              Verified feed
            </button>
            <button
              type="button"
              onClick={() => setSampleMode(true)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                sampleMode ? 'bg-[#9A6F14] text-white' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              Demo sample
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => void refreshSnapshot(true)}
          disabled={snapshotLoading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0B192C] bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          aria-label="Refresh market data"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${snapshotLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>
    </div>
  );
}

export function EmailVerificationBanner() {
  const { user, emailVerified, resendVerificationEmail, refreshVerificationStatus } = useApp();
  const [busy, setBusy] = useState(false);
  if (!user || emailVerified) return null;

  return (
    <div className="bg-amber-50 border border-amber-300 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-amber-950">
      <p className="leading-relaxed">
        <strong className="font-semibold">Email verification required:</strong> Verify {user.email} before saving portfolios, watchlists, demo trades, or academy progress.
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await resendVerificationEmail();
            } finally {
              setBusy(false);
            }
          }}
          className="px-3 py-1.5 font-medium text-amber-950 border border-amber-400 rounded-md hover:bg-amber-100 whitespace-nowrap"
        >
          Resend link
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await refreshVerificationStatus();
            } finally {
              setBusy(false);
            }
          }}
          className="px-3 py-1.5 font-medium text-white bg-[#0B192C] rounded-md hover:bg-[#10243E] whitespace-nowrap"
        >
          I verified
        </button>
      </div>
    </div>
  );
}
