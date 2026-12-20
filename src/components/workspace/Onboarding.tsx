import { ArrowRight, Coffee, Server, ShieldAlert, Terminal, Waypoints } from 'lucide-react';

interface OnboardingProps {
  onContinue: () => void;
}

const TRACK_CARDS = [
  {
    name: 'System Design',
    icon: Waypoints,
    line: 'Scaling, caching, queues, and trade-offs.',
  },
  {
    name: 'DevOps',
    icon: Server,
    line: 'Pipelines, containers, deploy, and observe.',
  },
  {
    name: 'C++',
    icon: Terminal,
    line: 'Memory, RAII, smart pointers, and STL.',
  },
  {
    name: 'Java',
    icon: Coffee,
    line: 'JVM, OOP, collections, exceptions, and threads.',
  },
];

export function Onboarding({ onContinue }: OnboardingProps) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#F7FAFC]">
      {/* Soft light accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-24 h-[420px] w-[420px] rounded-full bg-[#87CEFA]/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-24 h-[380px] w-[380px] rounded-full bg-[#40E0D0]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-160px] left-1/3 h-[360px] w-[360px] rounded-full bg-[#00BFFF]/15 blur-3xl"
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-5 py-12 sm:px-8">
        <div className="glass w-full rounded-[28px] border border-[#E2E8F0] bg-white/75 px-6 py-9 shadow-[0_24px_70px_-38px_rgba(15,23,42,0.25)] sm:px-12 sm:py-12">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00BFFF]/12 text-[#0284c7] ring-1 ring-[#87CEFA]/60">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 17.5C6.5 17.5 8 6.5 12 6.5C15.5 6.5 17.5 15 21 11.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M3 20.5H21"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeOpacity="0.4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
              AI Study Workspace
            </span>
          </div>

          <h1 className="mt-7 max-w-3xl font-display text-[34px] font-bold leading-[1.08] tracking-[-0.02em] text-[#0F172A] sm:text-5xl lg:text-[56px]">
            THE NEW ERA OF LEARNING CURVE
          </h1>

          <p className="mt-5 max-w-2xl text-[15px] leading-7 text-slate-600 sm:text-base">
            Turn raw notes, slides, PDFs, or a simple request into a numbered living study document.
            Tag any line, ask a focused doubt, test yourself with MCQs, and practise interview
            questions — all in one calm workspace.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TRACK_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.name}
                  className="rounded-2xl border border-[#E2E8F0] bg-white/80 p-4 transition-colors hover:border-[#87CEFA] hover:bg-[#87CEFA]/10"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#87CEFA]/25 text-[#0369a1]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#0F172A]">{card.name}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{card.line}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-col gap-4 border-t border-[#E2E8F0] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs leading-5 text-slate-500">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0284c7]" />
              <p className="max-w-md">
                <span className="font-semibold text-slate-600">Study aid only.</span> AI-generated
                outputs may contain errors. Verify critical facts against your source material.
              </p>
            </div>

            <button
              type="button"
              onClick={onContinue}
              className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#00BFFF] px-7 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_-14px_rgba(0,191,255,0.9)] transition-all hover:bg-[#00a6e0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFFF]/50 focus-visible:ring-offset-2"
            >
              Continue
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] tracking-wide text-slate-400">
          No login needed. Your sessions stay in this workspace.
        </p>
      </div>
    </div>
  );
}
