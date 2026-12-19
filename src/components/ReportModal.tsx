import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, extractFriendlyFirestoreMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../context/AppContext';
import { isValidTickerInput, LIMITS, normalizeTicker } from '../utils/validation';

export function ReportModal() {
  const { reportModalTicker, closeReportModal, user, emailVerified, showToast } = useApp();
  const [category, setCategory] = useState<'COMPANY_INFO' | 'MARKET_DATA' | 'NEWS' | 'SCAM_ALERT' | 'OTHER'>('COMPANY_INFO');
  const [ticker, setTicker] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (reportModalTicker !== null) {
      setTicker(reportModalTicker);
      setMessage('');
      setError('');
    }
  }, [reportModalTicker]);

  if (reportModalTicker === null) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!emailVerified) {
      setError('Please verify your email address before submitting a report.');
      return;
    }
    const cleanTicker = ticker.trim() ? normalizeTicker(ticker) : '';
    if (cleanTicker && !isValidTickerInput(cleanTicker)) {
      setError('Ticker must contain only uppercase letters, digits, dots, or hyphens.');
      return;
    }
    const cleanMsg = message.trim();
    if (cleanMsg.length < LIMITS.reportMessageMin || cleanMsg.length > LIMITS.reportMessageMax) {
      setError(`Please provide between ${LIMITS.reportMessageMin} and ${LIMITS.reportMessageMax} characters.`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: user.uid,
        category,
        ticker: cleanTicker,
        message: cleanMsg,
        status: 'OPEN',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Report submitted for administrator review. Thank you.', 'success');
      closeReportModal();
    } catch (err) {
      setError(extractFriendlyFirestoreMessage(err));
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06101D]/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id="report-modal-title" className="text-lg font-bold text-[#0B192C]">
            Report information or concern
          </h2>
          <button
            type="button"
            onClick={closeReportModal}
            aria-label="Close report dialog"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
          Flag outdated company links, data discrepancies, or suspected investment scams. For urgent financial fraud, also contact the FSCA directly.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="rep-cat" className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              id="rep-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="COMPANY_INFO">Company profile or link</option>
              <option value="MARKET_DATA">Market data attribution</option>
              <option value="NEWS">News headline or source</option>
              <option value="SCAM_ALERT">Suspected investment scam</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="rep-ticker" className="block text-xs font-medium text-slate-700 mb-1">
              Related ticker (optional)
            </label>
            <input
              id="rep-ticker"
              type="text"
              maxLength={16}
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              placeholder="e.g. FSR"
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="rep-msg" className="block text-xs font-medium text-slate-700 mb-1">
              Details
            </label>
            <textarea
              id="rep-msg"
              required
              rows={4}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe what looks incorrect or suspicious..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closeReportModal}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-60 rounded-lg"
            >
              {busy ? 'Submitting...' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
