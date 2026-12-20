import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  BookOpen,
  Timer,
  Radar,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
  Search,
  FileText,
  CheckSquare,
  MessageSquareText,
} from 'lucide-react';
import { translations, LANGUAGE_OPTIONS } from './i18n/translations';
import {
  DEMO_CYBERSECURITY_CONTENT,
  DEMO_CYBERSECURITY_TITLE,
} from './data/demoMaterial';
import {
  createClientId,
  getOrCreateAnonymousSessionId,
  loadSettings,
  localStore,
  saveSettings,
} from './lib/storage';
import { api } from './lib/api';
import { sentenceHash } from './lib/text';
import type {
  AppSettings,
  LanguageCode,
  LineLensExplanation,
  NavSection,
  ExamAnswerConfidence,
  ExamAnswerData,
  ExamQuestionCluster,
  ExamSprintPlanRecord,
  ImportantQuestionItem,
  PdfStructureNode,
  QuickStudyTab,
  QuizAttempt,
  QuizData,
  QuizDifficulty,
  QuizRunMode,
  SavedConcept,
  SessionAnswersData,
  StudySession,
  StudyTopicItem,
  SummaryData,
  UploadedDocumentMeta,
} from './types/study';
import { buildUnitQuizMaterial } from './lib/examPlan';
import {
  allocateProportionalCounts,
  sliceTextForTopic,
  structureToTopics,
} from './lib/topics';
import {
  clearExamPlansForSession,
  createEmptyExamPlan,
  duplicateExamPlan,
  extractPaperPattern,
  getActiveExamPlanId,
  getEffectivePlanStatus,
  loadExamPlans,
  saveExamPlans,
  setActiveExamPlanId as persistActiveExamPlanId,
} from './lib/examPlanStore';
import { createSampleUnitQuiz } from './data/sampleExam';
import { AnswersView } from './components/AnswersView';
import { HomeDashboard } from './components/HomeDashboard';
import { StudyWorkspace } from './components/StudyWorkspace';
import { SummaryView } from './components/SummaryView';
import { QuizModule, type TopicQuizProgress } from './components/QuizModule';
import { LineLensReader } from './components/LineLensReader';
import { ConfusionRadarView } from './components/ConfusionRadarView';
import { QuizHistoryView } from './components/QuizHistoryView';
import { ExamSprintView } from './components/ExamSprintView';
import { SettingsView } from './components/SettingsView';

