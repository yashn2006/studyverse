import { useCallback, useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Onboarding } from './components/workspace/Onboarding';
import { Sidebar } from './components/workspace/Sidebar';
import { DocumentPane } from './components/workspace/DocumentPane';
import { AssistantPane } from './components/workspace/AssistantPane';
import { workspaceApi } from './lib/workspaceApi';
import type {
  AssistantTab,
  QuizAttemptRecord,
  SessionSummary,
  Track,
  WorkspaceSession,
} from './types/workspace';

const ONBOARDING_KEY = 'learningcurve_onboarded_v1';

function hasOnboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === '1';
  } catch {
    return false;
  }
}

function summaryFromSession(session: WorkspaceSession): SessionSummary {
  return {
    id: session.id,
    title: session.title,
    track: session.track,
    sourceType: session.sourceType,
    lineCount: session.blocks.length,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

export default function App() {
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !hasOnboarded());
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [active, setActive] = useState<WorkspaceSession | null>(null);
  const [track, setTrack] = useState<Track>('System Design');
  const [selectedLines, setSelectedLines] = useState<number[]>([]);
  const [assistantTab, setAssistantTab] = useState<AssistantTab>('doubt');
  const [creating, setCreating] = useState(false);
  const [revising, setRevising] = useState(false);
  const [asking, setAsking] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await workspaceApi.listSessions();
        if (!cancelled) setSessions(list);
      } catch (err) {
        if (!cancelled) setLoadError((err as Error).message || 'Could not load sessions.');
      } finally {
        if (!cancelled) setSessionsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const upsertSummary = useCallback((session: WorkspaceSession) => {
    const summary = summaryFromSession(session);
    setSessions((prev) => [summary, ...prev.filter((s) => s.id !== summary.id)]);
  }, []);

  const handleContinue = () => {
    try {
      localStorage.setItem(ONBOARDING_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setShowOnboarding(false);
  };

  const handleReplayIntro = () => {
    setShowOnboarding(true);
  };

  const handleCreate = async (payload: {
    prompt?: string;
    text?: string;
    sourceName?: string;
    sourceType?: WorkspaceSession['sourceType'];
    track: Track;
  }) => {
    setCreating(true);
    setLoadError(null);
    try {
      const created = await workspaceApi.createSession({
        prompt: payload.prompt,
        track: payload.track,
        rawSource: payload.text,
        sourceName: payload.sourceName,
        sourceType: payload.sourceType,
      });
      const ingested = await workspaceApi.ingest(created.id, {
        text: payload.text,
        prompt: payload.prompt,
        track: payload.track,
        sourceName: payload.sourceName,
        sourceType: payload.sourceType,
      });
      setActive(ingested);
      upsertSummary(ingested);
      setSelectedLines([]);
      setAssistantTab('doubt');
    } finally {
      setCreating(false);
    }
  };

  const handleSelect = async (id: string) => {
    setLoadError(null);
    try {
      const session = await workspaceApi.getSession(id);
      setActive(session);
      setSelectedLines([]);
      setAssistantTab('doubt');
    } catch (err) {
      setLoadError((err as Error).message || 'Could not open this session.');
    }
  };

  const handleDelete = async (id: string) => {
    setLoadError(null);
    try {
      await workspaceApi.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (active?.id === id) {
        setActive(null);
        setSelectedLines([]);
      }
    } catch (err) {
      setLoadError((err as Error).message || 'Could not delete this session.');
    }
  };

  const handleToggleLine = (line: number) => {
    setSelectedLines((prev) =>
      prev.includes(line) ? prev.filter((n) => n !== line) : [...prev, line].sort((a, b) => a - b)
    );
  };

  const handleRemoveLine = (line: number) => {
    setSelectedLines((prev) => prev.filter((n) => n !== line));
  };

  const handleRevise = async (payload: {
    instruction?: string;
    text?: string;
    sourceName?: string;
    sourceType?: WorkspaceSession['sourceType'];
  }) => {
    if (!active) return;
    setRevising(true);
    setLoadError(null);
    try {
      const updated = await workspaceApi.revise(active.id, {
        ...payload,
        track: active.track === 'General' ? undefined : active.track,
      });
      setActive(updated);
      upsertSummary(updated);
      setSelectedLines((prev) => prev.filter((n) => n <= updated.blocks.length));
    } finally {
      setRevising(false);
    }
  };

  const handleAsk = async (question: string) => {
    if (!active) return;
    setAsking(true);
    try {
      const updated = await workspaceApi.askDoubt(active.id, {
        lineNumbers: selectedLines,
        question,
      });
      setActive(updated);
      upsertSummary(updated);
    } finally {
      setAsking(false);
    }
  };

  const handleSubmitQuiz = async (
    answers: Record<string, number>
  ): Promise<QuizAttemptRecord> => {
    if (!active) {
      throw new Error('Open a session first.');
    }
    setSubmittingQuiz(true);
    try {
      const res = await workspaceApi.submitQuiz(active.id, answers);
      setActive(res.session);
      upsertSummary(res.session);
      return res.attempt;
    } finally {
      setSubmittingQuiz(false);
    }
  };

  if (showOnboarding) {
    return <Onboarding onContinue={handleContinue} />;
  }

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#F7FAFC] text-[#0F172A] lg:grid lg:h-screen lg:overflow-hidden ${
        active ? 'lg:grid-cols-[300px_minmax(0,1fr)_420px]' : 'lg:grid-cols-[300px_minmax(0,1fr)]'
      }`}
    >
      <Sidebar
        sessions={sessions}
        activeId={active?.id || null}
        track={track}
        onTrackChange={setTrack}
        onSelect={(id) => void handleSelect(id)}
        onDelete={(id) => void handleDelete(id)}
        onCreate={handleCreate}
        onReplayIntro={handleReplayIntro}
        creating={creating}
        sessionsLoading={sessionsLoading}
      />

      {active ? (
        <>
          <DocumentPane
            key={active.id}
            session={active}
            selectedLines={selectedLines}
            onToggleLine={handleToggleLine}
            onRevise={handleRevise}
            revising={revising}
          />
          <AssistantPane
            key={`${active.id}-assistant`}
            session={active}
            selectedLines={selectedLines}
            onRemoveLine={handleRemoveLine}
            onClearLines={() => setSelectedLines([])}
            activeTab={assistantTab}
            onTabChange={setAssistantTab}
            onAsk={handleAsk}
            onSubmitQuiz={handleSubmitQuiz}
            asking={asking}
            submittingQuiz={submittingQuiz}
          />
        </>
      ) : (
        <main className="flex min-h-[70vh] items-center justify-center bg-[#F7FAFC] px-5 py-10 lg:col-span-2 lg:min-h-0">
          <div className="animate-fade-up w-full max-w-lg rounded-[26px] border border-[#E2E8F0] bg-white/80 p-8 text-center shadow-[0_24px_60px_-42px_rgba(15,23,42,0.25)] backdrop-blur-xl sm:p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#87CEFA]/25 text-[#0284c7] ring-1 ring-[#87CEFA]/60">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-[#0F172A]">
              A calm place to master concepts
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Pick a saved session on the left, or start a new one. Paste notes, attach a PDF or
              slides, or ask for a roadmap in System Design, DevOps, C++, or Java.
            </p>
            <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-[#F7FAFC] px-4 py-3 text-left">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Example prompt
              </p>
              <p className="mt-1.5 font-mono text-[11.5px] leading-5 text-slate-600">
                I want to study System Design, give me a proper roadmap with notes
              </p>
            </div>
            <p className="mt-5 text-[10.5px] leading-4 text-slate-400">
              Your document, doubt thread, quiz attempts, and practice bank open here after you
              choose or create a session.
            </p>
          </div>
        </main>
      )}

      {loadError ? (
        <div
          role="alert"
          className="fixed left-1/2 top-4 z-50 flex max-w-[92vw] -translate-x-1/2 items-start gap-2 rounded-2xl border border-rose-200 bg-white px-4 py-2.5 text-[12px] text-rose-700 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.35)]"
        >
          <span className="min-w-0 flex-1">{loadError}</span>
          <button
            type="button"
            onClick={() => setLoadError(null)}
            aria-label="Dismiss error"
            className="rounded-md p-0.5 text-rose-400 hover:bg-rose-50 hover:text-rose-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
