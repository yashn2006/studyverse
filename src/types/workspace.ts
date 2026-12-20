export const TRACKS = ['System Design', 'DevOps', 'C++', 'Java'] as const;
export type Track = (typeof TRACKS)[number] | 'General';

export type BlockKind = 'heading' | 'paragraph' | 'code' | 'list' | 'note';

export interface DocBlock {
  line: number;
  kind: BlockKind;
  text: string;
  level?: number;
  lang?: string;
}

export interface RoadmapStep {
  step: number;
  title: string;
  detail: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  group?: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramSpec {
  type: 'flow' | 'layers' | 'cycle';
  title: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface McqQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  lineRef?: number;
}

export interface BankItem {
  id: string;
  kind: 'interview' | 'competitive';
  title: string;
  prompt: string;
  difficulty: 'easy' | 'medium' | 'hard';
  hint: string;
  modelAnswer: string;
  lineRef?: number;
}

export interface DoubtEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  lineNumbers: number[];
  createdAt: string;
}

export interface QuizAttemptRecord {
  id: string;
  answers: Record<string, number>;
  score: number;
  total: number;
  percentage: number;
  createdAt: string;
}

export interface DocRevisionSnapshot {
  id: string;
  at: string;
  label: string;
  rawSource: string;
  blocks: DocBlock[];
  roadmap: RoadmapStep[];
  diagrams: DiagramSpec[];
}

export interface WorkspaceSession {
  id: string;
  anonymousSessionId: string;
  title: string;
  track: Track;
  sourceType: 'prompt' | 'pdf' | 'pptx' | 'txt' | 'docx' | 'paste';
  sourceName?: string;
  prompt?: string;
  rawSource: string;
  blocks: DocBlock[];
  roadmap: RoadmapStep[];
  diagrams: DiagramSpec[];
  mcqs: McqQuestion[];
  bank: BankItem[];
  doubts: DoubtEntry[];
  attempts: QuizAttemptRecord[];
  revisions: DocRevisionSnapshot[];
  revisionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SessionSummary {
  id: string;
  title: string;
  track: Track;
  sourceType: WorkspaceSession['sourceType'];
  lineCount: number;
  updatedAt: string;
  createdAt: string;
}

export type AssistantTab = 'doubt' | 'mcqs' | 'bank';
