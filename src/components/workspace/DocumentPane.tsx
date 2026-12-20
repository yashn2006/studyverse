import { useRef, useState } from 'react';
import { FileText, History, Layers, Loader2, Paperclip, SendHorizonal, X } from 'lucide-react';
import type { WorkspaceSession } from '../../types/workspace';
import { DiagramView } from './DiagramView';
import { extractUploadText } from '../../lib/workspaceFile';

interface DocumentPaneProps {
  session: WorkspaceSession;
  selectedLines: number[];
  onToggleLine: (line: number) => void;
  onRevise: (payload: {
    instruction?: string;
    text?: string;
    sourceName?: string;
    sourceType?: WorkspaceSession['sourceType'];
  }) => Promise<void>;
  revising: boolean;
}

export function DocumentPane({
  session,
  selectedLines,
  onToggleLine,
  onRevise,
  revising,
}: DocumentPaneProps) {
  const [view, setView] = useState<'structured' | 'raw'>('structured');
  const [instruction, setInstruction] = useState('');
  const [replacement, setReplacement] = useState<{
    name: string;
    text: string;
    sourceType: WorkspaceSession['sourceType'];
  } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const selectedSet = new Set(selectedLines);

  const handleFile = async (picked: File | undefined) => {
    if (!picked) return;
    setLocalError(null);
    setExtracting(true);
    try {
      const res = await extractUploadText(picked);
      setReplacement({ name: res.sourceName, text: res.text, sourceType: res.sourceType });
    } catch (err) {
      setLocalError((err as Error).message || 'Could not read this file.');
    } finally {
      setExtracting(false);
    }
  };

  const handleRevise = async () => {
    if (revising || extracting) return;
    const text = instruction.trim();
    if (!text && !replacement) {
      setLocalError('Describe the change you want, or attach a replacement file.');
      return;
    }
    setLocalError(null);
    try {
      await onRevise({
        instruction: text || undefined,
        text: replacement?.text,
        sourceName: replacement?.name,
        sourceType: replacement?.sourceType,
      });
      setInstruction('');
      setReplacement(null);
    } catch (err) {
      setLocalError((err as Error).message || 'Could not revise the document.');
    }
  };

  return (
    <section className="flex h-[78vh] min-h-0 min-w-0 flex-col bg-white/60 lg:h-full">
      {/* Header */}
      <header className="glass flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-display text-[17px] font-bold leading-tight tracking-tight text-[#0F172A]">
              {session.title}
            </h2>
            <span className="rounded-full border border-[#87CEFA]/70 bg-[#87CEFA]/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0369a1]">
              {session.track}
            </span>
            {session.revisionCount > 0 ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-500"
                title="Earlier versions are kept in session history"
              >
                <History className="h-3 w-3" />v{session.revisionCount + 1}
              </span>
            ) : null}
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-400">
            {session.blocks.length} numbered lines
            {session.sourceName ? ` · ${session.sourceName}` : session.sourceType === 'prompt' ? ' · AI roadmap' : ''}
          </p>
        </div>

        <div
          className="inline-flex shrink-0 items-center rounded-full border border-[#E2E8F0] bg-white/90 p-1"
          role="tablist"
          aria-label="Document view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'structured'}
            onClick={() => setView('structured')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
              view === 'structured'
                ? 'bg-[#00BFFF] text-white shadow-sm'
                : 'text-slate-500 hover:text-[#0F172A]'
            }`}
          >
            <Layers className="h-3 w-3" />
            Structured Study
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'raw'}
            onClick={() => setView('raw')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
              view === 'raw'
                ? 'bg-[#00BFFF] text-white shadow-sm'
                : 'text-slate-500 hover:text-[#0F172A]'
            }`}
          >
            <FileText className="h-3 w-3" />
            Raw Source
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
        {view === 'raw' ? (
          session.rawSource ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white/85 p-4 sm:p-5">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Original uploaded or pasted source
              </p>
              <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-6 text-slate-700">
                {session.rawSource}
              </pre>
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white/60 p-6 text-sm text-slate-500">
              No raw source is stored for this session.
            </p>
          )
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {session.roadmap.length > 0 ? (
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Roadmap
                </p>
                <div className="flex gap-2.5 overflow-x-auto pb-2">
                  {session.roadmap.map((step) => (
                    <div
                      key={step.step}
                      className="min-w-[175px] max-w-[230px] shrink-0 rounded-2xl border border-[#E2E8F0] bg-white/85 p-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00BFFF]/12 font-mono text-[10px] font-semibold tabular-nums text-[#0284c7] ring-1 ring-[#87CEFA]/60">
                          {step.step}
                        </span>
                        <p className="line-clamp-2 text-[12px] font-semibold leading-4 text-[#0F172A]">
                          {step.title}
                        </p>
                      </div>
                      {step.detail ? (
                        <p className="mt-2 line-clamp-3 text-[10.5px] leading-4 text-slate-500">
                          {step.detail}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {session.diagrams.length > 0 ? (
              <div className="space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Diagrams
                </p>
                {session.diagrams.map((diagram, i) => (
                  <figure
                    key={`${diagram.title}-${i}`}
                    className="glass rounded-2xl border border-[#E2E8F0] bg-white/80 p-4"
                  >
                    <figcaption className="mb-2 text-[12px] font-semibold text-[#0F172A]">
                      {diagram.title}
                    </figcaption>
                    <DiagramView diagram={diagram} />
                  </figure>
                ))}
              </div>
            ) : null}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Study document
                </p>
                <p className="text-[10px] text-slate-400">Click a line number to tag it for a doubt</p>
              </div>

              {session.blocks.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white/60 p-6 text-sm text-slate-500">
                  This session has no document blocks yet. Use the revision box below to build it.
                </p>
              ) : (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white/85 p-2 sm:p-3">
                  {session.blocks.map((block) => {
                    const active = selectedSet.has(block.line);
                    const kind = block.kind;
                    const rowPad =
                      kind === 'heading'
                        ? block.level === 1
                          ? 'mt-4 first:mt-0'
                          : block.level === 2
                          ? 'mt-4 first:mt-0'
                          : 'mt-3 first:mt-0'
                        : '';
                    return (
                      <div
                        key={`${block.line}-${block.kind}`}
                        className={`group flex items-start gap-2.5 rounded-xl px-1.5 py-1.5 transition-colors sm:gap-3.5 sm:px-2.5 ${
                          active ? 'line-active' : 'hover:bg-[#87CEFA]/10'
                        } ${rowPad}`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleLine(block.line)}
                          aria-pressed={active}
                          aria-label={`Tag line ${block.line} for the Doubt Solver`}
                          title={`Tag line #${block.line}`}
                          className={`line-gutter mt-[3px] w-9 shrink-0 rounded-md py-0.5 text-right font-mono text-[10.5px] tabular-nums transition-colors sm:w-11 ${
                            active
                              ? 'bg-[#40E0D0]/20 font-semibold text-[#0369a1]'
                              : 'text-slate-400 hover:bg-[#87CEFA]/25 hover:text-[#00BFFF]'
                          }`}
                        >
                          #{block.line}
                        </button>

                        <div className="min-w-0 flex-1">
                          {kind === 'heading' ? (
                            <p
                              className={`font-display font-bold tracking-tight text-[#0F172A] ${
                                block.level === 1
                                  ? 'text-[19px] leading-7'
                                  : block.level === 2
                                  ? 'text-[15.5px] leading-6'
                                  : 'text-[13.5px] leading-5'
                              }`}
                            >
                              {block.text}
                            </p>
                          ) : kind === 'code' ? (
                            <pre className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#F7FAFC] px-3 py-2.5 font-mono text-[11.5px] leading-5 text-slate-800">
                              {block.text}
                            </pre>
                          ) : kind === 'list' ? (
                            <p className="flex gap-2 text-[13px] leading-6 text-slate-700">
                              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#40E0D0]" />
                              <span>{block.text}</span>
                            </p>
                          ) : kind === 'note' ? (
                            <p className="rounded-xl border border-[#87CEFA]/60 bg-[#87CEFA]/12 px-3 py-2 text-[12.5px] leading-6 text-slate-700">
                              {block.text}
                            </p>
                          ) : (
                            <p className="text-[13px] leading-6 text-slate-700">{block.text}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-docked revision composer */}
      <div className="border-t border-[#E2E8F0] bg-white/90 px-4 py-3 backdrop-blur-sm sm:px-5">
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.pptx,.ppt,.txt,.md,.docx"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            void handleFile(picked);
          }}
        />
        {replacement ? (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#87CEFA]/70 bg-[#87CEFA]/15 px-2.5 py-1.5">
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#0369a1]" />
            <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[#0F172A]">
              Replacement: {replacement.name}
            </p>
            <button
              type="button"
              onClick={() => setReplacement(null)}
              aria-label="Remove replacement file"
              className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={extracting || revising}
            title="Upload a replacement file"
            aria-label="Upload a replacement file"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-[#87CEFA] hover:bg-[#87CEFA]/10 hover:text-[#0369a1] disabled:opacity-50"
          >
            {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
          </button>
          <input
            value={instruction}
            onChange={(e) => {
              setInstruction(e.target.value);
              if (localError) setLocalError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleRevise();
              }
            }}
            placeholder='Revise this version: e.g. "Make this shorter and add a diagram"'
            className="h-9 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-[#F7FAFC] px-3 text-[12.5px] text-[#0F172A] placeholder:text-slate-400 focus:border-[#00BFFF] focus:outline-none focus:ring-2 focus:ring-[#00BFFF]/15"
            disabled={revising}
          />
          <button
            type="button"
            onClick={() => void handleRevise()}
            disabled={revising || extracting}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#00BFFF] px-3.5 text-[12px] font-semibold text-white shadow-[0_8px_18px_-10px_rgba(0,191,255,0.95)] transition-colors hover:bg-[#00a6e0] disabled:opacity-50"
          >
            {revising ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <SendHorizonal className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{revising ? 'Revising' : 'Revise'}</span>
          </button>
        </div>
        {localError ? <p className="mt-2 text-[11px] leading-4 text-rose-600">{localError}</p> : null}
        {revising ? (
          <p className="mt-2 text-[11px] text-slate-500">
            Rewriting the document. Line numbers will refresh.
          </p>
        ) : null}
      </div>
    </section>
  );
}
