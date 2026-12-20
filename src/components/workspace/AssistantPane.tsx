import { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageCircleQuestion,
  RotateCcw,
  Send,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AssistantTab,
  QuizAttemptRecord,
  WorkspaceSession,
} from '../../types/workspace';

interface AssistantPaneProps {
  session: WorkspaceSession;
  selectedLines: number[];
  onRemoveLine: (line: number) => void;
  onClearLines: () => void;
  activeTab: AssistantTab;
  onTabChange: (tab: AssistantTab) => void;
  onAsk: (question: string) => Promise<void>;
  onSubmitQuiz: (answers: Record<string, number>) => Promise<QuizAttemptRecord>;
  asking: boolean;
  submittingQuiz: boolean;
}

const TABS: Array<{ id: AssistantTab; label: string; icon: typeof MessageCircleQuestion }> = [
  { id: 'doubt', label: 'Doubt Solver', icon: MessageCircleQuestion },
  { id: 'mcqs', label: 'MCQs (5+)', icon: ListChecks },
  { id: 'bank', label: 'Competitive & Interview', icon: Briefcase },
];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function AssistantPane({
  session,
  selectedLines,
  onRemoveLine,
  onClearLines,
  activeTab,
  onTabChange,
  onAsk,
  onSubmitQuiz,
  asking,
  submittingQuiz,
}: AssistantPaneProps) {
  // Doubt composer
  const [question, setQuestion] = useState('');
  const [doubtError, setDoubtError] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [resultAttemptId, setResultAttemptId] = useState<string | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const quizSig = session.mcqs.map((q) => q.id).join('|');

  useEffect(() => {
    setAnswers({});
    setResultAttemptId(null);
    setQuizError(null);
    setQuestion('');
    setDoubtError(null);
  }, [session.id, quizSig]);

  useEffect(() => {
    if (activeTab === 'doubt' && threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [session.doubts.length, activeTab]);

  const resultAttempt: QuizAttemptRecord | null = resultAttemptId
    ? session.attempts.find((a) => a.id === resultAttemptId) || null
    : null;
  const isGraded = Boolean(resultAttempt);
  const answeredCount = session.mcqs.filter((q) => answers[q.id] !== undefined).length;

  const handleAsk = async () => {
    if (asking) return;
    const text = question.trim();
    if (text.length < 2) {
      setDoubtError('Type a question for the tagged lines.');
      return;
    }
    setDoubtError(null);
    try {
      await onAsk(text);
      setQuestion('');
    } catch (err) {
      setDoubtError((err as Error).message || 'Could not answer right now. Please try again.');
    }
  };

  const handleSubmitQuiz = async () => {
    if (submittingQuiz || isGraded) return;
    if (session.mcqs.length === 0) return;
    if (answeredCount < session.mcqs.length) {
      setQuizError(`Answer all ${session.mcqs.length} questions before you submit.`);
      return;
    }
    setQuizError(null);
    try {
      const attempt = await onSubmitQuiz(answers);
      setResultAttemptId(attempt.id);
    } catch (err) {
      setQuizError((err as Error).message || 'Could not grade the quiz. Please try again.');
    }
  };

  const resetQuiz = () => {
    setAnswers({});
    setResultAttemptId(null);
    setQuizError(null);
  };

  return (
    <aside className="flex h-[82vh] min-h-0 min-w-0 flex-col border-t border-[#E2E8F0] bg-white/70 backdrop-blur-xl lg:h-full lg:border-l lg:border-t-0">
      {/* Tabs */}
      <div className="border-b border-[#E2E8F0] px-3 pt-3">
        <div
          role="tablist"
          aria-label="Study assistant"
          className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white/90 p-1"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`flex flex-1 items-center justify-center gap-1 rounded-full px-1.5 py-1.5 text-[10.5px] font-semibold leading-none transition-colors ${
                  active
                    ? 'bg-[#00BFFF] text-white shadow-[0_6px_16px_-10px_rgba(0,191,255,0.95)]'
                    : 'text-slate-500 hover:bg-[#87CEFA]/15 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Line context chips */}
        <div className="min-h-[38px] py-2">
          {selectedLines.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedLines.map((line) => (
                <span
                  key={line}
                  className="inline-flex items-center gap-1 rounded-full border border-[#87CEFA]/80 bg-[#87CEFA]/20 px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#0369a1]"
                >
                  [Line #{line}]
                  <button
                    type="button"
                    onClick={() => onRemoveLine(line)}
                    aria-label={`Remove line ${line} context`}
                    className="rounded-full p-0.5 text-[#0369a1]/70 transition-colors hover:bg-white hover:text-[#0F172A]"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={onClearLines}
                className="ml-0.5 text-[10.5px] font-medium text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline"
              >
                Clear
              </button>
            </div>
          ) : (
            <p className="px-1 text-[10.5px] text-slate-400">
              No line tagged. Click a line number in the document to attach context.
            </p>
          )}
        </div>
      </div>

      {/* ---------------- Doubt Solver ---------------- */}
      {activeTab === 'doubt' ? (
        <>
          <div ref={threadRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {session.doubts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white/60 p-5 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[#87CEFA]/20 text-[#0284c7]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <p className="mt-3 text-[13px] font-semibold text-[#0F172A]">
                  Ask about any tagged line
                </p>
                <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">
                  Tag line #40 or any other line. Then ask a question. The answer uses the tagged
                  lines and their neighbors.
                </p>
              </div>
            ) : (
              session.doubts.map((entry) =>
                entry.role === 'user' ? (
                  <div key={entry.id} className="flex flex-col items-end">
                    <div className="max-w-[90%] rounded-2xl rounded-br-md bg-[#00BFFF] px-3.5 py-2.5 text-[12.5px] leading-5 text-white shadow-[0_10px_24px_-16px_rgba(0,191,255,0.95)]">
                      {entry.lineNumbers.length > 0 ? (
                        <div className="mb-1 flex flex-wrap gap-1">
                          {entry.lineNumbers.map((n) => (
                            <span
                              key={n}
                              className="rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums"
                            >
                              Line #{n}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {entry.text}
                    </div>
                    <span className="mt-1 pr-1 text-[9.5px] text-slate-400">
                      {formatTime(entry.createdAt)}
                    </span>
                  </div>
                ) : (
                  <div key={entry.id} className="flex flex-col items-start">
                    <div className="max-w-[95%] whitespace-pre-wrap rounded-2xl rounded-bl-md border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[12.5px] leading-5 text-slate-700">
                      {entry.text}
                    </div>
                    <span className="mt-1 pl-1 text-[9.5px] text-slate-400">
                      Assistant · {formatTime(entry.createdAt)}
                    </span>
                  </div>
                )
              )
            )}
            {asking ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white/80 px-3.5 py-2.5 text-[11.5px] text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking about the tagged lines...
              </div>
            ) : null}
          </div>

          <div className="border-t border-[#E2E8F0] bg-white/90 p-3">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F7FAFC] p-2 focus-within:border-[#00BFFF] focus-within:ring-2 focus-within:ring-[#00BFFF]/15">
              <textarea
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (doubtError) setDoubtError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleAsk();
                  }
                }}
                rows={2}
                placeholder={
                  selectedLines.length > 0
                    ? `Ask about line #${selectedLines[0]}...`
                    : 'Ask a question about this topic...'
                }
                className="w-full resize-none bg-transparent px-1.5 pt-1 text-[12.5px] leading-5 text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
                disabled={asking}
              />
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="pl-1 text-[10px] text-slate-400">
                  {selectedLines.length > 0
                    ? `${selectedLines.length} line${selectedLines.length > 1 ? 's' : ''} attached`
                    : 'Tip: tag a line first'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleAsk()}
                  disabled={asking}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#00BFFF] px-3.5 text-[11.5px] font-semibold text-white shadow-[0_8px_18px_-10px_rgba(0,191,255,0.95)] transition-colors hover:bg-[#00a6e0] disabled:opacity-50"
                >
                  {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Ask
                </button>
              </div>
            </div>
            {doubtError ? (
              <p className="mt-2 text-[11px] leading-4 text-rose-600">{doubtError}</p>
            ) : null}
            <p className="mt-2 text-center text-[9.5px] leading-4 text-slate-400">
              Outputs may contain errors; verify critical details.
            </p>
          </div>
        </>
      ) : null}

      {/* ---------------- MCQs ---------------- */}
      {activeTab === 'mcqs' ? (
        <>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {resultAttempt ? (
              <div className="rounded-2xl border border-[#40E0D0]/70 bg-[#40E0D0]/10 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
                      Quiz result
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#0F172A]">
                      {resultAttempt.score}/{resultAttempt.total}
                      <span className="ml-2 text-sm font-semibold text-slate-500">
                        {resultAttempt.percentage}%
                      </span>
                    </p>
                  </div>
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                      resultAttempt.percentage >= 60
                        ? 'bg-[#40E0D0]/25 text-[#0f766e]'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {resultAttempt.percentage >= 60 ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <XCircle className="h-5 w-5" />
                    )}
                  </span>
                </div>
                <p className="mt-2 text-[11.5px] leading-5 text-slate-600">
                  Correct answers and explanations are shown under each question.
                </p>
              </div>
            ) : null}

            {session.mcqs.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white/60 p-5 text-center text-[12px] text-slate-500">
                No MCQs are ready for this session yet. Revise the document to generate them.
              </p>
            ) : (
              session.mcqs.map((q, qIndex) => (
                <article
                  key={q.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white/90 p-3.5"
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#87CEFA]/25 font-mono text-[10px] font-semibold tabular-nums text-[#0369a1]">
                      {qIndex + 1}
                    </span>
                    <p className="text-[12.5px] font-semibold leading-5 text-[#0F172A]">{q.question}</p>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {q.options.map((option, optIndex) => {
                      const chosen = answers[q.id] === optIndex;
                      const isCorrect = optIndex === q.correctIndex;
                      let cls =
                        'border-[#E2E8F0] bg-white text-slate-700 hover:border-[#87CEFA] hover:bg-[#87CEFA]/10';
                      if (isGraded) {
                        if (isCorrect) {
                          cls = 'border-[#40E0D0] bg-[#40E0D0]/12 text-[#0F172A]';
                        } else if (chosen) {
                          cls = 'border-rose-300 bg-rose-50 text-rose-800';
                        } else {
                          cls = 'border-[#E2E8F0] bg-white text-slate-400';
                        }
                      } else if (chosen) {
                        cls = 'border-[#00BFFF] bg-[#00BFFF]/10 text-[#0F172A]';
                      }
                      return (
                        <button
                          key={`${q.id}-${optIndex}`}
                          type="button"
                          disabled={isGraded}
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIndex }))
                          }
                          className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left text-[11.5px] leading-5 transition-colors disabled:cursor-default ${cls}`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold ${
                              chosen || (isGraded && isCorrect)
                                ? 'border-transparent bg-[#00BFFF] text-white'
                                : 'border-[#E2E8F0] text-slate-400'
                            }`}
                          >
                            {String.fromCharCode(65 + optIndex)}
                          </span>
                          <span className="min-w-0 flex-1">{option}</span>
                        </button>
                      );
                    })}
                  </div>
                  {isGraded ? (
                    <p className="mt-2.5 rounded-xl border border-[#E2E8F0] bg-[#F7FAFC] px-2.5 py-2 text-[11px] leading-5 text-slate-600">
                      <span className="font-semibold text-slate-700">Why: </span>
                      {q.explanation}
                    </p>
                  ) : null}
                </article>
              ))
            )}

            {session.attempts.length > 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white/70 p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Attempt history
                </p>
                <ul className="mt-2 space-y-1">
                  {session.attempts.slice(0, 5).map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between text-[11px] text-slate-500"
                    >
                      <span className="tabular-nums">
                        {a.score}/{a.total} correct · {a.percentage}%
                      </span>
                      <span className="text-[10px] text-slate-400">{formatDate(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="border-t border-[#E2E8F0] bg-white/90 p-3">
            {quizError ? (
              <p className="mb-2 text-[11px] leading-4 text-rose-600">{quizError}</p>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] tabular-nums text-slate-500">
                {answeredCount} of {session.mcqs.length} answered
              </p>
              {isGraded ? (
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 text-[12px] font-semibold text-slate-600 transition-colors hover:border-[#87CEFA] hover:bg-[#87CEFA]/10 hover:text-[#0F172A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Try again
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSubmitQuiz()}
                  disabled={submittingQuiz || session.mcqs.length === 0}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#00BFFF] px-4 text-[12px] font-semibold text-white shadow-[0_8px_18px_-10px_rgba(0,191,255,0.95)] transition-colors hover:bg-[#00a6e0] disabled:opacity-50"
                >
                  {submittingQuiz ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Submit answers
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[9.5px] leading-4 text-slate-400">
              Outputs may contain errors; verify critical details.
            </p>
          </div>
        </>
      ) : null}

      {/* ---------------- Competitive & Interview ---------------- */}
      {activeTab === 'bank' ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {session.bank.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white/60 p-5 text-center text-[12px] text-slate-500">
              No practice questions are ready yet. Revise the document to generate them.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] leading-5 text-slate-500">
                Practice prompts tied to <span className="font-semibold text-slate-700">{session.track}</span>.
                Open the hint first, then compare your answer.
              </p>
              {session.bank.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white/90 p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide ${
                        item.kind === 'competitive'
                          ? 'bg-[#40E0D0]/20 text-[#0f766e]'
                          : 'bg-[#87CEFA]/25 text-[#0369a1]'
                      }`}
                    >
                      {item.kind === 'competitive' ? 'Competitive' : 'Interview'}
                    </span>
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F7FAFC] px-2 py-0.5 text-[9.5px] font-medium capitalize text-slate-500">
                      {item.difficulty}
                    </span>
                    {item.lineRef ? (
                      <span className="font-mono text-[9.5px] tabular-nums text-slate-400">
                        Line #{item.lineRef}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-2 text-[13px] font-semibold leading-5 text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[12px] leading-5 text-slate-600">{item.prompt}</p>

                  <details className="group mt-2.5 rounded-xl border border-[#E2E8F0] bg-[#F7FAFC] px-3 py-2">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-semibold text-[#0369a1]">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Hint
                      <span className="ml-auto text-slate-400 transition-transform group-open:rotate-90">
                        ›
                      </span>
                    </summary>
                    <p className="mt-1.5 text-[11.5px] leading-5 text-slate-600">{item.hint}</p>
                  </details>

                  <details className="group mt-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-semibold text-[#0f766e]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Model answer
                      <span className="ml-auto text-slate-400 transition-transform group-open:rotate-90">
                        ›
                      </span>
                    </summary>
                    <p className="mt-1.5 whitespace-pre-wrap text-[11.5px] leading-5 text-slate-600">
                      {item.modelAnswer}
                    </p>
                  </details>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </aside>
  );
}
