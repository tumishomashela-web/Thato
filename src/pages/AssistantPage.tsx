import React, { useRef, useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import type { AssistantMessage } from '../types/domain';
import { formatTimestamp } from '../utils/finance';

const STARTER_QUESTIONS = [
  'How does the P/E ratio work, and when is it not meaningful?',
  'What is the difference between a JSE share and an ETF?',
  'Explain ex-dividend date and SA Dividends Withholding Tax (DWT).',
  'How is weighted-average cost basis calculated when I sell shares?',
  'What are common warning signs of an investment scam in South Africa?',
  'What do SENS, Strate, and HEPS mean on the JSE?',
];

/**
 * Safely renders inline **bold** segments into React elements without innerHTML.
 */
function renderInlineText(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0B192C]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Safely formats assistant replies (paragraphs, simple headings, unordered & ordered lists)
 * purely via React JSX — zero dangerouslySetInnerHTML.
 */
function SafeReplyText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-3 text-sm text-slate-800 leading-relaxed">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const isUnordered = lines.every((l) => /^[-*•]\s+/.test(l));
        const isOrdered = lines.every((l) => /^\d+\.\s+/.test(l));
        if (isUnordered) {
          return (
            <ul key={bIdx} className="list-disc pl-5 space-y-1.5">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineText(line.replace(/^[-*•]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }
        if (isOrdered) {
          return (
            <ol key={bIdx} className="list-decimal pl-5 space-y-1.5">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineText(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }
        if (lines.length === 1 && /^#{1,3}\s+/.test(lines[0])) {
          return (
            <h3 key={bIdx} className="text-sm font-bold text-[#0B192C] pt-1">
              {renderInlineText(lines[0].replace(/^#{1,3}\s+/, ''))}
            </h3>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-line">
            {renderInlineText(block)}
          </p>
        );
      })}
    </div>
  );
}

export function AssistantPage() {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  async function sendQuestion(rawText: string) {
    const text = rawText.trim();
    if (!text || busy) return;
    if (text.length > 1000) {
      setError('Please keep your question under 1,000 characters.');
      return;
    }

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    const historyPayload = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError('');
    setBusy(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: historyPayload }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        timestamp?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        setError(data.error || `Request failed (HTTP ${res.status}). Please try again.`);
        return;
      }
      const replyMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: data.timestamp || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, replyMsg]);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50);
    } catch {
      setError('Unable to reach the server right now. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
            Stock Master Assistant
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Optional educational assistant · Not a licensed financial adviser (FSP) · No personalised buy/sell recommendations or guaranteed return predictions.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMessages([]);
              setError('');
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear conversation</span>
          </button>
        )}
      </header>

      <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-950 leading-relaxed">
        <strong className="font-semibold">Educational use only:</strong> Ask about investing concepts, JSE terminology, financial statements,
        portfolio maths, and risk management. The assistant distinguishes facts, illustrative examples, and explanations—it does not give
        personalised stock tips, live price quotes, or licensed financial advice.
      </div>

      <section className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[420px]">
        <div className="flex-1 p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[60vh]">
          {messages.length === 0 ? (
            <div className="space-y-5 py-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#0B192C] text-white flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0B192C]">Start with a concept</p>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Conversations stay only in this browser session and are not stored in a shared database. Choose a question below or type your own.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendQuestion(q)}
                    className="text-left min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm text-[#0B192C] bg-[#F7F9FC] hover:bg-slate-100 rounded-lg transition-colors leading-snug"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {msg.role === 'user' ? 'You' : 'Stock Master Assistant'} · {formatTimestamp(msg.timestamp)}
                </span>
                <div
                  className={`max-w-[90%] sm:max-w-[82%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#0B192C] text-white text-sm leading-relaxed'
                      : 'bg-[#F7F9FC] text-slate-800'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <SafeReplyText text={msg.text} />
                  )}
                </div>
              </div>
            ))
          )}
          {busy && (
            <div className="text-xs text-slate-500">Drafting an educational explanation...</div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="p-4 border-t border-slate-200 space-y-2"
        >
          {error && (
            <p role="alert" className="text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor="assistant-input" className="sr-only">
              Ask an investing education question
            </label>
            <textarea
              id="assistant-input"
              rows={2}
              maxLength={1000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(input);
                }
              }}
              placeholder="Ask about a JSE term, financial ratio, ETF, dividend, or portfolio concept..."
              className="flex-1 min-h-[48px] max-h-36 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg resize-y"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 text-sm font-medium text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            For personal financial or tax decisions, consult an FSCA-authorised financial services provider (FSP).
          </p>
        </form>
      </section>
    </div>
  );
}