export default function App() {
  const [anonId] = useState<string>(() => getOrCreateAnonymousSessionId());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [nav, setNav] = useState<NavSection>('home');
  const [quickStudyTab, setQuickStudyTab] = useState<QuickStudyTab>('material');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [practicingUnit, setPracticingUnit] = useState<string | null>(null);
  const [examPlans, setExamPlans] = useState<ExamSprintPlanRecord[]>(() =>
    loadExamPlans(anonId)
  );
  const [activeExamPlanId, setActiveExamPlanIdState] = useState<string | null>(() =>
    getActiveExamPlanId(anonId)
  );
  const [pendingDelete, setPendingDelete] = useState<{
    plan: ExamSprintPlanRecord;
    index: number;
    secondsLeft: number;
  } | null>(null);
  const deleteTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  // Persisted collections
  const [sessions, setSessions] = useState<StudySession[]>(() => localStore.getSessions());
  const [concepts, setConcepts] = useState<SavedConcept[]>(() => localStore.getConcepts());
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>(() =>
    localStore.getQuizAttempts()
  );
  const [selectionCounts, setSelectionCounts] = useState<Record<string, number>>(() =>
    localStore.getSelectionCounts()
  );
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() =>
    localStore.getActiveSessionId()
  );

  // Active workspace draft
  const initialActive = useMemo(() => {
    const id = localStore.getActiveSessionId();
    return localStore.getSessions().find((s) => s.id === id) || null;
  }, []);

  const [draftTitle, setDraftTitle] = useState<string>(initialActive?.title || '');
  const [draftContent, setDraftContent] = useState<string>(
    initialActive?.originalContent || ''
  );
  const [draftFileName, setDraftFileName] = useState<string | undefined>(
    initialActive?.sourceFileName
  );
  const [draftIsDemo, setDraftIsDemo] = useState<boolean>(Boolean(initialActive?.isDemo));
  const [pdfStructure, setPdfStructure] = useState<PdfStructureNode[]>(
    initialActive?.pdfStructure || []
  );
  const [extractedTopics, setExtractedTopics] = useState<StudyTopicItem[]>(
    initialActive?.extractedTopics ||
      (initialActive?.pdfStructure?.length
        ? structureToTopics(initialActive.pdfStructure)
        : [])
  );
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [topicsError, setTopicsError] = useState<string | null>(null);
  const [sectionScope, setSectionScope] = useState<PdfStructureNode | null>(null);

  // Generated AI state for active material
  const [summary, setSummary] = useState<SummaryData | null>(
    initialActive?.summaryData || null
  );
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [answersData, setAnswersData] = useState<SessionAnswersData | null>(
    initialActive?.answersData || null
  );
  const [readerAnswerId, setReaderAnswerId] = useState<string | null>(null);
  const [readerHighlightQuote, setReaderHighlightQuote] = useState<string | null>(null);

  const [activeQuiz, setActiveQuiz] = useState<QuizData | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<QuizAttempt | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizProgress, setQuizProgress] = useState<TopicQuizProgress | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);

  const t = translations[settings.uiLanguage];
  const isDark = settings.theme === 'dark';
  const hasMaterial = draftContent.trim().length >= 30;

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    saveSettings(settings);
  }, [settings, isDark]);

  // Keep html lang aligned with UI language
  useEffect(() => {
    document.documentElement.lang = settings.uiLanguage;
  }, [settings.uiLanguage]);

  // Check health & optionally sync from Supabase if configured
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const health = await api.getHealth();
        if (cancelled) return;
        setSupabaseConfigured(health.supabaseConfigured);
        if (health.supabaseConfigured) {
          const syncRes = await api.syncData();
          if (cancelled || !syncRes.configured || !syncRes.data) return;
          if (syncRes.data.sessions.length > 0) {
            setSessions(syncRes.data.sessions);
            localStore.saveSessions(syncRes.data.sessions);
          }
          if (syncRes.data.concepts.length > 0) {
            setConcepts(syncRes.data.concepts);
            localStore.saveConcepts(syncRes.data.concepts);
          }
          if (syncRes.data.quizAttempts.length > 0) {
            setQuizAttempts(syncRes.data.quizAttempts);
            localStore.saveQuizAttempts(syncRes.data.quizAttempts);
          }
          if (syncRes.data.examPlans && syncRes.data.examPlans.length > 0) {
            setExamPlans((localPlans) => {
              const map = new Map<string, ExamSprintPlanRecord>();
              for (const p of localPlans) map.set(p.id, p);
              for (const p of syncRes.data!.examPlans!) {
                const existing = map.get(p.id);
                if (
                  !existing ||
                  new Date(p.updatedAt).getTime() > new Date(existing.updatedAt).getTime()
                ) {
                  map.set(p.id, p);
                }
              }
              const merged = Array.from(map.values()).sort(
                (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
              );
              saveExamPlans(merged, anonId);
              return merged;
            });
          }
        }
      } catch {
        // App continues smoothly with localStorage fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Session persistence helpers
  const persistSession = (
    override?: Partial<
      Pick<
        StudySession,
        | 'title'
        | 'originalContent'
        | 'summaryData'
        | 'answersData'
        | 'isDemo'
        | 'sourceFileName'
        | 'pdfStructure'
        | 'extractedTopics'
      >
    >
  ): StudySession => {
    const now = new Date().toISOString();
    const contentToSave = override?.originalContent ?? draftContent;
    const titleToSave =
      (override?.title ?? draftTitle).trim() ||
      contentToSave.trim().split('\n')[0].slice(0, 60) ||
      'Untitled Study Session';

    const existing = activeSessionId
      ? sessions.find((s) => s.id === activeSessionId)
      : undefined;

    const session: StudySession = {
      id: existing?.id || createClientId(),
      anonymousSessionId: anonId,
      title: titleToSave,
      originalContent: contentToSave,
      preferredLanguage: settings.explanationLanguage,
      isDemo: override?.isDemo ?? draftIsDemo,
      sourceFileName: override?.sourceFileName ?? draftFileName,
      summaryData: override?.summaryData !== undefined ? override.summaryData : summary,
      mindMapData: existing?.mindMapData ?? null,
      flashcards: existing?.flashcards ?? null,
      answersData:
        override?.answersData !== undefined
          ? override.answersData
          : answersData ?? existing?.answersData ?? null,
      pdfStructure:
        override?.pdfStructure !== undefined
          ? override.pdfStructure
          : pdfStructure.length > 0
          ? pdfStructure
          : existing?.pdfStructure,
      extractedTopics:
        override?.extractedTopics !== undefined
          ? override.extractedTopics
          : extractedTopics.length > 0
          ? extractedTopics
          : existing?.extractedTopics,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    const nextSessions = [
      session,
      ...sessions.filter((s) => s.id !== session.id),
    ];
    setSessions(nextSessions);
    setActiveSessionId(session.id);
    setDraftTitle(session.title);
    localStore.saveSessions(nextSessions);
    localStore.setActiveSessionId(session.id);

    if (supabaseConfigured) {
      api.saveSessionCloud(session);
    }
    return session;
  };

  // Safe functional updater so 2-at-a-time batch answer updates never clobber each other
  const handleUpdateAnswersData = (next: SessionAnswersData) => {
    setAnswersData(next);
    const now = new Date().toISOString();
    setSessions((prev) => {
      const existing = activeSessionId
        ? prev.find((s) => s.id === activeSessionId)
        : undefined;
      const targetId = existing?.id || createClientId();
      const titleToSave =
        draftTitle.trim() ||
        draftContent.trim().split('\n')[0].slice(0, 60) ||
        'Untitled Study Session';

      const updated: StudySession = existing
        ? { ...existing, answersData: next, updatedAt: now }
        : {
            id: targetId,
            anonymousSessionId: anonId,
            title: titleToSave,
            originalContent: draftContent,
            preferredLanguage: settings.explanationLanguage,
            isDemo: draftIsDemo,
            sourceFileName: draftFileName,
            summaryData: summary,
            mindMapData: null,
            flashcards: null,
            answersData: next,
            createdAt: now,
            updatedAt: now,
          };

      if (!existing) {
        setActiveSessionId(targetId);
        localStore.setActiveSessionId(targetId);
      }

      const nextList = [updated, ...prev.filter((s) => s.id !== updated.id)];
      localStore.saveSessions(nextList);
      return nextList;
    });
  };

  const openQuickStudy = (tab: QuickStudyTab = 'material') => {
    setNav('quickstudy');
    setQuickStudyTab(tab);
    setMobileMenuOpen(false);
  };

  const handleLoadDemo = () => {
    setDraftTitle(DEMO_CYBERSECURITY_TITLE);
    setDraftContent(DEMO_CYBERSECURITY_CONTENT);
    setDraftIsDemo(true);
    setDraftFileName(undefined);
    setSummary(null);
    setAnswersData(null);
    setReaderAnswerId(null);
    setReaderHighlightQuote(null);
    setActiveQuiz(null);
    setActiveAttempt(null);

    const now = new Date().toISOString();
    const demoSession: StudySession = {
      id: createClientId(),
      anonymousSessionId: anonId,
      title: DEMO_CYBERSECURITY_TITLE,
      originalContent: DEMO_CYBERSECURITY_CONTENT,
      preferredLanguage: settings.explanationLanguage,
      isDemo: true,
      summaryData: null,
      mindMapData: null,
      flashcards: null,
      createdAt: now,
      updatedAt: now,
    };
    const next = [demoSession, ...sessions.filter((s) => !s.isDemo)];
    setSessions(next);
    setActiveSessionId(demoSession.id);
    localStore.saveSessions(next);
    localStore.setActiveSessionId(demoSession.id);
    if (supabaseConfigured) api.saveSessionCloud(demoSession);

    openQuickStudy('material');
  };

  const handleOpenSession = (session: StudySession) => {
    setActiveSessionId(session.id);
    setDraftTitle(session.title);
    setDraftContent(session.originalContent);
    setDraftFileName(session.sourceFileName);
    setDraftIsDemo(Boolean(session.isDemo));
    setSummary(session.summaryData || null);
    setAnswersData(session.answersData || null);
    const loadedStructure = session.pdfStructure || [];
    setPdfStructure(loadedStructure);
    setExtractedTopics(
      session.extractedTopics || (loadedStructure.length > 0 ? structureToTopics(loadedStructure) : [])
    );
    setSectionScope(null);
    setTopicsError(null);
    setReaderAnswerId(null);
    setReaderHighlightQuote(null);
    setActiveQuiz(null);
    setActiveAttempt(null);
    localStore.setActiveSessionId(session.id);
    openQuickStudy('material');
  };

  const handleDeleteSession = (id: string) => {
    const next = sessions.filter((s) => s.id !== id);
    setSessions(next);
    localStore.saveSessions(next);
    if (supabaseConfigured) api.deleteSessionCloud(id);
    if (activeSessionId === id) {
      setActiveSessionId(null);
      localStore.setActiveSessionId(null);
    }
  };

  const handleClearDraft = () => {
    setActiveSessionId(null);
    setDraftTitle('');
    setDraftContent('');
    setDraftFileName(undefined);
    setDraftIsDemo(false);
    setPdfStructure([]);
    setExtractedTopics([]);
    setSectionScope(null);
    setTopicsError(null);
    setSummary(null);
    setAnswersData(null);
    setReaderAnswerId(null);
    setReaderHighlightQuote(null);
    setActiveQuiz(null);
    setActiveAttempt(null);
    localStore.setActiveSessionId(null);
  };

  const handleDocumentLoaded = (
    text: string,
    fileName: string,
    wordCount: number,
    mimeType: string = 'application/pdf',
    structure: PdfStructureNode[] = []
  ) => {
    const cleanTitle = fileName
      .replace(/\.(pdf|docx|pptx)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (!draftTitle.trim()) setDraftTitle(cleanTitle);
    setDraftContent(text);
    setDraftFileName(fileName);
    setDraftIsDemo(false);
    setPdfStructure(structure);
    setExtractedTopics(structure.length > 0 ? structureToTopics(structure) : []);
    setSectionScope(null);
    setTopicsError(null);
    setSummary(null);
    setActiveSessionId(null);

    const docMeta: UploadedDocumentMeta = {
      id: createClientId(),
      anonymousSessionId: anonId,
      studySessionId: null,
      fileName,
      fileType: mimeType,
      wordCount,
      createdAt: new Date().toISOString(),
    };
    const nextDocs = [docMeta, ...localStore.getDocuments()].slice(0, 30);
    localStore.saveDocuments(nextDocs);
    if (supabaseConfigured) api.saveDocumentCloud(docMeta);
  };

  const handleUpdatePdfStructure = (structure: PdfStructureNode[]) => {
    setPdfStructure(structure);
    const derived = structure.length > 0 ? structureToTopics(structure) : [];
    setExtractedTopics(derived);
    if (activeSessionId) {
      persistSession({ pdfStructure: structure, extractedTopics: derived });
    }
  };

  // AI Generators
  const handleGenerateSummary = async (
    langOverride?: LanguageCode,
    sectionOverride?: PdfStructureNode | null
  ) => {
    const activeSection = sectionOverride !== undefined ? sectionOverride : sectionScope;
    const sourceText = activeSection?.text?.trim() || draftContent;
    if (sourceText.trim().length < 30) {
      openQuickStudy('material');
      return;
    }
    const targetLang = langOverride || settings.explanationLanguage;
    persistSession();
    openQuickStudy('summary');
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const result = await api.generateSummary(sourceText.slice(0, 75000), targetLang);
      setSummary(result);
      if (!activeSection) {
        persistSession({ summaryData: result });
      }
    } catch (err) {
      setSummaryError((err as Error).message || 'Could not generate summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleExtractTopics = async (lang: LanguageCode) => {
    if (!hasMaterial) return;
    setTopicsLoading(true);
    setTopicsError(null);
    try {
      const topics = await api.extractTopics(draftContent, lang);
      setExtractedTopics(topics);
      persistSession({ extractedTopics: topics });
    } catch (err) {
      setTopicsError((err as Error).message || 'Could not extract topics right now.');
    } finally {
      setTopicsLoading(false);
    }
  };

  const handleGenerateQuiz = async (
    difficulty: QuizDifficulty,
    count: number,
    lang: LanguageCode
  ) => {
    const sourceText = sectionScope?.text?.trim() || draftContent;
    if (sourceText.trim().length < 30) return;
    persistSession();
    setQuizLoading(true);
    setQuizProgress(null);
    setQuizError(null);
    setActiveAttempt(null);
    try {
      const quiz = await api.generateQuiz(
        sourceText.slice(0, 75000),
        lang,
        difficulty,
        count,
        sectionScope ? { topicLabel: sectionScope.title } : undefined
      );
      setActiveQuiz(quiz);
    } catch (err) {
      setQuizError((err as Error).message || 'Could not generate quiz.');
    } finally {
      setQuizLoading(false);
    }
  };

  const handleGenerateTopicQuiz = async (opts: {
    selectedTopics: StudyTopicItem[];
    questionsPerTopic: 5 | 10 | 15;
    difficulty: QuizDifficulty;
    runMode: QuizRunMode;
    lang: LanguageCode;
  }) => {
    if (!hasMaterial || opts.selectedTopics.length === 0) return;
    persistSession();
    setQuizLoading(true);
    setQuizError(null);
    setActiveAttempt(null);
    const total = opts.selectedTopics.length;
    const collected: QuizData['questions'] = [];
    const topicOrder: string[] = [];

    try {
      for (let i = 0; i < total; i++) {
        const topic = opts.selectedTopics[i];
        const sourceIdx = extractedTopics.findIndex((tItem) => tItem.id === topic.id);
        const slice = sliceTextForTopic(
          draftContent,
          sourceIdx >= 0 ? extractedTopics : opts.selectedTopics,
          sourceIdx >= 0 ? sourceIdx : i,
          pdfStructure
        );
        setQuizProgress({
          completed: i,
          total,
          label: `Generating topic ${i + 1} of ${total}: ${topic.title}`,
        });
        const part = await api.generateQuiz(
          slice,
          opts.lang,
          opts.difficulty,
          opts.questionsPerTopic,
          { topicLabel: topic.title }
        );
        topicOrder.push(topic.title);
        part.questions.forEach((q, qIdx) => {
          collected.push({
            ...q,
            id: `t${i + 1}-q${qIdx + 1}`,
            topic: topic.title,
          });
        });
      }

      setQuizProgress({ completed: total, total, label: 'Ready!' });
      const finalQuestions =
        opts.runMode === 'mixed'
          ? [...collected].sort(() => Math.random() - 0.5)
          : collected;

      setActiveQuiz({
        title:
          total === 1
            ? `${opts.selectedTopics[0].title} Quiz`
            : `${draftTitle || 'Study'} — ${total} Topics Quiz`,
        topic: total === 1 ? opts.selectedTopics[0].title : `${total} selected topics`,
        difficulty: opts.difficulty,
        language: opts.lang,
        questions: finalQuestions,
        runMode: opts.runMode,
        topicOrder,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setQuizError(
        (err as Error).message || 'Could not generate topic-wise MCQs. Please tap Retry.'
      );
    } finally {
      setQuizLoading(false);
      setQuizProgress(null);
    }
  };

  const handleWholePdfMcqs = async () => {
    if (pdfStructure.length === 0) {
      openQuickStudy('quiz');
      return;
    }
    const targetTotal = Math.max(5, Math.min(20, pdfStructure.length * 2));
    const counts = allocateProportionalCounts(pdfStructure, targetTotal);
    const activeEntries = pdfStructure
      .map((node, idx) => ({ node, count: counts[idx] }))
      .filter((entry) => entry.count > 0);

    setSectionScope(null);
    openQuickStudy('quiz');
    setQuizLoading(true);
    setQuizError(null);
    setActiveAttempt(null);

    const collected: QuizData['questions'] = [];
    const topicOrder: string[] = [];

    try {
      for (let i = 0; i < activeEntries.length; i++) {
        const { node, count: secCount } = activeEntries[i];
        setQuizProgress({
          completed: i,
          total: activeEntries.length,
          label: `Whole PDF (${i + 1}/${activeEntries.length}): ${node.title}`,
        });
        const part = await api.generateQuiz(
          node.text.slice(0, 75000),
          settings.explanationLanguage,
          'mixed',
          secCount,
          { topicLabel: node.title, allowSmallCount: true }
        );
        topicOrder.push(node.title);
        part.questions.forEach((q, qIdx) => {
          collected.push({
            ...q,
            id: `pdf-${i + 1}-q${qIdx + 1}`,
            topic: node.title,
          });
        });
      }

      setActiveQuiz({
        title: `${draftTitle || 'PDF'} — Whole PDF Quiz`,
        topic: 'Whole PDF',
        difficulty: 'mixed',
        language: settings.explanationLanguage,
        questions: collected,
        runMode: 'by_topic',
        topicOrder,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setQuizError(
        (err as Error).message || 'Could not generate Whole PDF MCQs. Please tap Retry.'
      );
    } finally {
      setQuizLoading(false);
      setQuizProgress(null);
    }
  };

  const handleRetryWrongTopics = async (attempt: QuizAttempt, wrongTopicNames: string[]) => {
    const matchedTopics = extractedTopics.filter((tp) => wrongTopicNames.includes(tp.title));
    if (matchedTopics.length > 0 && hasMaterial) {
      await handleGenerateTopicQuiz({
        selectedTopics: matchedTopics,
        questionsPerTopic: 5,
        difficulty: attempt.difficulty,
        runMode: matchedTopics.length > 1 ? 'by_topic' : 'mixed',
        lang: attempt.language,
      });
      return;
    }

    // Fallback: immediately retry only the questions from the wrong topics
    const wrongSet = new Set(wrongTopicNames.map((n) => n.toLowerCase()));
    const subset = attempt.quizData.questions.filter((q) =>
      wrongSet.has((q.topic || attempt.topic || 'General').toLowerCase())
    );
    if (subset.length === 0) return;
    setActiveAttempt(null);
    setActiveQuiz({
      ...attempt.quizData,
      title: `Revision: ${wrongTopicNames.slice(0, 2).join(', ')}`,
      topic: wrongTopicNames[0] || attempt.topic,
      questions: subset,
      runMode: wrongTopicNames.length > 1 ? 'by_topic' : 'mixed',
      topicOrder: wrongTopicNames,
    });
  };

  const handlePracticeMultipleUnits = async (opts: {
    units: string[];
    questionsPerUnit: 5 | 10 | 15;
    difficulty: QuizDifficulty;
    runMode: QuizRunMode;
    allClusters: ExamQuestionCluster[];
    notes: string;
  }) => {
    const unitSource = opts.notes.trim() || draftContent.trim();
    if (unitSource.length < 30 || opts.units.length === 0) {
      openQuickStudy('material');
      return;
    }

    setPracticingUnit(opts.units.join(', '));
    setQuizError(null);
    setActiveAttempt(null);
    setQuizLoading(true);
    openQuickStudy('quiz');

    const collected: QuizData['questions'] = [];
    const total = opts.units.length;
    try {
      for (let i = 0; i < total; i++) {
        const unit = opts.units[i];
        const unitQs = opts.allClusters.filter((c) => c.unit === unit);
        const mustQs = unitQs.filter((c) => c.tag === 'must');
        const material = buildUnitQuizMaterial(unit, mustQs, unitQs, unitSource);
        setQuizProgress({
          completed: i,
          total,
          label: `Generating unit ${i + 1} of ${total}: ${unit}`,
        });
        const part = await api.generateQuiz(
          material,
          settings.explanationLanguage,
          opts.difficulty,
          opts.questionsPerUnit,
          { topicLabel: unit }
        );
        part.questions.forEach((q, qIdx) => {
          collected.push({
            ...q,
            id: `u${i + 1}-q${qIdx + 1}`,
            topic: unit,
          });
        });
      }

      const finalQs =
        opts.runMode === 'mixed'
          ? [...collected].sort(() => Math.random() - 0.5)
          : collected;

      setActiveQuiz({
        title:
          total === 1
            ? `${opts.units[0]} — Practice Quiz`
            : `Exam Sprint — ${total} Units Quiz`,
        topic: total === 1 ? opts.units[0] : `${total} units`,
        difficulty: opts.difficulty,
        language: settings.explanationLanguage,
        questions: finalQs,
        runMode: opts.runMode,
        topicOrder: opts.units,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const isSampleNotes = /cia triad|confidentiality|integrity|availability/i.test(unitSource);
      if (isSampleNotes && settings.explanationLanguage === 'en' && total === 1) {
        setActiveQuiz(createSampleUnitQuiz(opts.units[0]));
        setQuizError(null);
      } else {
        setQuizError((err as Error).message || 'Could not generate unit MCQs. Please tap Retry.');
      }
    } finally {
      setQuizLoading(false);
      setQuizProgress(null);
      setPracticingUnit(null);
    }
  };

  const handlePracticeUnit = async (
    unit: string,
    mustDoQuestions: ExamQuestionCluster[],
    allUnitQuestions: ExamQuestionCluster[],
    notes: string
  ) => {
    const unitSource = notes.trim() || draftContent.trim();
    if (unitSource.length < 30) {
      openQuickStudy('material');
      return;
    }

    const material = buildUnitQuizMaterial(unit, mustDoQuestions, allUnitQuestions, unitSource);
    setPracticingUnit(unit);
    setQuizError(null);
    setActiveAttempt(null);
    setQuizLoading(true);
    openQuickStudy('quiz');

    try {
      const quiz = await api.generateQuiz(material, settings.explanationLanguage, 'mixed', 6);
      // Tag every question with the exact unit name so mistakes feed directly back into readiness
      const taggedQuiz: QuizData = {
        ...quiz,
        title: `${unit} — Practice Quiz`,
        topic: unit,
        questions: quiz.questions.map((q) => ({ ...q, topic: unit })),
      };
      setActiveQuiz(taggedQuiz);
    } catch (err) {
      // Demo-safe fallback for the sample Cybersecurity exam when AI is down or rate-limited
      const isSampleNotes = /cia triad|confidentiality|integrity|availability/i.test(unitSource);
      if (isSampleNotes && settings.explanationLanguage === 'en') {
        setActiveQuiz(createSampleUnitQuiz(unit));
        setQuizError(null);
      } else {
        setQuizError((err as Error).message || `Could not generate quiz for ${unit}.`);
      }
    } finally {
      setQuizLoading(false);
      setPracticingUnit(null);
    }
  };

  const handleSubmitQuiz = (quiz: QuizData, answers: Record<string, number>) => {
    let score = 0;
    quiz.questions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) score += 1;
    });
    const total = quiz.questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 1000) / 10 : 0;

    const attempt: QuizAttempt = {
      id: createClientId(),
      anonymousSessionId: anonId,
      studySessionId: activeSessionId,
      topic: quiz.topic || draftTitle || 'Study Quiz',
      difficulty: quiz.difficulty,
      language: quiz.language,
      quizData: quiz,
      userAnswers: answers,
      score,
      totalQuestions: total,
      percentage,
      createdAt: new Date().toISOString(),
    };
    const nextAttempts = [attempt, ...quizAttempts];
    setQuizAttempts(nextAttempts);
    localStore.saveQuizAttempts(nextAttempts);
    if (supabaseConfigured) api.saveQuizAttemptCloud(attempt);

    setActiveQuiz(null);
    setActiveAttempt(attempt);
  };

  // LineLens concept persistence
  const handleRecordSelection = (sentence: string): number => {
    const hash = sentenceHash(sentence);
    const nextCount = (selectionCounts[hash] || 0) + 1;
    const nextMap = { ...selectionCounts, [hash]: nextCount };
    setSelectionCounts(nextMap);
    localStore.saveSelectionCounts(nextMap);

    const existing = concepts.find((c) => sentenceHash(c.originalSentence) === hash);
    if (existing) {
      const updated = concepts.map((c) =>
        c.id === existing.id ? { ...c, selectionCount: nextCount } : c
      );
      setConcepts(updated);
      localStore.saveConcepts(updated);
      if (supabaseConfigured) api.updateConceptCloud(existing.id, { selectionCount: nextCount });
    }
    return nextCount;
  };

  const handleSaveConcept = (
    explanation: LineLensExplanation,
    opts: { isUnderstood?: boolean; isDifficult?: boolean }
  ) => {
    const hash = sentenceHash(explanation.originalSentence);
    const existing = concepts.find((c) => sentenceHash(c.originalSentence) === hash);
    if (existing) {
      handleToggleConceptStatus(existing.id, {
        isUnderstood: opts.isUnderstood ?? existing.isUnderstood,
        isDifficult: opts.isDifficult ?? existing.isDifficult,
      });
      return;
    }

    const concept: SavedConcept = {
      id: createClientId(),
      anonymousSessionId: anonId,
      studySessionId: activeSessionId,
      originalSentence: explanation.originalSentence,
      explanation,
      topic: explanation.topic || draftTitle || 'General',
      language: explanation.language,
      isUnderstood: Boolean(opts.isUnderstood),
      isDifficult: Boolean(opts.isDifficult),
      selectionCount: selectionCounts[hash] || 1,
      createdAt: new Date().toISOString(),
    };
    const next = [concept, ...concepts];
    setConcepts(next);
    localStore.saveConcepts(next);
    if (supabaseConfigured) api.saveConceptCloud(concept);
  };

  const handleToggleConceptStatus = (
    id: string,
    updates: { isUnderstood?: boolean; isDifficult?: boolean }
  ) => {
    const next = concepts.map((c) => (c.id === id ? { ...c, ...updates } : c));
    setConcepts(next);
    localStore.saveConcepts(next);
    if (supabaseConfigured) api.updateConceptCloud(id, updates);
  };

  // Exam Sprint multi-plan management handlers
  const handleSelectExamPlan = (id: string | null) => {
    setActiveExamPlanIdState(id);
    persistActiveExamPlanId(id, anonId);
  };

  const handleSaveExamPlan = (plan: ExamSprintPlanRecord) => {
    setExamPlans((prev) => {
      const next = [plan, ...prev.filter((p) => p.id !== plan.id)].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      saveExamPlans(next, anonId);
      return next;
    });
    if (supabaseConfigured) {
      api.saveExamPlanCloud(plan);
    }
  };

  const handleDuplicateExamPlan = (source: ExamSprintPlanRecord): ExamSprintPlanRecord => {
    const copy = duplicateExamPlan(source, anonId);
    handleSaveExamPlan(copy);
    return copy;
  };

  const handleRenameExamPlan = (id: string, nextName: string) => {
    const existing = examPlans.find((p) => p.id === id);
    if (!existing) return;
    handleSaveExamPlan({
      ...existing,
      subjectName: nextName.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleArchiveExamPlan = (id: string) => {
    const existing = examPlans.find((p) => p.id === id);
    if (!existing) return;
    handleSaveExamPlan({
      ...existing,
      status: 'archived',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRestoreExamPlan = (id: string) => {
    const existing = examPlans.find((p) => p.id === id);
    if (!existing) return;
    const isPast =
      existing.examDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(existing.examDate) &&
      new Date(`${existing.examDate}T00:00:00`).getTime() <
        new Date(new Date().setHours(0, 0, 0, 0)).getTime();
    handleSaveExamPlan({
      ...existing,
      status: isPast ? 'completed' : 'active',
      updatedAt: new Date().toISOString(),
    });
  };

  const clearPendingDeleteTimers = () => {
    if (deleteTimerRef.current !== null) {
      window.clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  };

  const commitPermanentDelete = (planId: string, remainingPlans: ExamSprintPlanRecord[]) => {
    saveExamPlans(remainingPlans, anonId);
    if (supabaseConfigured) {
      api.deleteExamPlanCloud(planId);
    }
  };

  const handleDeleteExamPlan = (target: ExamSprintPlanRecord) => {
    // If another delete was still pending, permanently commit it first
    if (pendingDelete) {
      clearPendingDeleteTimers();
      commitPermanentDelete(pendingDelete.plan.id, examPlans);
    }

    const index = examPlans.findIndex((p) => p.id === target.id);
    const remaining = examPlans.filter((p) => p.id !== target.id);
    setExamPlans(remaining);
    if (activeExamPlanId === target.id) {
      handleSelectExamPlan(null);
    }

    setPendingDelete({ plan: target, index: Math.max(0, index), secondsLeft: 5 });

    countdownTimerRef.current = window.setInterval(() => {
      setPendingDelete((curr) =>
        curr ? { ...curr, secondsLeft: Math.max(0, curr.secondsLeft - 1) } : null
      );
    }, 1000);

    deleteTimerRef.current = window.setTimeout(() => {
      clearPendingDeleteTimers();
      setPendingDelete(null);
      commitPermanentDelete(target.id, remaining);
    }, 5000);
  };

  const handleUndoDelete = () => {
    if (!pendingDelete) return;
    clearPendingDeleteTimers();
    const { plan, index } = pendingDelete;
    setPendingDelete(null);
    setExamPlans((prev) => {
      if (prev.some((p) => p.id === plan.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, plan);
      saveExamPlans(next, anonId);
      return next;
    });
  };

  useEffect(() => {
    return () => {
      clearPendingDeleteTimers();
    };
  }, []);

  const handleSaveQuestionToPlan = (
    planId: string | 'new',
    item: ImportantQuestionItem,
    answer: ExamAnswerData,
    confidence?: ExamAnswerConfidence
  ): string => {
    const now = new Date().toISOString();
    const targetExisting =
      planId === 'new' ? null : examPlans.find((p) => p.id === planId) ?? null;
    const base = targetExisting ?? {
      ...createEmptyExamPlan(anonId),
      subjectName: draftTitle.trim() || 'Study Session Exam Plan',
      sources: {
        notes: draftContent,
        syllabus: '',
        questionBank: '',
        pastPapers: [],
        totalMarks: 100,
      },
    };

    const clusterId = `qs-${item.id}`;
    const cluster: ExamQuestionCluster = {
      id: clusterId,
      question: item.question,
      unit: item.topic || 'General',
      marks: item.marks,
      totalMarks: item.marks,
      yearsAppeared: [],
      yearsCount: 0,
      occurrences: 1,
      inSyllabus: true,
      priorityScore: item.importance === 'must' ? 10 : item.importance === 'should' ? 7 : 4,
      tag: item.importance === 'good' ? 'if_time' : item.importance,
      evidenceLine: `Saved from Quick Study Answers - ${item.marks} marks`,
      members: [
        {
          text: item.question,
          marks: item.marks,
          year: null,
          source: 'notes',
          unit: item.topic || 'General',
        },
      ],
    };

    const existingClusters = base.questions?.clusters ?? [];
    const nextClusters = [
      cluster,
      ...existingClusters.filter((c) => c.id !== clusterId && c.question !== item.question),
    ];
    const nextUnits = Array.from(new Set(nextClusters.map((c) => c.unit))).sort();

    const nextQuestions = base.questions
      ? { ...base.questions, units: nextUnits, clusters: nextClusters }
      : {
          subjectName: base.subjectName,
          examDate: base.examDate,
          paperTotalMarks: base.sources.totalMarks || 100,
          usedPastPapers: false,
          hasQuestionBank: false,
          hasSyllabus: false,
          rankingNote: 'Saved directly from Quick Study Answers.',
          totalExtracted: nextClusters.length,
          units: nextUnits,
          clusters: nextClusters,
          language: settings.explanationLanguage,
          generatedAt: now,
        };

    const answerKey = `${clusterId}::${answer.language}`;
    const updatedPlan: ExamSprintPlanRecord = {
      ...base,
      updatedAt: now,
      sources: base.sources.notes.trim()
        ? base.sources
        : { ...base.sources, notes: draftContent },
      questions: nextQuestions,
      answers: {
        ...base.answers,
        [answerKey]: { ...answer, questionId: clusterId },
      },
      studyStatus: confidence
        ? { ...base.studyStatus, [clusterId]: confidence }
        : base.studyStatus,
      paperPattern: extractPaperPattern(nextQuestions),
    };

    handleSaveExamPlan(updatedPlan);
    return updatedPlan.id;
  };

  const handleResetAllData = () => {
    clearPendingDeleteTimers();
    setPendingDelete(null);
    localStore.resetLearningData();
    clearExamPlansForSession(anonId);
    if (supabaseConfigured) api.resetCloud();
    setSessions([]);
    setConcepts([]);
    setQuizAttempts([]);
    setSelectionCounts({});
    setExamPlans([]);
    setActiveExamPlanIdState(null);
    handleClearDraft();
  };

  // Exact 5 simplified navigation sections
  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'quickstudy', label: t.nav.quickstudy, icon: BookOpen },
    { id: 'examsprint', label: t.nav.examsprint, icon: Timer },
    { id: 'readiness', label: t.nav.readiness, icon: Radar },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  // Quick Study inner workflow tabs (core flow + LineLens Reader inside Quick Study)
  const quickStudyTabs: Array<{
    id: QuickStudyTab;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'material', label: t.quickStudy.tabMaterial, icon: BookOpen },
    { id: 'reader', label: t.quickStudy.tabReader, icon: Search },
    { id: 'summary', label: t.quickStudy.tabSummary, icon: FileText },
    { id: 'quiz', label: t.quickStudy.tabQuiz, icon: CheckSquare },
    { id: 'answers', label: t.quickStudy.tabAnswers, icon: MessageSquareText },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#080D1A] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800/70">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-blue-600 dark:text-blue-400"
          >
            <path
              d="M12 2.5L21 8.5L12 21.5L3 8.5L12 2.5Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M3 8.5H21M12 2.5V21.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeOpacity="0.55"
            />
          </svg>
          <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            STUDYVERSE
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800/70 text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed">
          {supabaseConfigured ? t.settings.storageCloud : t.settings.storageLocal}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#0B1120] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                STUDYVERSE
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t.common.close}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = nav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/85 dark:bg-[#080D1A]/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 lg:hidden whitespace-nowrap">
              STUDYVERSE
            </span>
            <span className="hidden lg:inline text-sm font-medium text-slate-600 dark:text-slate-300 truncate">
              {nav === 'quickstudy'
                ? `${t.nav.quickstudy} / ${quickStudyTabs.find((x) => x.id === quickStudyTab)?.label || ''}`
                : navItems.find((n) => n.id === nav)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <select
              aria-label={t.common.interfaceLang}
              value={settings.uiLanguage}
              onChange={(e) =>
                updateSettings({ uiLanguage: e.target.value as LanguageCode })
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.native}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: isDark ? 'light' : 'dark' })
              }
              aria-label={isDark ? t.common.lightMode : t.common.darkMode}
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {nav === 'home' && (
            <HomeDashboard
              t={t}
              uiLanguage={settings.uiLanguage}
              sessions={sessions}
              concepts={concepts}
              quizAttempts={quizAttempts}
              isDark={isDark}
              onStartStudying={() => openQuickStudy('material')}
              onUploadMaterial={() => openQuickStudy('material')}
              onLoadDemo={handleLoadDemo}
              onOpenSession={handleOpenSession}
              onOpenQuickStudyTab={(tab) => openQuickStudy(tab)}
              onOpenReadiness={() => setNav('readiness')}
              onOpenExamSprint={() => setNav('examsprint')}
            />
          )}

          {nav === 'quickstudy' && (
            <div className="space-y-6">
              {/* Quick Study inner step switcher (Material -> LineLens Reader -> Summary -> MCQ Quiz) */}
              <div className="overflow-x-auto pb-1 -mx-1 px-1">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  {quickStudyTabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = quickStudyTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setQuickStudyTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {sectionScope && quickStudyTab !== 'material' && (
                <div className="mb-4 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-blue-900 dark:text-blue-200">
                    Viewing section: <strong>{sectionScope.title}</strong>{' '}
                    <span className="font-mono opacity-75">
                      ({sectionScope.pageNumber === sectionScope.endPage
                        ? `p. ${sectionScope.pageNumber}`
                        : `pp. ${sectionScope.pageNumber}–${sectionScope.endPage}`})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSectionScope(null)}
                    className="font-semibold text-blue-700 dark:text-blue-300 underline cursor-pointer"
                  >
                    Use full document
                  </button>
                </div>
              )}

              {quickStudyTab === 'material' && (
                <StudyWorkspace
                  t={t}
                  uiLanguage={settings.uiLanguage}
                  explanationLanguage={settings.explanationLanguage}
                  onChangeExplanationLanguage={(lang) =>
                    updateSettings({ explanationLanguage: lang })
                  }
                  draftTitle={draftTitle}
                  draftContent={draftContent}
                  draftFileName={draftFileName}
                  draftIsDemo={draftIsDemo}
                  pdfStructure={pdfStructure}
                  onChangeTitle={setDraftTitle}
                  onChangeContent={(val) => {
                    setDraftContent(val);
                    if (draftIsDemo && val !== DEMO_CYBERSECURITY_CONTENT) {
                      setDraftIsDemo(false);
                    }
                  }}
                  onPdfLoaded={handleDocumentLoaded}
                  onUpdatePdfStructure={handleUpdatePdfStructure}
                  onOpenSectionReader={(node) => {
                    setSectionScope(node);
                    setReaderAnswerId(null);
                    setReaderHighlightQuote(null);
                    openQuickStudy('reader');
                  }}
                  onSectionSummary={(node) => {
                    setSectionScope(node);
                    handleGenerateSummary(undefined, node);
                  }}
                  onSectionMcqs={(node) => {
                    setSectionScope(node);
                    setActiveQuiz(null);
                    setActiveAttempt(null);
                    openQuickStudy('quiz');
                  }}
                  onSectionAnswers={(node) => {
                    setSectionScope(node);
                    openQuickStudy('answers');
                  }}
                  onWholePdfMcqs={handleWholePdfMcqs}
                  onSaveSession={() => persistSession()}
                  onClearDraft={handleClearDraft}
                  onLoadDemo={handleLoadDemo}
                  onGenerateSummary={() => {
                    setSectionScope(null);
                    handleGenerateSummary(undefined, null);
                  }}
                  onGoToQuiz={() => {
                    setSectionScope(null);
                    openQuickStudy('quiz');
                  }}
                  onOpenReader={() => {
                    setSectionScope(null);
                    openQuickStudy('reader');
                  }}
                  sessions={sessions}
                  activeSessionId={activeSessionId}
                  onSelectSession={handleOpenSession}
                  onDeleteSession={handleDeleteSession}
                />
              )}

              {quickStudyTab === 'reader' && (
                <LineLensReader
                  t={t}
                  hasMaterial={hasMaterial || Boolean(sectionScope)}
                  title={sectionScope ? `${draftTitle} — ${sectionScope.title}` : draftTitle}
                  content={sectionScope ? sectionScope.text : draftContent}
                  explanationLanguage={settings.explanationLanguage}
                  onChangeLanguage={(lang) =>
                    updateSettings({ explanationLanguage: lang })
                  }
                  selectionCounts={selectionCounts}
                  savedConcepts={concepts}
                  onRecordSelection={handleRecordSelection}
                  onSaveConcept={handleSaveConcept}
                  onToggleConceptStatus={handleToggleConceptStatus}
                  onGoToStudySpace={() => openQuickStudy('material')}
                  onLoadDemo={handleLoadDemo}
                  generatedItems={(answersData?.questions ?? [])
                    .filter((q) => Boolean(answersData?.entries[q.id]?.answer))
                    .map((item) => ({
                      item,
                      answer: answersData!.entries[item.id].answer!,
                    }))}
                  activeAnswerId={readerAnswerId}
                  highlightedQuote={readerHighlightQuote}
                  onSelectAnswerId={setReaderAnswerId}
                  onHighlightQuote={setReaderHighlightQuote}
                  onBackToAnswers={() => openQuickStudy('answers')}
                />
              )}

              {quickStudyTab === 'summary' && (
                <SummaryView
                  t={t}
                  hasMaterial={hasMaterial || Boolean(sectionScope)}
                  summary={summary}
                  loading={summaryLoading}
                  error={summaryError}
                  explanationLanguage={settings.explanationLanguage}
                  onChangeLanguage={(lang) =>
                    updateSettings({ explanationLanguage: lang })
                  }
                  onGenerate={(lang) => handleGenerateSummary(lang)}
                  onSaveSummary={() => persistSession({ summaryData: summary })}
                  onGoToStudySpace={() => openQuickStudy('material')}
                  onLoadDemo={handleLoadDemo}
                />
              )}

              {quickStudyTab === 'quiz' && (
                <QuizModule
                  t={t}
                  hasMaterial={hasMaterial || Boolean(sectionScope)}
                  explanationLanguage={settings.explanationLanguage}
                  onChangeLanguage={(lang) =>
                    updateSettings({ explanationLanguage: lang })
                  }
                  topics={sectionScope ? [] : extractedTopics}
                  topicsLoading={topicsLoading}
                  topicsError={topicsError}
                  onExtractTopics={handleExtractTopics}
                  activeQuiz={activeQuiz}
                  activeAttempt={activeAttempt}
                  loading={quizLoading}
                  quizProgress={quizProgress}
                  error={quizError}
                  onGenerateQuiz={handleGenerateQuiz}
                  onGenerateTopicQuiz={handleGenerateTopicQuiz}
                  onRetryWrongTopics={handleRetryWrongTopics}
                  onSubmitQuiz={handleSubmitQuiz}
                  onClearActiveQuiz={() => {
                    setActiveQuiz(null);
                    setActiveAttempt(null);
                  }}
                  onRetryAttempt={(quiz) => {
                    setActiveAttempt(null);
                    setActiveQuiz(quiz);
                  }}
                  onGoToStudySpace={() => openQuickStudy('material')}
                  onLoadDemo={handleLoadDemo}
                />
              )}

              {quickStudyTab === 'answers' && (
                <AnswersView
                  t={t}
                  hasMaterial={hasMaterial || Boolean(sectionScope)}
                  title={sectionScope ? `${draftTitle} — ${sectionScope.title}` : draftTitle}
                  content={sectionScope ? sectionScope.text : draftContent}
                  explanationLanguage={settings.explanationLanguage}
                  onChangeLanguage={(lang) =>
                    updateSettings({ explanationLanguage: lang })
                  }
                  answersData={answersData}
                  onUpdateAnswersData={handleUpdateAnswersData}
                  examPlans={examPlans}
                  onSaveQuestionToPlan={handleSaveQuestionToPlan}
                  onOpenInReader={(questionId, opts) => {
                    setReaderAnswerId(questionId);
                    setReaderHighlightQuote(opts?.quote ?? null);
                    openQuickStudy('reader');
                  }}
                  onGoToStudySpace={() => openQuickStudy('material')}
                  onLoadDemo={handleLoadDemo}
                />
              )}
            </div>
          )}

          {nav === 'examsprint' && (
            <ExamSprintView
              t={t}
              uiLanguage={settings.uiLanguage}
              explanationLanguage={settings.explanationLanguage}
              anonymousSessionId={anonId}
              plans={examPlans}
              activePlanId={activeExamPlanId}
              onSelectPlan={handleSelectExamPlan}
              onSavePlan={handleSaveExamPlan}
              onDuplicatePlan={handleDuplicateExamPlan}
              onRenamePlan={handleRenameExamPlan}
              onArchivePlan={handleArchiveExamPlan}
              onRestorePlan={handleRestoreExamPlan}
              onDeletePlan={handleDeleteExamPlan}
              onChangeLanguage={(lang) => updateSettings({ explanationLanguage: lang })}
              selectionCounts={selectionCounts}
              savedConcepts={concepts}
              quizAttempts={quizAttempts}
              practicingUnit={practicingUnit}
              onPracticeUnit={handlePracticeUnit}
              onPracticeMultipleUnits={handlePracticeMultipleUnits}
              onRecordSelection={handleRecordSelection}
              onSaveConcept={handleSaveConcept}
              onToggleConceptStatus={handleToggleConceptStatus}
            />
          )}

          {nav === 'readiness' && (() => {
            // Feed the currently open plan (or latest active/non-archived plan with questions)
            const readinessPlan =
              examPlans.find((p) => p.id === activeExamPlanId && p.questions) ||
              examPlans.find((p) => getEffectivePlanStatus(p) === 'active' && p.questions) ||
              examPlans.find((p) => getEffectivePlanStatus(p) !== 'archived' && p.questions) ||
              null;
            const latestExamResult = readinessPlan?.questions ?? null;
            const latestExamConf = readinessPlan?.studyStatus ?? {};
            const latestNotes = readinessPlan?.sources.notes || draftContent;

            return (
              <div className="space-y-10">
                <header>
                  <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
                    {t.readiness.title}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {t.readiness.subtitle}
                  </p>
                </header>

                <ConfusionRadarView
                  t={t}
                  isDark={isDark}
                  materialContent={draftContent}
                  explanationLanguage={settings.explanationLanguage}
                  savedConcepts={concepts}
                  quizAttempts={quizAttempts}
                  examResult={latestExamResult}
                  examConfidenceMap={latestExamConf}
                  practicingUnit={practicingUnit}
                  onPracticeUnit={(unit, mustQs) => {
                    if (!latestExamResult) return;
                    const allUnitQs = latestExamResult.clusters.filter((q) => q.unit === unit);
                    handlePracticeUnit(unit, mustQs, allUnitQs, latestNotes);
                  }}
                  onMarkUnderstood={(id) =>
                    handleToggleConceptStatus(id, {
                      isUnderstood: true,
                      isDifficult: false,
                    })
                  }
                  onOpenReader={() => openQuickStudy('reader')}
                />

                <div className="pt-8 border-t border-slate-200 dark:border-slate-800">
                  <QuizHistoryView
                    t={t}
                    uiLanguage={settings.uiLanguage}
                    attempts={quizAttempts}
                    onInspectAttempt={(attempt) => {
                      setActiveAttempt(attempt);
                      setActiveQuiz(null);
                      openQuickStudy('quiz');
                    }}
                  />
                </div>
              </div>
            );
          })()}

          {nav === 'settings' && (
            <SettingsView
              t={t}
              settings={settings}
              anonymousSessionId={anonId}
              supabaseConfigured={supabaseConfigured}
              onUpdateSettings={updateSettings}
              onResetAllData={handleResetAllData}
            />
          )}
        </main>

        {/* Quiet Brand Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 py-4 text-center space-y-1">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            AI-generated content may contain errors. Verify with your notes.
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {t.brandFooter}
          </p>
        </footer>
      </div>

      {/* 5-second Undo Delete Toast */}
      {pendingDelete && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-4 rounded-xl border border-slate-700 bg-slate-900 dark:bg-slate-800 text-slate-50 px-4 py-3 shadow-2xl max-w-[calc(100vw-2.5rem)]"
        >
          <span className="text-sm truncate">
            {t.myPlans.deletedToast.replace(
              '{name}',
              pendingDelete.plan.subjectName.trim() || t.myPlans.untitled
            )}
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
            {pendingDelete.secondsLeft}s
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 uppercase tracking-wide cursor-pointer shrink-0"
          >
            {t.myPlans.undoBtn}
          </button>
        </div>
      )}
    </div>
  );
}
