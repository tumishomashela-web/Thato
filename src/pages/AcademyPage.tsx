import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Printer,
  RotateCcw,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  db,
  extractFriendlyFirestoreMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import type { AcademyLesson, AcademyProgress } from '../types/domain';
import { SafeImage, StockMasterLogo } from '../components/Brand';
import { formatTimestamp } from '../utils/finance';

type LevelFilter = 'All' | 'Beginner' | 'Intermediate' | 'Advanced';

interface CustomLessonDoc {
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  body: string;
  readMinutes: number;
  published: boolean;
}

const LEVELS: LevelFilter[] = ['All', 'Beginner', 'Intermediate', 'Advanced'];
const CORE_LESSON_IDS = new Set(ACADEMY_CURRICULUM.map((l) => l.id));

function generateCertificateCode(uid: string): string {
  const year = new Date().getUTCFullYear();
  const tail = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'MEMBER';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `SMSA-${year}-${tail}-${rand}`.slice(0, 48);
}

function emptyProgress(ownerId: string): AcademyProgress {
  return {
    ownerId,
    completedLessonIds: [],
    quizScores: {},
    certificateIssuedAt: '',
    certificateId: '',
  };
}

export function AcademyPage() {
  const { user, profile, authReady, emailVerified, openAuthModal, showToast } = useApp();

  const [levelFilter, setLevelFilter] = useState<LevelFilter>('All');
  const [customLessons, setCustomLessons] = useState<AcademyLesson[]>([]);
  const [progress, setProgress] = useState<AcademyProgress>(() => emptyProgress('guest'));
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [saving, setSaving] = useState(false);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [showCertificateView, setShowCertificateView] = useState(false);

  const loadCustomLessons = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'academyCustomLessons'),
        where('published', '==', true),
        limit(50),
      );
      const snap = await getDocs(q);
      const mapped: AcademyLesson[] = snap.docs.map((d, idx) => {
        const data = d.data() as CustomLessonDoc;
        const paragraphs = data.body
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
        return {
          id: `custom-${d.id}`,
          order: ACADEMY_CURRICULUM.length + idx + 1,
          title: data.title,
          level: data.level,
          readMinutes: data.readMinutes,
          summary: data.summary,
          sections: [
            {
              heading: 'Lesson overview',
              paragraphs: paragraphs.length > 0 ? paragraphs : [data.body],
            },
          ],
          keyTakeaways: [data.summary],
          saGlossary: {
            term: 'Educational supplement',
            definition:
              'Published by the Stock Master SA editorial team for learning purposes only—never personalised financial advice.',
          },
          quiz: [],
          isCustom: true,
        };
      });
      setCustomLessons(mapped);
    } catch {
      setCustomLessons([]);
    }
  }, []);

  const loadProgress = useCallback(async () => {
    if (!user) {
      setProgress(emptyProgress('guest'));
      return;
    }
    setLoadingProgress(true);
    try {
      const snap = await getDoc(doc(db, 'academyProgress', user.uid));
      if (snap.exists()) {
        const data = snap.data() as AcademyProgress;
        setProgress({
          ownerId: user.uid,
          completedLessonIds: Array.isArray(data.completedLessonIds) ? data.completedLessonIds : [],
          quizScores: data.quizScores && typeof data.quizScores === 'object' ? data.quizScores : {},
          certificateIssuedAt: typeof data.certificateIssuedAt === 'string' ? data.certificateIssuedAt : '',
          certificateId: typeof data.certificateId === 'string' ? data.certificateId : '',
        });
      } else {
        setProgress(emptyProgress(user.uid));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `academyProgress/${user.uid}`);
    } finally {
      setLoadingProgress(false);
    }
  }, [user]);

  useEffect(() => {
    void loadCustomLessons();
  }, [loadCustomLessons]);

  useEffect(() => {
    if (authReady) void loadProgress();
  }, [authReady, loadProgress]);

  const allLessons = useMemo(
    () => [...ACADEMY_CURRICULUM, ...customLessons],
    [customLessons],
  );

  const filteredLessons = useMemo(() => {
    if (levelFilter === 'All') return allLessons;
    return allLessons.filter((l) => l.level === levelFilter);
  }, [allLessons, levelFilter]);

  const activeLesson = useMemo(
    () => allLessons.find((l) => l.id === activeLessonId) ?? null,
    [allLessons, activeLessonId],
  );

  const completedCoreCount = useMemo(
    () => progress.completedLessonIds.filter((id) => CORE_LESSON_IDS.has(id)).length,
    [progress.completedLessonIds],
  );
  const totalCoreCount = ACADEMY_CURRICULUM.length;
  const completionPct = Math.round((completedCoreCount / totalCoreCount) * 100);
  const quizzesPassed = useMemo(
    () => Object.values(progress.quizScores).filter((score) => score >= 67).length,
    [progress.quizScores],
  );
  const eligibleForCertificate = completedCoreCount >= totalCoreCount;

  const persistProgress = useCallback(
    async (next: AcademyProgress, successMessage?: string) => {
      if (!user) {
        setProgress(next);
        showToast('Sign in to save your Stock Academy progress across sessions.', 'info');
        return;
      }
      if (!emailVerified) {
        showToast('Please verify your email address before saving academy progress.', 'info');
        return;
      }
      setSaving(true);
      try {
        const cleanCompleted = Array.from(new Set(next.completedLessonIds)).slice(0, 50);
        const cleanScores: Record<string, number> = {};
        for (const [k, v] of Object.entries(next.quizScores).slice(0, 50)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            cleanScores[k.slice(0, 64)] = Math.max(0, Math.min(100, Math.round(v)));
          }
        }
        const payload = {
          ownerId: user.uid,
          completedLessonIds: cleanCompleted,
          quizScores: cleanScores,
          certificateIssuedAt: next.certificateIssuedAt.slice(0, 40),
          certificateId: next.certificateId.slice(0, 48),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'academyProgress', user.uid), payload);
        setProgress({
          ownerId: user.uid,
          completedLessonIds: cleanCompleted,
          quizScores: cleanScores,
          certificateIssuedAt: payload.certificateIssuedAt,
          certificateId: payload.certificateId,
        });
        if (successMessage) showToast(successMessage, 'success');
      } catch (err) {
        showToast(extractFriendlyFirestoreMessage(err), 'error');
        handleFirestoreError(err, OperationType.WRITE, `academyProgress/${user.uid}`);
      } finally {
        setSaving(false);
      }
    },
    [emailVerified, showToast, user],
  );

  function openLesson(id: string) {
    setActiveLessonId(id);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setShowCertificateView(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function handleToggleComplete(lessonId: string) {
    const isDone = progress.completedLessonIds.includes(lessonId);
    const completedLessonIds = isDone
      ? progress.completedLessonIds.filter((id) => id !== lessonId)
      : [...progress.completedLessonIds, lessonId];
    await persistProgress(
      { ...progress, completedLessonIds },
      isDone ? 'Lesson marked as incomplete.' : 'Lesson marked complete.',
    );
  }

  async function handleSubmitQuiz(lesson: AcademyLesson) {
    if (lesson.quiz.length === 0) return;
    let correct = 0;
    lesson.quiz.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) correct += 1;
    });
    const pct = Math.round((correct / lesson.quiz.length) * 100);
    setQuizSubmitted(true);
    const prevBest = progress.quizScores[lesson.id] ?? 0;
    const nextScores = { ...progress.quizScores, [lesson.id]: Math.max(prevBest, pct) };
    const shouldAutoComplete = pct >= 67 && !progress.completedLessonIds.includes(lesson.id);
    const nextCompleted = shouldAutoComplete
      ? [...progress.completedLessonIds, lesson.id]
      : progress.completedLessonIds;
    await persistProgress(
      { ...progress, quizScores: nextScores, completedLessonIds: nextCompleted },
      shouldAutoComplete
        ? `Quiz completed (${correct}/${lesson.quiz.length}). Lesson marked complete.`
        : `Quiz completed: ${correct}/${lesson.quiz.length} (${pct}%).`,
    );
  }

  async function handleIssueCertificate() {
    if (!user) {
      openAuthModal('register');
      return;
    }
    if (!emailVerified) {
      showToast('Please verify your email address before issuing your certificate.', 'info');
      return;
    }
    if (!eligibleForCertificate) {
      showToast(`Complete all ${totalCoreCount} core lessons first (${completedCoreCount}/${totalCoreCount} done).`, 'info');
      return;
    }
    if (progress.certificateId) {
      setShowCertificateView(true);
      setActiveLessonId(null);
      return;
    }
    const next: AcademyProgress = {
      ...progress,
      certificateId: generateCertificateCode(user.uid),
      certificateIssuedAt: new Date().toISOString(),
    };
    await persistProgress(next, 'Educational certificate of completion issued.');
    setShowCertificateView(true);
    setActiveLessonId(null);
  }

  const recipientName = profile?.displayName || user?.displayName || user?.email || 'Stock Master SA Learner';

  if (showCertificateView && progress.certificateId) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => setShowCertificateView(false)}
            className="inline-flex items-center gap-2 min-h-[44px] px-3 py-2 text-sm font-medium text-[#0B192C] hover:bg-slate-100 rounded-lg whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Stock Academy</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] rounded-lg whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </button>
        </div>

        <section className="print-only-certificate max-w-3xl mx-auto bg-white border-2 border-[#0B192C] rounded-xl p-8 sm:p-14 text-center">
          <div className="border-t-2 border-b-2 border-[#D4A63B] py-10 px-4 sm:px-8 space-y-6">
            <div className="flex justify-center">
              <StockMasterLogo size={30} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9A6F14]">
              Educational Certificate of Completion
            </p>
            <div className="space-y-2">
              <p className="text-sm text-slate-600">This certifies that</p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#0B192C] tracking-tight">
                {recipientName}
              </h1>
            </div>
            <p className="text-sm sm:text-base text-slate-700 max-w-xl mx-auto leading-relaxed">
              has completed all {totalCoreCount} core curriculum modules of the{' '}
              <strong className="font-semibold text-[#0B192C]">Stock Master SA — Stock Academy</strong>,
              covering South African equity fundamentals, the JSE, dividends, ETFs, financial statement literacy,
              diversification, scam awareness, and brokerage costs.
            </p>

            <div className="pt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-slate-200 text-xs text-slate-600">
              <div>
                <p className="text-slate-500">Issued on</p>
                <p className="mt-1 font-mono font-medium text-[#0B192C] tabular-nums">
                  {formatTimestamp(progress.certificateIssuedAt)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Certificate ID</p>
                <p className="mt-1 font-mono font-medium text-[#0B192C] tabular-nums">
                  {progress.certificateId}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Issued by</p>
                <p className="mt-1 font-semibold text-[#0B192C]">Built By Tumi Digital</p>
              </div>
            </div>

            <p className="pt-4 text-[11px] text-slate-500 max-w-lg mx-auto leading-relaxed">
              Disclosure: This is an educational certificate of completion only. It is not an accredited tertiary qualification,
              not an FSCA financial services licence, and does not authorise the holder to provide financial advice or execute trades.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (activeLesson) {
    const lessonIndex = allLessons.findIndex((l) => l.id === activeLesson.id);
    const prevLesson = lessonIndex > 0 ? allLessons[lessonIndex - 1] : null;
    const nextLesson = lessonIndex >= 0 && lessonIndex < allLessons.length - 1 ? allLessons[lessonIndex + 1] : null;
    const isCompleted = progress.completedLessonIds.includes(activeLesson.id);
    const bestScore = progress.quizScores[activeLesson.id];
    const allAnswered = activeLesson.quiz.every((_, idx) => selectedAnswers[idx] !== undefined);

    return (
      <div className="space-y-6 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="inline-flex items-center gap-2 min-h-[44px] px-3 py-2 text-sm font-medium text-[#0B192C] hover:bg-slate-100 rounded-lg whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>All lessons</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleToggleComplete(activeLesson.id)}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 ${
              isCompleted
                ? 'bg-emerald-50 text-[#047857] border border-emerald-200 hover:bg-emerald-100'
                : 'bg-[#047857] text-white hover:bg-[#065F46]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{isCompleted ? 'Completed' : 'Mark lesson complete'}</span>
          </button>
        </div>

        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 space-y-8">
          <header className="space-y-3 pb-6 border-b border-slate-200">
            <p className="text-xs font-medium text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-[#9A6F14] font-semibold tabular-nums">
                Lesson {String(activeLesson.order).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeLesson.level}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {activeLesson.readMinutes} min read
              </span>
              {activeLesson.isCustom && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Supplementary</span>
                </>
              )}
              {bestScore !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#047857] font-mono tabular-nums">Best quiz {bestScore}%</span>
                </>
              )}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight leading-tight">
              {activeLesson.title}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">{activeLesson.summary}</p>
          </header>

          <div className="space-y-7">
            {activeLesson.sections.map((section, idx) => (
              <section key={idx} className="space-y-3">
                <h2 className="text-lg font-bold text-[#0B192C] tracking-tight">{section.heading}</h2>
                {section.paragraphs.map((para, pIdx) => (
                  <p key={pIdx} className="text-sm sm:text-[15px] text-slate-700 leading-7">
                    {para}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <section className="bg-[#F7F9FC] rounded-lg p-5 sm:p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#0B192C] uppercase tracking-wide">Key takeaways</h2>
            <ul className="space-y-2 text-sm text-slate-700 leading-relaxed list-disc pl-5">
              {activeLesson.keyTakeaways.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="bg-[#0B192C] text-white rounded-lg p-5 sm:p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4A63B]">
              South African market term
            </p>
            <h3 className="text-base font-bold">{activeLesson.saGlossary.term}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{activeLesson.saGlossary.definition}</p>
          </section>

          {activeLesson.quiz.length > 0 && (
            <section className="pt-6 border-t border-slate-200 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#0B192C]">Knowledge check</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Score at least 2 out of {activeLesson.quiz.length} to complete this lesson automatically.
                  </p>
                </div>
                {quizSubmitted && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAnswers({});
                      setQuizSubmitted(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B192C] border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retake quiz</span>
                  </button>
                )}
              </div>

              <div className="space-y-6">
                {activeLesson.quiz.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  return (
                    <fieldset key={qIdx} className="space-y-2.5">
                      <legend className="text-sm font-semibold text-[#0B192C] leading-snug">
                        {qIdx + 1}. {q.question}
                      </legend>
                      <div className="space-y-2">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = chosen === oIdx;
                          const isCorrect = oIdx === q.correctIndex;
                          let rowStyle = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                          if (quizSubmitted) {
                            if (isCorrect) {
                              rowStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                            } else if (isSelected && !isCorrect) {
                              rowStyle = 'border-red-400 bg-red-50 text-red-950';
                            }
                          } else if (isSelected) {
                            rowStyle = 'border-[#0B192C] bg-slate-50 text-[#0B192C]';
                          }
                          return (
                            <label
                              key={oIdx}
                              className={`flex items-start gap-3 px-3.5 py-3 min-h-[44px] border rounded-lg cursor-pointer text-sm transition-colors ${rowStyle}`}
                            >
                              <input
                                type="radio"
                                name={`quiz-${activeLesson.id}-${qIdx}`}
                                checked={isSelected}
                                disabled={quizSubmitted}
                                onChange={() =>
                                  setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                }
                                className="mt-1 shrink-0 accent-[#047857]"
                              />
                              <span className="leading-relaxed">{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-xs text-slate-600 leading-relaxed pt-1">
                          <strong className="font-semibold text-[#0B192C]">Explanation:</strong>{' '}
                          {q.explanation}
                        </p>
                      )}
                    </fieldset>
                  );
                })}
              </div>

              {!quizSubmitted && (
                <button
                  type="button"
                  disabled={!allAnswered || saving}
                  onClick={() => void handleSubmitQuiz(activeLesson)}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#0B192C] hover:bg-[#10243E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Check answers'}
                </button>
              )}
            </section>
          )}

          <p className="pt-4 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
            Educational notice: Investing in shares carries risk, including the possible loss of capital. Stock Master SA never promises guaranteed returns.
          </p>
        </article>

        <nav className="flex items-center justify-between gap-4" aria-label="Lesson navigation">
          {prevLesson ? (
            <button
              type="button"
              onClick={() => openLesson(prevLesson.id)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-[#0B192C] bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[180px] sm:max-w-xs">{prevLesson.title}</span>
            </button>
          ) : (
            <span />
          )}
          {nextLesson ? (
            <button
              type="button"
              onClick={() => openLesson(nextLesson.id)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#10243E]"
            >
              <span className="truncate max-w-[180px] sm:max-w-xs">{nextLesson.title}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveLessonId(null)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#047857] rounded-lg hover:bg-[#065F46] whitespace-nowrap"
            >
              <span>Return to curriculum</span>
            </button>
          )}
        </nav>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="bg-[#0B192C] text-white rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4A63B]">
              Stock Academy · Free curriculum
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              Learn South African investing with clear, grounded lessons
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Twelve structured modules from Beginner to Advanced covering JSE mechanics, dividends, ETFs, financial statements,
              scam protection, and brokerage fees. Investing carries risk and returns are never guaranteed.
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#1B3556]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span className="font-mono tabular-nums">
                {loadingProgress
                  ? 'Loading progress...'
                  : `${completedCoreCount} of ${totalCoreCount} core lessons completed (${completionPct}%)`}
              </span>
              <span className="font-mono tabular-nums">{quizzesPassed} quizzes passed</span>
            </div>
            <div className="h-2 w-full bg-[#1B3556] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            {!user && (
              <p className="text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="text-[#D4A63B] underline underline-offset-2 hover:text-white font-medium"
                >
                  Create a free account or sign in
                </button>{' '}
                to save your lesson progress, quiz scores, and earn your educational certificate of completion.
              </p>
            )}
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[220px]">
          <SafeImage
            src="/src/assets/images/academy_study_desk_1797583383143.jpg"
            alt="Navy linen notebook and brass fountain pen on a calm study desk"
            className="w-full h-full object-cover"
            fallbackTitle="Stock Master SA Academy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B192C]/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0B192C]/50 lg:to-transparent" />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter lessons by level">
            {LEVELS.map((lvl) => {
              const active = levelFilter === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLevelFilter(lvl)}
                  className={`min-h-[40px] px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#0B192C] text-[#0B192C]'
                      : 'border-transparent text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            Showing {filteredLessons.length} {filteredLessons.length === 1 ? 'lesson' : 'lessons'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLessons.map((lesson) => {
            const done = progress.completedLessonIds.includes(lesson.id);
            const score = progress.quizScores[lesson.id];
            return (
              <article
                key={lesson.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-[#9A6F14] tabular-nums">
                      {String(lesson.order).padStart(2, '0')} · {lesson.level}
                    </span>
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-[#047857] font-medium whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Done
                      </span>
                    ) : (
                      <span className="font-mono tabular-nums text-slate-500">{lesson.readMinutes} min</span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-[#0B192C] leading-snug">{lesson.title}</h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{lesson.summary}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {lesson.quiz.length > 0
                      ? score !== undefined
                        ? `Quiz best: ${score}%`
                        : `${lesson.quiz.length}-question quiz`
                      : 'Reading guide'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openLesson(lesson.id)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:text-[#047857] whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{done ? 'Review' : 'Start lesson'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-[#9A6F14]">
            <Award className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0B192C]">Educational Certificate of Completion</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            {progress.certificateId
              ? `Issued to ${recipientName} with ID ${progress.certificateId}. Open the printable view to save a PDF copy.`
              : `Complete all ${totalCoreCount} core lessons (${completedCoreCount}/${totalCoreCount} completed) to unlock a printable educational certificate issued by Built By Tumi Digital. This is for personal education only and is not a financial adviser licence.`}
          </p>
        </div>
        <div className="shrink-0">
          <button
            type="button"
            disabled={saving || (Boolean(user) && !eligibleForCertificate && !progress.certificateId)}
            onClick={() => void handleIssueCertificate()}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 bg-[#0B192C] text-white hover:bg-[#10243E]"
          >
            {progress.certificateId
              ? 'View certificate'
              : !user
                ? 'Sign in to track'
                : eligibleForCertificate
                  ? 'Issue certificate'
                  : `${totalCoreCount - completedCoreCount} lessons remaining`}
          </button>
        </div>
      </section>
    </div>
  );
}
