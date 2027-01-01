import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Columns2,
  Eye,
  Flame,
  Focus,
  List,
  Keyboard,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  Rows2,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { ModeBadge, SkillBadge } from '../components/Badges';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ScoreRing } from '../components/ScoreRing';
import { SoundTogglePills } from '../components/SoundTogglePills';
import { useSoundPreferences } from '../hooks/useSoundPreferences';
import { soundEngine } from '../utils/soundEngine';
import { KanoteCorner, LotusMandala, WovenBorder } from '../components/BurmeseMotifs';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { AudioPlayer } from '../components/AudioPlayer';
import { StudentQuestionCard } from '../components/StudentQuestionCard';
import { useExamProctor } from '../hooks/useExamProctor';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { toMyanmarDigits } from '../utils/myanmarDigits';
import {
  clearStudentDraft,
  getTestByShareCode,
  loadStudentDraft,
  saveStudentDraft,
  saveSubmission,
} from '../services/storage';
import { isFirebaseConfigured } from '../lib/firebase';
import { DEMO_OWNER_ID } from '../data/seedData';
import { recordFirstAttemptOnAssignment } from '../services/examAssignments';
import {
  formatIntegrationError,
  stripUndefinedProperties,
} from '../utils/examAssignments';
import {
  PORTAL_STRINGS,
  formatPointsLabel,
  loadPortalLocale,
  pickText,
  resolveContent,
  savePortalLocale,
  type PortalLocale,
} from '../i18n/portalStrings';
import {
  ALL_SKILLS,
  type AnswerValue,
  type Question,
  type Submission,
  type Test,
  type TestSection,
} from '../types/sayarcheck';
import {
  computeTotalPossibleScore,
  estimateMinutes,
  flattenQuestions,
  formatDuration,
  generateId,
  getAnswerDisplay,
  getCorrectAnswerDisplay,
  gradeQuestion,
  gradeSubmission,
  isManualReviewQuestion,
  isQuestionAnswered,
  shuffleArraySeeded,
} from '../utils/grading';

type Stage = 'loading' | 'not_found' | 'closed' | 'join' | 'taking' | 'complete';

function resolveSideBySideReading(test: Test, section: TestSection): boolean {
  if (typeof section.sideBySideReading === 'boolean') {
    return section.sideBySideReading;
  }
  return Boolean(test.settings.sideBySideReading);
}

export function StudentPortalPage() {
  const { myanmarNumerals } = useTheme();
  const { toast } = useToast();
  const { shareCode } = useParams<{ shareCode: string }>();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';
  const queryStudentRef = searchParams.get('studentRef')?.trim() ?? '';
  const queryStudentCode = searchParams.get('studentCode')?.trim() ?? '';
  const queryAssign = searchParams.get('assign')?.trim() ?? '';

  const [locale, setLocale] = useState<PortalLocale>(() => loadPortalLocale());
  const [stage, setStage] = useState<Stage>('loading');
  const [test, setTest] = useState<Test | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attemptSeed, setAttemptSeed] = useState<string>(() => generateId('att'));

  const [studentName, setStudentName] = useState('');
  const [studentRef, setStudentRef] = useState(() =>
    searchParams.get('preview') === '1' ? '' : queryStudentRef
  );
  const [studentCode, setStudentCode] = useState(() =>
    searchParams.get('preview') === '1' ? '' : queryStudentCode
  );
  const [assignId, setAssignId] = useState(() =>
    searchParams.get('preview') === '1' ? '' : queryAssign
  );
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [rulesAccepted, setRulesAccepted] = useState(false);

  const [startedAt, setStartedAt] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [copyBlockedNotice, setCopyBlockedNotice] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [readingLayout, setReadingLayout] = useState<
    Record<string, 'split' | 'stacked'>
  >({});
  const [viewMode, setViewMode] = useState<'scroll' | 'focus'>('scroll');
  const [focusIndex, setFocusIndex] = useState(0);
  const [focusDirection, setFocusDirection] = useState<1 | -1>(1);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  useSoundPreferences(test?.mode);

  const submittedRef = useRef(false);
  const submitFnRef = useRef<() => Promise<void>>(async () => {});
  const copyTimerRef = useRef<number | null>(null);

  const handleLocaleChange = (next: PortalLocale) => {
    setLocale(next);
    savePortalLocale(next);
  };

  const isMyUI = locale === 'my';
  const showMyDigits = myanmarNumerals && locale !== 'en';
  const isQuiz = test?.mode === 'quiz';
  const isExam = test?.mode === 'exam';

  const showCopyBlockedCue = useCallback(() => {
    setCopyBlockedNotice(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopyBlockedNotice(false), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const proctor = useExamProctor({
    enabled: stage === 'taking' && Boolean(isExam),
    settings: test?.settings,
    onCopyBlocked: showCopyBlockedCue,
    onLimitExceeded: () => {
      void submitFnRef.current();
    },
  });

  // Load test by share code
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!shareCode) {
        const message = 'This exam link is missing a share code.';
        console.error('SayarCheck: student portal link is missing a share code.');
        if (cancelled) return;
        setTest(null);
        setLoadError(message);
        setStage('not_found');
        return;
      }
      if (!cancelled) {
        setStage('loading');
        setLoadError(null);
      }
      try {
        const loaded = await getTestByShareCode(shareCode, !isFirebaseConfigured);
        if (cancelled) return;
        if (!loaded) {
          setTest(null);
          setLoadError(
            `No published exam found for share code "${shareCode.trim().toUpperCase()}".`
          );
          setStage('not_found');
          return;
        }
        if (loaded.status === 'closed' && !isPreview) {
          setTest(loaded);
          setStage('closed');
          return;
        }

        setTest(loaded);

        const draft = loadStudentDraft(loaded.shareCode);
        if (draft && draft.studentName && !isPreview) {
          setStudentName(draft.studentName);
          setStudentRef(queryStudentRef || draft.studentRef || '');
          setAssignId(queryAssign || draft.assign || '');
          setAnswers(draft.answers ?? {});
          setFlaggedIds(draft.flaggedIds ?? []);
          setStartedAt(draft.startedAt);
          setAttemptSeed(draft.attemptSeed || generateId('att'));
          setDraftRestored(true);
        } else {
          setAttemptSeed(generateId('att'));
          if (queryStudentRef && !isPreview) {
            setStudentRef(queryStudentRef);
          }
          if (queryAssign && !isPreview) {
            setAssignId(queryAssign);
          }
        }

        setStage('join');
      } catch (error) {
        if (cancelled) return;
        const message = formatIntegrationError(
          error,
          'Unable to load this exam link.'
        );
        console.error(
          `SayarCheck: failed to load shared exam "${shareCode}":`,
          error
        );
        setTest(null);
        setLoadError(message);
        setStage('not_found');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [shareCode, isPreview, queryStudentRef, queryAssign]);

  // Keep the SayarLog link context in sync on the join screen.
  useEffect(() => {
    if (queryStudentRef && !isPreview) {
      setStudentRef(queryStudentRef);
    }
  }, [queryStudentRef, isPreview]);

  useEffect(() => {
    if (queryAssign && !isPreview) {
      setAssignId(queryAssign);
    }
  }, [queryAssign, isPreview]);

  useEffect(() => {
    if (queryStudentCode && !isPreview) {
      setStudentCode(queryStudentCode);
    }
  }, [queryStudentCode, isPreview]);

  // Deterministic per-attempt ordering of questions & options
  const orderedSections = useMemo(() => {
    if (!test) return [];
    const shuffleQs = Boolean(test.settings.shuffleQuestions);
    const shuffleOpts = Boolean(test.settings.shuffleOptions);
    return test.sections.map((sec) => {
      const qs = shuffleQs
        ? shuffleArraySeeded(sec.questions, `${attemptSeed}:sec:${sec.id}`)
        : sec.questions;
      const mappedQs = shuffleOpts
        ? qs.map((q) => {
            if (
              q.options &&
              q.options.length > 1 &&
              (q.type === 'mcq_single' || q.type === 'mcq_multi' || q.type === 'dropdown')
            ) {
              return {
                ...q,
                options: shuffleArraySeeded(q.options, `${attemptSeed}:opt:${q.id}`),
              };
            }
            return q;
          })
        : qs;
      return { ...sec, questions: mappedQs };
    });
  }, [test, attemptSeed]);

  const allQuestions: Question[] = useMemo(
    () => orderedSections.flatMap((s) => s.questions),
    [orderedSections]
  );

  useEffect(() => {
    if (stage === 'taking' && !activeQuestionId && allQuestions.length > 0) {
      setActiveQuestionId(allQuestions[0].id);
    }
  }, [stage, activeQuestionId, allQuestions]);

  const answeredCount = useMemo(
    () => allQuestions.filter((q) => isQuestionAnswered(q, answers[q.id])).length,
    [allQuestions, answers]
  );

  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);
  const flaggedCount = useMemo(
    () => allQuestions.filter((q) => flaggedSet.has(q.id)).length,
    [allQuestions, flaggedSet]
  );

  const progressPercent =
    allQuestions.length > 0
      ? Math.round((answeredCount / allQuestions.length) * 100)
      : 0;

  const anySideBySideReading = useMemo(() => {
    if (!test) return false;
    return orderedSections.some((section) => {
      const hasPassage = Boolean(section.passage?.trim());
      if (!hasPassage || !resolveSideBySideReading(test, section)) return false;
      return (readingLayout[section.id] ?? 'split') === 'split';
    });
  }, [test, orderedSections, readingLayout]);

  // Best run of consecutive correct answers in Quiz instant-feedback mode
  const quizStreak = useMemo(() => {
    if (!isQuiz) return 0;
    let best = 0;
    let current = 0;
    for (const q of allQuestions) {
      if (isManualReviewQuestion(q.type) || !checkedMap[q.id]) continue;
      const res = gradeQuestion(q, answers[q.id]);
      if (res.isCorrect) {
        current += 1;
        best = Math.max(best, current);
      } else {
        current = 0;
      }
    }
    return best;
  }, [allQuestions, answers, checkedMap, isQuiz]);

  // Save draft on answer or flag change
  useEffect(() => {
    if (stage !== 'taking' || !test || isPreview) return;
    saveStudentDraft(test.shareCode, {
      studentName,
      studentRef: studentRef.trim() || undefined,
      assign: assignId.trim() || undefined,
      answers,
      flaggedIds,
      attemptSeed,
      startedAt,
      savedAt: new Date().toISOString(),
    });
    setDraftSavedAt(Date.now());
  }, [
    answers,
    flaggedIds,
    stage,
    test,
    studentName,
    studentRef,
    assignId,
    startedAt,
    attemptSeed,
    isPreview,
  ]);

  const submitTest = useCallback(async () => {
    if (!test || submittedRef.current) return;
    setSubmitError(null);
    setShowConfirmModal(false);

    const testId = (test.id || '').trim();
    const ownerId = (test.ownerId || '').trim();
    if (!testId || !ownerId) {
      const message =
        'This test link is missing required test information. Please ask your teacher for a new link.';
      console.error(
        'SayarCheck: submission blocked — missing test/owner id.',
        { testId, ownerId }
      );
      setSubmitError(message);
      toast(message, 'error');
      return;
    }

    submittedRef.current = true;
    setSubmitting(true);
    try {
      const summary = gradeSubmission(test, answers);
      const log = isExam ? proctor.getIntegrityLog() : undefined;
      const trimmedStudentRef = studentRef.trim();
      const trimmedStudentCode = queryStudentCode || studentCode.trim();
      const record: Submission = {
        id: generateId('sub'),
        testId,
        ownerId,
        studentName: studentName.trim() || 'Student',
        answers: stripUndefinedProperties(answers ?? {}),
        autoScore: summary.autoScore,
        manualScore: summary.manualScore,
        totalPossibleScore: summary.totalPossibleScore,
        percentage: summary.percentage,
        skillBreakdown: summary.skillBreakdown,
        status: summary.status,
        startedAt: startedAt || new Date().toISOString(),
        submittedAt: new Date().toISOString(),
      };
      if (trimmedStudentRef) record.studentRef = trimmedStudentRef;
      if (trimmedStudentCode) record.studentCode = trimmedStudentCode;
      if (isExam) {
        record.integrityLog =
          log &&
          (log.events.length > 0 ||
            log.tabSwitchCount > 0 ||
            log.fullscreenExitCount > 0)
            ? log
            : { tabSwitchCount: 0, fullscreenExitCount: 0, events: [] };
      }

      const cleanRecord = stripUndefinedProperties(record);
      // Seeded demo tests are local-only even when Firebase is configured, so
      // their submissions must stay in demo storage rather than hitting rules.
      const useDemoStorage =
        !isFirebaseConfigured || ownerId === DEMO_OWNER_ID;

      if (!isPreview) {
        await saveSubmission(cleanRecord, useDemoStorage);
        if (assignId.trim()) {
          try {
            await recordFirstAttemptOnAssignment(
              assignId.trim(),
              cleanRecord,
              useDemoStorage
            );
          } catch (err) {
            console.warn('Unable to sync first attempt to SayarLog:', err);
          }
        }
        clearStudentDraft(test.shareCode);
      }
      if (proctor.isFullscreen) {
        await proctor.exitFullscreen();
      }
      setSubmission(cleanRecord);
      setStage('complete');
      if (test.mode !== 'exam') {
        soundEngine.playSfx('fanfare');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      submittedRef.current = false;
      const firebaseCode =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: unknown }).code ?? '')
          : '';
      console.error(
        `SayarCheck: failed to submit test "${testId}"${
          firebaseCode ? ` (Firebase error code: ${firebaseCode})` : ''
        }:`,
        error
      );
      const message = formatIntegrationError(
        error,
        'Unable to submit your answers. Please check your connection and try again.'
      );
      setSubmitError(message);
      toast(`Submission failed: ${message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  }, [
    test,
    answers,
    studentName,
    studentRef,
    studentCode,
    queryStudentCode,
    assignId,
    startedAt,
    isPreview,
    isExam,
    proctor,
    toast,
  ]);

  submitFnRef.current = submitTest;

  // Countdown timer
  useEffect(() => {
    if (stage !== 'taking' || !test?.settings.timeLimitMinutes || !startedAt) {
      setSecondsLeft(null);
      return;
    }

    const limitSeconds = test.settings.timeLimitMinutes * 60;
    const calcRemaining = () => {
      const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      return Math.max(0, limitSeconds - elapsed);
    };

    const initial = calcRemaining();
    setSecondsLeft(initial);
    if (initial <= 0 && test.mode === 'exam') {
      void submitTest();
      return;
    }

    const interval = window.setInterval(() => {
      const next = calcRemaining();
      setSecondsLeft(next);
      if (next > 0 && next <= 5 && test.mode !== 'exam') {
        soundEngine.playSfx('tick');
      }
      if (next <= 0) {
        window.clearInterval(interval);
        if (test.mode === 'exam') {
          void submitTest();
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [stage, test, startedAt, submitTest]);

  const scrollToQuestion = useCallback(
    (qId: string) => {
      const targetIdx = allQuestions.findIndex((q) => q.id === qId);
      setActiveQuestionId(qId);
      if (viewMode === 'focus') {
        if (targetIdx >= 0) {
          setFocusDirection(targetIdx >= focusIndex ? 1 : -1);
          setFocusIndex(targetIdx);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(`student-q-${qId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    [allQuestions, viewMode, focusIndex]
  );

  const goToFocusIndex = useCallback(
    (nextIndex: number) => {
      if (allQuestions.length === 0) return;
      const clamped = Math.max(0, Math.min(allQuestions.length - 1, nextIndex));
      setFocusDirection(clamped >= focusIndex ? 1 : -1);
      setFocusIndex(clamped);
      setActiveQuestionId(allQuestions[clamped].id);
      setNavigatorOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [allQuestions, focusIndex]
  );

  const switchViewMode = (next: 'scroll' | 'focus') => {
    setViewMode(next);
    if (next === 'focus') {
      const currentIdx = activeQuestionId
        ? allQuestions.findIndex((q) => q.id === activeQuestionId)
        : 0;
      setFocusIndex(currentIdx >= 0 ? currentIdx : 0);
    } else {
      setNavigatorOpen(false);
      window.setTimeout(() => {
        if (activeQuestionId) {
          const el = document.getElementById(`student-q-${activeQuestionId}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 80);
    }
  };

  // Keyboard Next / Prev navigation inside the test room
  useEffect(() => {
    if (stage !== 'taking' || allQuestions.length === 0) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (showConfirmModal || proctor.warning) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const moveBy = (delta: number) => {
        const curIdx = activeQuestionId
          ? allQuestions.findIndex((q) => q.id === activeQuestionId)
          : 0;
        const safeIdx = curIdx >= 0 ? curIdx : 0;
        const nextIdx = Math.max(0, Math.min(allQuestions.length - 1, safeIdx + delta));
        if (nextIdx !== curIdx || !activeQuestionId) {
          scrollToQuestion(allQuestions[nextIdx].id);
        }
      };

      if (e.altKey && (e.key.toLowerCase() === 'n' || e.key === 'ArrowRight')) {
        e.preventDefault();
        moveBy(1);
      } else if (e.altKey && (e.key.toLowerCase() === 'p' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        moveBy(-1);
      } else if (!isTyping && e.key === 'ArrowRight') {
        moveBy(1);
      } else if (!isTyping && e.key === 'ArrowLeft') {
        moveBy(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, allQuestions, activeQuestionId, showConfirmModal, proctor.warning, scrollToQuestion]);

  const handleStart = async (e: FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !test) return;

    const needsRuleGate =
      test.mode === 'exam' &&
      Boolean(
        test.settings.requireFullscreen ||
          test.settings.detectTabSwitches ||
          test.settings.blockCopyPaste
      );
    if (needsRuleGate && !rulesAccepted) return;

    if (test.mode === 'exam' && test.settings.requireFullscreen) {
      await proctor.enterFullscreen();
    }

    if (!startedAt) {
      setStartedAt(new Date().toISOString());
    }
    proctor.resetLog();
    submittedRef.current = false;
    setSubmitError(null);
    setStage('taking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnswerChange = (qId: string, val: AnswerValue | undefined) => {
    setActiveQuestionId(qId);
    setAnswers((prev) => {
      const next = { ...prev };
      if (val === undefined) delete next[qId];
      else next[qId] = val;
      return next;
    });
    if (checkedMap[qId]) {
      setCheckedMap((prev) => ({ ...prev, [qId]: false }));
    }
    if (val !== undefined && test?.mode !== 'exam') {
      const question = allQuestions.find((q) => q.id === qId);
      const silentTypes: Question['type'][] = [
        'short_answer',
        'long_answer',
        'audio_response',
      ];
      if (question && !silentTypes.includes(question.type)) {
        soundEngine.playSfx('select');
      }
    }
  };

  const handleCheckQuestion = (question: Question) => {
    setCheckedMap((prev) => ({ ...prev, [question.id]: true }));
    if (test?.mode === 'exam') return;
    const result = gradeQuestion(question, answers[question.id]);
    soundEngine.playSfx(result.isCorrect ? 'correct' : 'wrong');
  };

  const toggleFlag = (qId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  // Loading state
  if (stage === 'loading') {
    return (
      <div className="min-h-screen bg-brand-canvas flex items-center justify-center">
        <div
          lang={isMyUI ? 'my' : 'en'}
          className={`glass-pill flex items-center gap-3 rounded-full px-5 py-3 text-sm font-semibold text-[#575B66] ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          <Loader2 className="h-5 w-5 animate-spin text-[#6E2430]" />
          {pickText(PORTAL_STRINGS.room.loading, locale)}
        </div>
      </div>
    );
  }

  // Not found
  if (stage === 'not_found' || !test) {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col items-center justify-center px-4 text-center">
        <Logo size="lg" />
        <div className="glass-card mt-8 max-w-md rounded-3xl p-8">
          <div className="flex justify-center mb-4">
            <LanguageSwitcher locale={locale} onChange={handleLocaleChange} compact />
          </div>
          <AlertCircle className="mx-auto h-10 w-10 text-[#A8323E]" />
          <h1
            lang={isMyUI ? 'my' : 'en'}
            className={`mt-3 text-xl font-bold text-[#1E2028] ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.notFound.title, locale)}
          </h1>
          <p className="mt-2 text-sm text-[#575B66]">
            <span className="font-mono font-bold text-[#6E2430]">{shareCode}</span>
          </p>
          {loadError && (
            <p
              role="alert"
              className="mt-3 rounded-2xl border border-[#A8323E]/25 bg-[#A8323E]/8 px-4 py-3 text-xs font-medium text-[#6E2430] break-words"
            >
              {loadError}
            </p>
          )}
          <Link
            to="/"
            lang={isMyUI ? 'my' : 'en'}
            className={`btn-brand mt-6 inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            {pickText(PORTAL_STRINGS.notFound.backHome, locale)}
          </Link>
        </div>
      </div>
    );
  }

  const totalQs = flattenQuestions(test).length;
  const totalPts = computeTotalPossibleScore(test);

  const testTitleData = resolveContent(test.title, test.titleMy, locale);
  const testDescData = resolveContent(test.description, test.descriptionMy, locale);

  // Closed
  if (stage === 'closed') {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col items-center justify-center px-4 text-center">
        <Logo size="lg" />
        <div className="glass-card mt-8 max-w-md rounded-3xl p-8">
          <div className="flex justify-center mb-4">
            <LanguageSwitcher locale={locale} onChange={handleLocaleChange} compact />
          </div>
          <ModeBadge mode={test.mode} locale={locale} />
          <h1
            lang={testTitleData.primaryLang}
            className={`mt-4 text-xl font-bold text-[#1E2028] ${
              testTitleData.primaryLang === 'my' ? 'font-my' : ''
            }`}
          >
            {testTitleData.primary}
          </h1>
          <p
            lang={isMyUI ? 'my' : 'en'}
            className={`mt-2 text-sm text-[#575B66] ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.closed.message, locale)}
          </p>
          <Link
            to="/"
            lang={isMyUI ? 'my' : 'en'}
            className={`glass-pill mt-6 inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/30 ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            {pickText(PORTAL_STRINGS.closed.backHome, locale)}
          </Link>
        </div>
      </div>
    );
  }

  const pageBg = isQuiz
    ? 'bg-quiz-canvas'
    : isExam
    ? 'bg-exam-canvas'
    : 'bg-assessment-canvas';

  const primaryBtnClass = isQuiz
    ? 'rounded-2xl bg-[#C86D2D] hover:bg-[#B25C20] text-white shadow-md shadow-[#C86D2D]/25'
    : isExam
    ? 'rounded-xl bg-[#261C21] hover:bg-[#6E2430] text-[#F5F1E8] shadow-md shadow-[#261C21]/20'
    : 'rounded-2xl bg-[#2D6A6E] hover:bg-[#225256] text-white shadow-md shadow-[#2D6A6E]/20';

  const startLabel = draftRestored
    ? PORTAL_STRINGS.join.resumeTest
    : isQuiz
    ? PORTAL_STRINGS.join.startQuiz
    : isExam && test.settings.requireFullscreen
    ? PORTAL_STRINGS.join.enterFullscreenStart
    : isExam
    ? PORTAL_STRINGS.join.startExam
    : PORTAL_STRINGS.join.startAssessment;

  const submitLabel = isQuiz
    ? PORTAL_STRINGS.room.submitQuiz
    : isExam
    ? PORTAL_STRINGS.room.submitExam
    : PORTAL_STRINGS.room.submitAssessment;

  const examRulesList: string[] = [];
  if (isExam) {
    if (test.settings.requireFullscreen) {
      examRulesList.push(pickText(PORTAL_STRINGS.join.examRuleFullscreen, locale));
    }
    if (test.settings.detectTabSwitches) {
      examRulesList.push(
        pickText(
          PORTAL_STRINGS.join.examRuleTabSwitch(test.settings.maxTabSwitches ?? 3),
          locale
        )
      );
    }
    if (test.settings.blockCopyPaste) {
      examRulesList.push(pickText(PORTAL_STRINGS.join.examRuleCopyPaste, locale));
    }
    if (test.settings.shuffleOptions) {
      examRulesList.push(pickText(PORTAL_STRINGS.join.examRuleShuffle, locale));
    }
  }
  const hasExamRuleGate = isExam && examRulesList.length > 0;

  // JOIN SCREEN
  if (stage === 'join') {
    return (
      <div className={`min-h-screen ${pageBg} flex flex-col ${isExam ? 'exam-calm' : ''}`}>
        {isPreview && (
          <div
            lang={isMyUI ? 'my' : 'en'}
            className={`bg-brand-gradient px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-2 ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            {pickText(PORTAL_STRINGS.join.previewBanner, locale)}
          </div>
        )}

        <header className="px-4 py-5 sm:px-8 flex flex-wrap items-center justify-between gap-3 max-w-5xl w-full mx-auto">
          <Link to="/">
            <Logo size="md" subtle={isExam} />
          </Link>
          <div className="flex items-center gap-2.5">
            <SoundTogglePills mode={test.mode} compact />
            <LanguageSwitcher
              locale={locale}
              onChange={handleLocaleChange}
              tone={test.mode}
            />
            <span className="glass-pill hidden sm:inline font-mono text-xs font-bold text-[#6E2430] rounded-full px-3 py-1.5">
              {test.shareCode}
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-8">
          <div
            className={`w-full max-w-xl animate-fade-in-up p-6 sm:p-9 ${
              isExam ? 'glass-card-exam rounded-3xl' : 'glass-card rounded-3xl'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <ModeBadge mode={test.mode} locale={locale} />
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`glass-pill inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-medium text-[#575B66] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {test.settings.timeLimitMinutes
                  ? `${test.settings.timeLimitMinutes} ${pickText(
                      PORTAL_STRINGS.join.timeLimit,
                      locale
                    )}`
                  : isMyUI
                  ? `${estimateMinutes(test)} ${PORTAL_STRINGS.join.approxTime.my}`
                  : `~${estimateMinutes(test)} ${PORTAL_STRINGS.join.approxTime.en}`}
              </span>
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-medium text-[#575B66] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {totalQs} {pickText(PORTAL_STRINGS.join.questions, locale)} ·{' '}
                {formatPointsLabel(totalPts, locale)}
              </span>
            </div>

            <div className="space-y-1">
              <h1
                lang={testTitleData.primaryLang}
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E2028] ${
                  testTitleData.primaryLang === 'my' ? 'font-my' : ''
                }`}
              >
                {testTitleData.primary}
              </h1>
              {testTitleData.secondary && (
                <p lang="my" className="font-my text-base font-semibold text-[#575B66]">
                  {testTitleData.secondary}
                </p>
              )}
            </div>

            {testDescData.primary && (
              <div className="mt-2.5 space-y-1">
                <p
                  lang={testDescData.primaryLang}
                  className={`text-sm text-[#575B66] ${
                    testDescData.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
                  }`}
                >
                  {testDescData.primary}
                </p>
                {testDescData.secondary && (
                  <p lang="my" className="font-my text-xs text-[#575B66]/85">
                    {testDescData.secondary}
                  </p>
                )}
              </div>
            )}

            {draftRestored && (
              <div
                lang={isMyUI ? 'my' : 'en'}
                className={`mt-4 rounded-2xl border border-[#2D6A6E]/30 bg-[#DCECEF]/80 px-4 py-2.5 text-xs font-medium text-[#235457] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.join.draftFound, locale)}
              </div>
            )}

            {/* Bilingual Exam Rules & Fullscreen Gate */}
            {hasExamRuleGate && (
              <div className="mt-5 rounded-2xl border border-[#6E2430]/25 bg-[#F5F1E8]/85 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#6E2430]">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span lang={isMyUI ? 'my' : 'en'} className={isMyUI ? 'font-my' : 'uppercase tracking-wider'}>
                    {pickText(PORTAL_STRINGS.join.examRulesTitle, locale)}
                  </span>
                </div>
                <ul className="space-y-2 text-xs text-[#1E2028]">
                  {examRulesList.map((rule, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#6E2430]" />
                      <span lang={isMyUI ? 'my' : 'en'} className={isMyUI ? 'font-my' : 'leading-relaxed'}>
                        {rule}
                      </span>
                    </li>
                  ))}
                </ul>
                {locale === 'both' && (
                  <p lang="my" className="font-my text-[11px] text-[#575B66] border-t border-[#1E2028]/10 pt-2">
                    {PORTAL_STRINGS.join.examRulesTitle.my} — {PORTAL_STRINGS.join.examRuleFullscreen.my}
                  </p>
                )}
                <label className="flex items-start gap-2.5 pt-2 border-t border-[#1E2028]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rulesAccepted}
                    onChange={(e) => setRulesAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                  />
                  <span
                    lang={isMyUI ? 'my' : 'en'}
                    className={`text-xs font-semibold text-[#1E2028] ${isMyUI ? 'font-my' : 'leading-snug'}`}
                  >
                    {pickText(PORTAL_STRINGS.join.examRuleAcknowledge, locale)}
                  </span>
                </label>
              </div>
            )}

            <form onSubmit={handleStart} className="mt-6 space-y-4">
              <div>
                <label
                  lang={isMyUI ? 'my' : 'en'}
                  className={`block text-xs font-bold text-[#575B66] mb-1.5 ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.join.nameLabel, locale)}
                  {locale === 'both' && (
                    <span lang="my" className="font-my ml-1.5 font-medium text-[#575B66]/75">
                      ({PORTAL_STRINGS.join.nameLabel.my.replace(' *', '')})
                    </span>
                  )}
                </label>
                <input
                  required
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={pickText(PORTAL_STRINGS.join.namePlaceholder, locale)}
                  lang={isMyUI ? 'my' : 'en'}
                  className={`input-glass w-full rounded-2xl px-4 py-3 text-sm font-medium ${
                    isMyUI ? 'font-my' : ''
                  }`}
                />
              </div>

              <div>
                <label
                  lang={isMyUI ? 'my' : 'en'}
                  className={`block text-xs font-semibold text-[#575B66] mb-1.5 ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {pickText(PORTAL_STRINGS.join.refLabel, locale)}
                </label>
                <input
                  type="text"
                  value={studentRef}
                  onChange={(e) => setStudentRef(e.target.value)}
                  placeholder={pickText(PORTAL_STRINGS.join.refPlaceholder, locale)}
                  lang={isMyUI ? 'my' : 'en'}
                  className={`input-glass w-full rounded-2xl px-4 py-2.5 text-sm ${
                    isMyUI ? 'font-my' : ''
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={hasExamRuleGate && !rulesAccepted}
                lang={isMyUI ? 'my' : 'en'}
                className={`w-full inline-flex items-center justify-center gap-2 py-3.5 text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isMyUI ? 'font-my' : ''
                } ${primaryBtnClass}`}
              >
                {isExam && test.settings.requireFullscreen && (
                  <Maximize2 className="h-4 w-4 shrink-0" />
                )}
                <span>{pickText(startLabel, locale)}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </form>

            {isExam && (
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`mt-4 text-[11px] text-center text-[#575B66] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.join.examRule, locale)}
              </p>
            )}
          </div>
        </main>
      </div>
    );
  }

  // COMPLETION SCREEN
  if (stage === 'complete' && submission) {
    const hasPendingReview = submission.status === 'pending_review';
    const passTarget = test.settings.passScorePercent ?? 60;
    const passed = submission.percentage >= passTarget;
    const activeSkills = ALL_SKILLS.filter(
      (sk) => submission.skillBreakdown[sk]?.total > 0
    );

    const quizMessage =
      submission.percentage >= 90
        ? PORTAL_STRINGS.complete.quizHigh
        : submission.percentage >= 70
        ? PORTAL_STRINGS.complete.quizMid
        : PORTAL_STRINGS.complete.quizLow;

    return (
      <div className={`min-h-screen ${pageBg} py-8 px-4 ${isExam ? 'exam-calm' : ''}`}>
        <ConfettiBurst active={Boolean(isQuiz) && !isExam && !hasPendingReview} />

        <div className="mx-auto max-w-2xl space-y-6 animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Logo size="md" subtle={isExam} />
            <div className="flex items-center gap-2">
              <SoundTogglePills mode={test.mode} compact />
              <LanguageSwitcher
                locale={locale}
                onChange={handleLocaleChange}
                compact
                tone={test.mode}
              />
            </div>
          </div>

          <div
            className={`relative overflow-hidden p-7 sm:p-9 text-center ${
              isExam ? 'glass-card-exam rounded-3xl' : 'glass-card rounded-3xl'
            }`}
          >
            {/* Certificate-style Myanmar cultural watermark header */}
            {!isExam && (
              <>
                <LotusMandala className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 text-[var(--sc-primary)] opacity-[0.07]" />
                <LotusMandala className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 text-[var(--sc-complement)] opacity-[0.06]" />
                <KanoteCorner className="pointer-events-none absolute left-2.5 top-2.5 h-14 w-14 text-[var(--sc-primary)] opacity-[0.16]" />
                <KanoteCorner className="pointer-events-none absolute right-2.5 top-2.5 h-14 w-14 -scale-x-100 text-[var(--sc-primary)] opacity-[0.16]" />
                <KanoteCorner className="pointer-events-none absolute bottom-2.5 left-2.5 h-14 w-14 -scale-y-100 text-[var(--sc-primary)] opacity-[0.16]" />
                <KanoteCorner className="pointer-events-none absolute bottom-2.5 right-2.5 h-14 w-14 -scale-100 text-[var(--sc-primary)] opacity-[0.16]" />
              </>
            )}
            <div className="relative">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                isQuiz
                  ? 'bg-[#F6E6D4] text-[#C86D2D]'
                  : hasPendingReview
                  ? 'bg-[#6E2430]/12 text-[#6E2430]'
                  : 'bg-[#DCECEF] text-[#2D6A6E]'
              }`}
            >
              {isQuiz ? (
                <Trophy className="h-8 w-8" />
              ) : (
                <CheckCircle2 className="h-8 w-8" />
              )}
            </div>

            <div className="mt-4">
              <ModeBadge mode={test.mode} locale={locale} />
            </div>

            <h1
              lang={isMyUI ? 'my' : 'en'}
              className={`mt-4 text-2xl sm:text-3xl font-extrabold text-[#1E2028] ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              {hasPendingReview
                ? pickText(PORTAL_STRINGS.complete.submittedTitle, locale)
                : isQuiz
                ? pickText(quizMessage, locale)
                : pickText(PORTAL_STRINGS.complete.allDoneTitle, locale)}
            </h1>

            {!hasPendingReview && !isExam && (
              <p className="mt-2 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-full border border-[var(--sc-primary)]/15 bg-[var(--sc-surface-tint)] px-3.5 py-1 text-xs font-semibold text-[var(--sc-primary)]">
                <span lang="my" className="font-my">
                  {submission.percentage >= 80
                    ? 'အရမ်းတော်တယ်!'
                    : submission.percentage >= 50
                    ? 'ကောင်းမွန်ပါတယ်!'
                    : 'ဆက်ကြိုးစားပါ!'}
                </span>
                <span>
                  {submission.percentage >= 80
                    ? 'Brilliant work!'
                    : submission.percentage >= 50
                    ? 'Well done!'
                    : 'Keep going!'}
                </span>
              </p>
            )}
            {!isExam && (
              <WovenBorder className="pointer-events-none mx-auto mt-3 h-3 w-full max-w-xs text-[var(--sc-primary)] opacity-25" />
            )}

            <p
              lang={isMyUI ? 'my' : 'en'}
              className={`mt-2 text-sm text-[#575B66] max-w-md mx-auto ${
                isMyUI ? 'font-my' : 'leading-relaxed'
              }`}
            >
              {hasPendingReview
                ? pickText(PORTAL_STRINGS.complete.pendingReviewMessage, locale)
                : pickText(
                    PORTAL_STRINGS.complete.completedMessage(
                      testTitleData.primary,
                      submission.studentName
                    ),
                    locale
                  )}
            </p>
            {locale === 'both' && hasPendingReview && (
              <p lang="my" className="font-my mt-1 text-xs text-[#575B66]/85 max-w-md mx-auto">
                {PORTAL_STRINGS.complete.pendingReviewMessage.my}
              </p>
            )}

            {!hasPendingReview && (
              <div className="mt-6 flex flex-col items-center">
                <span
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-xs font-bold text-[#575B66] ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.complete.yourScore, locale)}
                </span>
                <div className="mt-2">
                  <ScoreRing
                    percentage={submission.percentage}
                    passed={passed}
                    tone={isExam ? 'exam' : 'neutral'}
                    ariaLabel={`${Math.round(submission.percentage)}%`}
                  />
                </div>
                {showMyDigits && (
                  <span
                    lang="my"
                    className="font-my mt-1 text-xs font-semibold text-[var(--sc-primary)]/80"
                  >
                    {toMyanmarDigits(submission.percentage)}%
                  </span>
                )}
                <span
                  lang={isMyUI ? 'my' : 'en'}
                  className={`mt-1 text-xs font-medium text-[#575B66] ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {submission.autoScore + submission.manualScore} /{' '}
                  {submission.totalPossibleScore}{' '}
                  {pickText(PORTAL_STRINGS.join.points, locale)}
                  {showMyDigits && (
                    <span lang="my" className="font-my ml-1 opacity-75">
                      ({toMyanmarDigits(submission.autoScore + submission.manualScore)} /{' '}
                      {toMyanmarDigits(submission.totalPossibleScore)})
                    </span>
                  )}
                </span>
              </div>
            )}

            {!hasPendingReview && activeSkills.length > 0 && (
              <div className="mt-6 text-left rounded-2xl border border-[#1E2028]/10 bg-white/60 p-4 space-y-2.5">
                <p
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-[11px] font-bold text-[#575B66] ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.complete.skillBreakdown, locale)}
                </p>
                {activeSkills.map((sk, skIdx) => {
                  const data = submission.skillBreakdown[sk];
                  const pct =
                    data.total > 0 ? Math.round((data.earned / data.total) * 100) : 0;
                  return (
                    <div key={sk}>
                      <div className="flex justify-between text-xs mb-1">
                        <span
                          lang={isMyUI ? 'my' : 'en'}
                          className={`font-semibold text-[#1E2028] ${
                            isMyUI ? 'font-my' : ''
                          }`}
                        >
                          {locale === 'both'
                            ? `${PORTAL_STRINGS.skills[sk].en} · ${PORTAL_STRINGS.skills[sk].my}`
                            : pickText(PORTAL_STRINGS.skills[sk], locale)}
                        </span>
                        <span className="text-[#575B66]">
                          {data.earned}/{data.total} ({pct}%)
                          {showMyDigits && (
                            <span lang="my" className="font-my ml-1 opacity-75">
                              ({toMyanmarDigits(data.earned)}/{toMyanmarDigits(data.total)})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#1E2028]/8 overflow-hidden">
                        <div
                          className={`h-full rounded-full progress-elastic animate-bar-fill ${
                            isQuiz ? 'bg-[#C86D2D]' : 'bg-[#2D6A6E]'
                          }`}
                          style={
                            {
                              width: `${pct}%`,
                              ['--bar-delay' as string]: skIdx,
                            } as CSSProperties
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {isPreview && (
                <button
                  type="button"
                  onClick={() => {
                    submittedRef.current = false;
                    setAnswers({});
                    setCheckedMap({});
                    setFlaggedIds([]);
                    setRulesAccepted(false);
                    setStartedAt('');
                    setSubmitError(null);
                    setReadingLayout({});
                    setAttemptSeed(generateId('att'));
                    proctor.resetLog();
                    setStage('join');
                  }}
                  lang={isMyUI ? 'my' : 'en'}
                  className={`glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-[#1E2028] cursor-pointer ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  <RotateCcw className="h-4 w-4" />
                  {pickText(PORTAL_STRINGS.complete.restartPreview, locale)}
                </button>
              )}
              <Link
                to="/"
                lang={isMyUI ? 'my' : 'en'}
                className={`btn-brand inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.complete.doneButton, locale)}
              </Link>
            </div>
            </div>
          </div>

          {/* Quiz answer review */}
          {isQuiz && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <Sparkles className="h-4 w-4 text-[#C86D2D]" />
                <h2
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-sm font-bold text-[#1E2028] ${isMyUI ? 'font-my' : ''}`}
                >
                  {pickText(PORTAL_STRINGS.complete.answerReview, locale)}
                </h2>
              </div>
              {allQuestions.map((q, idx) => {
                const res = gradeQuestion(q, answers[q.id]);
                const qPrompt = resolveContent(q.prompt, q.promptMy, locale);
                return (
                  <div
                    key={q.id}
                    className={`glass-card rounded-2xl p-4 ${
                      res.isCorrect ? 'border-[#2D6A6E]/30' : 'border-[#A8323E]/30'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {res.isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2D6A6E] mt-0.5" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-[#A8323E] mt-0.5" />
                      )}
                      <div className="flex-1 text-sm space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            lang={qPrompt.primaryLang}
                            className={`font-semibold text-[#1E2028] ${
                              qPrompt.primaryLang === 'my' ? 'font-my' : ''
                            }`}
                          >
                            {idx + 1}. {qPrompt.primary}
                          </span>
                          <span
                            lang={isMyUI ? 'my' : 'en'}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              res.isCorrect
                                ? 'bg-[#DCECEF] text-[#235457]'
                                : 'bg-[#A8323E]/12 text-[#6E2430]'
                            }`}
                          >
                            {res.isCorrect
                              ? pickText(PORTAL_STRINGS.complete.correctBadge, locale)
                              : pickText(PORTAL_STRINGS.complete.incorrectBadge, locale)}
                          </span>
                        </div>
                        {qPrompt.secondary && (
                          <p lang="my" className="font-my text-xs text-[#575B66]">
                            {qPrompt.secondary}
                          </p>
                        )}
                        <p className="text-xs text-[#575B66]">
                          <span lang={isMyUI ? 'my' : 'en'} className={isMyUI ? 'font-my' : ''}>
                            {pickText(PORTAL_STRINGS.complete.yourAnswer, locale)}
                          </span>{' '}
                          <span className="font-semibold text-[#1E2028]">
                            {getAnswerDisplay(q, answers[q.id])}
                          </span>
                        </p>
                        {!res.isCorrect && (
                          <p className="text-xs text-[#235457]">
                            <span lang={isMyUI ? 'my' : 'en'} className={isMyUI ? 'font-my' : ''}>
                              {pickText(PORTAL_STRINGS.complete.correctAnswer, locale)}
                            </span>{' '}
                            <span className="font-semibold">
                              {getCorrectAnswerDisplay(q)}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // TEST ROOM (TAKING)
  const criticalTime = secondsLeft !== null && secondsLeft < 120;
  const warningTime = secondsLeft !== null && secondsLeft <= 300 && !criticalTime;
  const unansweredCount = allQuestions.length - answeredCount;
  let runningQNum = 0;

  return (
    <div
      className={`min-h-screen ${pageBg} flex flex-col ${
        isExam ? 'exam-calm' : ''
      } ${isExam && test.settings.blockCopyPaste ? 'select-none' : ''}`}
    >
      {isPreview && (
        <div
          lang={isMyUI ? 'my' : 'en'}
          className={`bg-brand-gradient px-4 py-1.5 text-center text-[11px] font-semibold text-white ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          {pickText(PORTAL_STRINGS.join.previewBanner, locale)}
        </div>
      )}

      {/* Sticky Focus Top Bar */}
      <header className={`sticky top-0 z-30 ${isExam ? 'glass-header-exam' : 'glass-header'}`}>
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {!isExam ? (
              <ModeBadge mode={test.mode} compact locale={locale} />
            ) : (
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#261C21] text-[#F5F1E8]">
                <Lock className="h-3.5 w-3.5" />
              </span>
            )}
            <h1
              lang={testTitleData.primaryLang}
              className={`truncate font-bold text-[#1E2028] text-sm sm:text-base ${
                testTitleData.primaryLang === 'my' ? 'font-my' : ''
              }`}
            >
              {testTitleData.primary}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <LanguageSwitcher
              locale={locale}
              onChange={handleLocaleChange}
              compact
              tone={test.mode}
            />

            {!isPreview && draftSavedAt && (
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`hidden md:inline-flex items-center gap-1 rounded-full bg-[#DCECEF]/80 border border-[#2D6A6E]/20 px-2.5 py-1 text-[11px] font-semibold text-[#235457] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                <Save className="h-3 w-3" />
                {pickText(PORTAL_STRINGS.room.autosaveActive, locale)}
              </span>
            )}

            {isExam && proctor.fullscreenSupported && (
              <button
                type="button"
                onClick={() =>
                  void (proctor.isFullscreen
                    ? proctor.exitFullscreen()
                    : proctor.enterFullscreen())
                }
                title={pickText(
                  proctor.isFullscreen
                    ? PORTAL_STRINGS.room.exitFullscreen
                    : PORTAL_STRINGS.room.enterFullscreen,
                  locale
                )}
                className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  proctor.isFullscreen
                    ? 'border-[#2D6A6E]/30 bg-[#DCECEF]/85 text-[#235457]'
                    : 'border-[#6E2430]/30 bg-[#FFFCF6] text-[#6E2430]'
                }`}
              >
                {proctor.isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden lg:inline">
                  {pickText(PORTAL_STRINGS.room.fullscreenOn, locale)}
                </span>
              </button>
            )}

            {secondsLeft !== null && (
              <div
                title={pickText(PORTAL_STRINGS.room.timeLeft, locale)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs sm:text-sm font-bold ${
                  criticalTime
                    ? 'border-[#A8323E] bg-[#A8323E] text-white animate-pulse-crimson'
                    : warningTime
                    ? 'border-[#C86D2D]/50 bg-[#F6E6D4] text-[#9A4E1A]'
                    : isExam
                    ? 'border-[#261C21] bg-[#261C21] text-[#F5F1E8]'
                    : 'glass-pill text-[#1E2028]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                {formatDuration(secondsLeft)}
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowConfirmModal(true)}
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                isMyUI ? 'font-my' : ''
              } ${
                isQuiz
                  ? 'rounded-full bg-[#C86D2D] text-white hover:bg-[#B25C20]'
                  : isExam
                  ? 'rounded-full bg-brand-gradient text-white shadow-sm'
                  : 'rounded-full bg-[#2D6A6E] text-white hover:bg-[#225256]'
              }`}
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {pickText(PORTAL_STRINGS.room.submit, locale)}
              </span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full bg-[#1E2028]/8">
          <div
            className={`h-full progress-elastic ${
              isQuiz ? 'bg-[#C86D2D]' : isExam ? 'bg-brand-gradient' : 'bg-[#2D6A6E]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Floating Quiz Streak Badge */}
      {isQuiz && test.settings.showInstantFeedback && quizStreak >= 2 && (
        <div
          key={quizStreak}
          className="fixed bottom-6 right-4 sm:right-6 z-40 pointer-events-none animate-streak-pop"
          aria-live="polite"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C86D2D]/35 bg-[#FFFCF6]/95 px-4 py-2 text-xs font-bold text-[#9A4E1A] shadow-xl backdrop-blur-md">
            <Flame className="h-4 w-4 shrink-0 text-[#C86D2D]" />
            <span>
              {quizStreak} in a row!{' '}
              <span lang="my" className="font-my font-semibold">
                {toMyanmarDigits(quizStreak)} ဆက်တိုက် မှန်သည်!
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Subtle Copy Blocked Banner */}
      {copyBlockedNotice && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 animate-pop-in">
          <div
            lang={isMyUI ? 'my' : 'en'}
            className={`inline-flex items-center gap-2 rounded-full border border-[#A8323E]/40 bg-[#261C21] px-4 py-2 text-xs font-semibold text-[#F5F1E8] shadow-xl ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            <ShieldAlert className="h-4 w-4 text-[#F6E6D4]" />
            {pickText(PORTAL_STRINGS.room.copyBlockedToast, locale)}
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div
        className={`mx-auto w-full flex-1 px-4 py-6 sm:px-6 sm:py-8 ${
          isExam
            ? 'max-w-7xl lg:grid lg:grid-cols-[minmax(0,1fr)_256px] lg:gap-6'
            : anySideBySideReading
            ? 'max-w-7xl'
            : 'max-w-3xl'
        }`}
      >
        <div className="space-y-8">
          {/* Layout Mode + Sound Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <LayoutGroup id="student-view-toggle">
              <div
                className="glass-pill inline-flex items-center gap-0.5 rounded-full p-0.5"
                role="group"
                aria-label="Question layout"
              >
                {(['scroll', 'focus'] as const).map((modeOption) => {
                  const active = viewMode === modeOption;
                  return (
                    <button
                      key={modeOption}
                      type="button"
                      onClick={() => switchViewMode(modeOption)}
                      aria-pressed={active}
                      className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'text-[var(--sc-primary)]'
                          : 'sc-muted hover:sc-ink'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="student-view-pill"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface-strong)] shadow-xs"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      {modeOption === 'scroll' ? (
                        <Rows2 className="relative z-10 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Focus className="relative z-10 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="relative z-10">
                        {modeOption === 'scroll' ? 'Scroll All' : 'Focus Mode'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            {viewMode === 'focus' && allQuestions.length > 0 && (
              <>
                <span className="glass-pill inline-flex min-h-9 items-center rounded-full px-3 py-1.5 text-[11px] font-bold sc-ink">
                  {focusIndex + 1} / {allQuestions.length}
                </span>
                <button
                  type="button"
                  onClick={() => setNavigatorOpen(true)}
                  className="glass-pill press-bounce inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold sc-ink hover:text-[var(--sc-primary)] cursor-pointer"
                >
                  <List className="h-3.5 w-3.5 shrink-0" />
                  Questions
                </button>
              </>
            )}

            <div className="ml-auto">
              <SoundTogglePills mode={test.mode} compact />
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-[#A8323E]/35 bg-[#A8323E]/10 px-4 py-3 text-sm text-[#6E2430]"
            >
              <AlertCircle className="h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">Submission failed</p>
                <p className="text-xs font-medium break-words">{submitError}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitTest()}
                  className="btn-brand inline-flex min-h-9 items-center rounded-full px-3.5 py-1.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Retrying…' : 'Try again'}
                </button>
                <button
                  type="button"
                  onClick={() => setSubmitError(null)}
                  className="min-h-9 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-white/40 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Calm Skill Progress Strip for Assessment */}
          {test.mode === 'assessment' && (
            <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {Array.from(new Set(allQuestions.map((q) => q.skill))).map((sk) => {
                  const skQs = allQuestions.filter((q) => q.skill === sk);
                  const skDone = skQs.filter((q) =>
                    isQuestionAnswered(q, answers[q.id])
                  ).length;
                  return (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/75 border border-[#2D6A6E]/18 px-3 py-1 text-xs"
                    >
                      <span
                        lang={isMyUI ? 'my' : 'en'}
                        className={`font-semibold text-[#1E2028] ${
                          isMyUI ? 'font-my' : ''
                        }`}
                      >
                        {pickText(PORTAL_STRINGS.skills[sk], locale)}
                      </span>
                      <span className="text-[#575B66]">
                        {skDone}/{skQs.length}
                        {showMyDigits && (
                          <span lang="my" className="font-my ml-1 opacity-75">
                            ({toMyanmarDigits(skDone)}/{toMyanmarDigits(skQs.length)})
                          </span>
                        )}
                      </span>
                    </span>
                  );
                })}
              </div>
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-bold text-[#2D6A6E] ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.completePct(progressPercent), locale)}
                {showMyDigits && (
                  <span lang="my" className="font-my ml-1 opacity-75">
                    ({toMyanmarDigits(progressPercent)}%)
                  </span>
                )}
              </span>
            </div>
          )}

          {/* Exam Mode subtle keyboard tip */}
          {isExam && (
            <div
              lang={isMyUI ? 'my' : 'en'}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#261C21]/10 bg-[#FFFCF6]/70 px-4 py-2 text-[11px] text-[#575B66] ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Keyboard className="h-3.5 w-3.5 text-[#6E2430]" />
                {pickText(PORTAL_STRINGS.room.keyboardHint, locale)}
              </span>
              {proctor.integrityLog.tabSwitchCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#A8323E]/12 px-2.5 py-0.5 font-semibold text-[#6E2430]">
                  <AlertTriangle className="h-3 w-3" />
                  Switches: {proctor.integrityLog.tabSwitchCount}
                </span>
              )}
            </div>
          )}

          {/* Sections & Questions */}
          {viewMode === 'focus' && allQuestions.length > 0 ? (
            (() => {
              const focusQuestion =
                allQuestions[Math.min(focusIndex, allQuestions.length - 1)];
              const focusSection = orderedSections.find((sec) =>
                sec.questions.some((q) => q.id === focusQuestion.id)
              );
              const focusSecTitle = focusSection
                ? resolveContent(focusSection.title, focusSection.titleMy, locale)
                : null;
              const focusPassage =
                focusSection?.passage?.trim()
                  ? resolveContent(
                      focusSection.passage,
                      focusSection.passageMy,
                      locale
                    )
                  : null;
              return (
                <div className="space-y-5">
                  {focusSection && focusSecTitle && (
                    <div
                      className={`${
                        isExam
                          ? 'border-b-2 border-[#261C21] pb-2'
                          : isQuiz
                          ? 'px-1'
                          : 'border-b border-[#1E2028]/12 pb-3'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2
                          lang={focusSecTitle.primaryLang}
                          className={`font-bold text-[#1E2028] ${
                            focusSecTitle.primaryLang === 'my' ? 'font-my' : ''
                          } ${
                            isQuiz
                              ? 'text-lg'
                              : isExam
                              ? 'text-sm uppercase tracking-wide'
                              : 'text-base'
                          }`}
                        >
                          {focusSecTitle.primary}
                        </h2>
                        {!isExam && focusSection && (
                          <SkillBadge skill={focusSection.skill} locale={locale} />
                        )}
                      </div>
                    </div>
                  )}

                  {focusSection?.audioUrl && (
                    <AudioPlayer
                      src={focusSection.audioUrl}
                      maxPlays={focusSection.maxAudioPlays}
                      storageKey={`sayarcheck_audio_${test.shareCode}_sec_${focusSection.id}`}
                      locale={locale}
                      mode={test.mode}
                    />
                  )}

                  {focusPassage && (
                    <details
                      open
                      className={`p-4 sm:p-5 ${
                        isExam
                          ? 'glass-card-exam rounded-2xl'
                          : 'glass-card rounded-3xl'
                      }`}
                    >
                      <summary
                        lang={isMyUI ? 'my' : 'en'}
                        className={`flex cursor-pointer items-center gap-2 text-xs font-bold text-[#575B66] ${
                          locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#6E2430]" />
                        {pickText(PORTAL_STRINGS.room.readingPassage, locale)}
                      </summary>
                      <p
                        lang={focusPassage.primaryLang}
                        className={`mt-3 max-h-56 overflow-y-auto whitespace-pre-line text-sm text-[#1E2028] ${
                          focusPassage.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
                        } ${
                          isExam && test.settings.blockCopyPaste ? 'select-none' : ''
                        }`}
                      >
                        {focusPassage.primary}
                      </p>
                      {focusPassage.secondary && (
                        <p
                          lang="my"
                          className="font-my mt-2 whitespace-pre-line text-xs text-[#575B66]"
                        >
                          {focusPassage.secondary}
                        </p>
                      )}
                    </details>
                  )}

                  <AnimatePresence mode="wait" initial={false} custom={focusDirection}>
                    <motion.div
                      key={focusQuestion.id}
                      custom={focusDirection}
                      initial={
                        reducedMotion
                          ? false
                          : { opacity: 0, x: focusDirection > 0 ? 36 : -36 }
                      }
                      animate={{ opacity: 1, x: 0 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: focusDirection > 0 ? -28 : 28 }
                      }
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 360, damping: 34 }
                      }
                    >
                      <StudentQuestionCard
                        question={focusQuestion}
                        number={focusIndex + 1}
                        totalQuestions={allQuestions.length}
                        mode={test.mode}
                        locale={locale}
                        shareCode={test.shareCode}
                        value={answers[focusQuestion.id]}
                        onChange={(val) =>
                          handleAnswerChange(focusQuestion.id, val)
                        }
                        showInstantFeedback={
                          Boolean(isQuiz) && test.settings.showInstantFeedback
                        }
                        checked={Boolean(checkedMap[focusQuestion.id])}
                        onCheck={() => handleCheckQuestion(focusQuestion)}
                        onPrev={
                          focusIndex > 0
                            ? () => goToFocusIndex(focusIndex - 1)
                            : undefined
                        }
                        onNext={
                          focusIndex < allQuestions.length - 1
                            ? () => goToFocusIndex(focusIndex + 1)
                            : undefined
                        }
                        isFlagged={flaggedSet.has(focusQuestion.id)}
                        onToggleFlag={() => toggleFlag(focusQuestion.id)}
                        isActive
                      />
                    </motion.div>
                  </AnimatePresence>

                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={focusIndex === 0}
                      onClick={() => goToFocusIndex(focusIndex - 1)}
                      lang={isMyUI ? 'my' : 'en'}
                      className={`glass-pill inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sc-ink disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
                        isMyUI ? 'font-my' : ''
                      }`}
                    >
                      <ArrowRight className="h-4 w-4 rotate-180 shrink-0" />
                      {pickText(PORTAL_STRINGS.room.previous, locale)}
                    </button>

                    <div className="flex max-w-[46%] flex-wrap items-center justify-center gap-1.5">
                      {allQuestions.map((q, idx) => {
                        const answered = isQuestionAnswered(q, answers[q.id]);
                        const flagged = flaggedSet.has(q.id);
                        const active = idx === focusIndex;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => goToFocusIndex(idx)}
                            aria-label={`Question ${idx + 1}${
                              flagged
                                ? ' flagged'
                                : answered
                                ? ' answered'
                                : ' unanswered'
                            }`}
                            aria-current={active ? 'step' : undefined}
                            className={`rounded-full transition-all cursor-pointer ${
                              active ? 'h-2.5 w-2.5 ring-2 ring-[var(--sc-primary)]/30' : 'h-2 w-2'
                            } ${
                              flagged
                                ? 'bg-[var(--sc-accent)]'
                                : answered
                                ? 'bg-[var(--sc-complement)]'
                                : 'bg-[var(--sc-border-strong)]'
                            }`}
                          />
                        );
                      })}
                    </div>

                    {focusIndex < allQuestions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => goToFocusIndex(focusIndex + 1)}
                        lang={isMyUI ? 'my' : 'en'}
                        className={`btn-brand inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold cursor-pointer ${
                          isMyUI ? 'font-my' : ''
                        }`}
                      >
                        {pickText(PORTAL_STRINGS.room.next, locale)}
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setShowConfirmModal(true)}
                        lang={isMyUI ? 'my' : 'en'}
                        className={`btn-brand inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                          isMyUI ? 'font-my' : ''
                        }`}
                      >
                        {submitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 shrink-0" />
                        )}
                        {pickText(submitLabel, locale)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            orderedSections.map((section) => {
            const secTitle = resolveContent(section.title, section.titleMy, locale);
            const hasPassage = Boolean(section.passage?.trim());
            const secPassage = hasPassage
              ? resolveContent(section.passage ?? '', section.passageMy, locale)
              : null;
            const splitEnabled =
              hasPassage && resolveSideBySideReading(test, section);
            const activeLayout =
              readingLayout[section.id] ?? (splitEnabled ? 'split' : 'stacked');
            const isSplitLayout = splitEnabled && activeLayout === 'split';

            const renderPassageCard = (extraClass = '') =>
              secPassage ? (
                <div
                  className={`p-5 sm:p-6 ${
                    isExam
                      ? 'glass-card-exam rounded-2xl'
                      : 'glass-card rounded-3xl'
                  } ${extraClass}`}
                >
                  <div
                    lang={isMyUI ? 'my' : 'en'}
                    className={`flex items-center gap-2 text-xs font-bold text-[#575B66] mb-3 ${
                      locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#6E2430]" />
                    {pickText(PORTAL_STRINGS.room.readingPassage, locale)}
                  </div>
                  <p
                    lang={secPassage.primaryLang}
                    className={`text-sm sm:text-[15px] text-[#1E2028] whitespace-pre-line ${
                      secPassage.primaryLang === 'my' ? 'font-my' : 'leading-7'
                    } ${
                      isExam && test.settings.blockCopyPaste ? 'select-none' : ''
                    }`}
                  >
                    {secPassage.primary}
                  </p>
                  {secPassage.secondary && (
                    <div className="mt-4 pt-4 border-t border-[#1E2028]/10">
                      <p
                        lang="my"
                        className="font-my text-sm text-[#575B66] whitespace-pre-line"
                      >
                        {secPassage.secondary}
                      </p>
                    </div>
                  )}
                </div>
              ) : null;

            const renderQuestionCards = () => (
              <div className="space-y-4">
                {section.questions.map((question) => {
                  runningQNum += 1;
                  const qGlobalIdx = allQuestions.findIndex(
                    (q) => q.id === question.id
                  );
                  const prevQ = qGlobalIdx > 0 ? allQuestions[qGlobalIdx - 1] : null;
                  const nextQ =
                    qGlobalIdx < allQuestions.length - 1
                      ? allQuestions[qGlobalIdx + 1]
                      : null;

                  return (
                    <StudentQuestionCard
                      key={question.id}
                      question={question}
                      number={runningQNum}
                      totalQuestions={allQuestions.length}
                      mode={test.mode}
                      locale={locale}
                      shareCode={test.shareCode}
                      value={answers[question.id]}
                      onChange={(val) => handleAnswerChange(question.id, val)}
                      showInstantFeedback={
                        Boolean(isQuiz) && test.settings.showInstantFeedback
                      }
                      checked={Boolean(checkedMap[question.id])}
                      onCheck={() => handleCheckQuestion(question)}
                      onPrev={
                        prevQ ? () => scrollToQuestion(prevQ.id) : undefined
                      }
                      onNext={
                        nextQ ? () => scrollToQuestion(nextQ.id) : undefined
                      }
                      isFlagged={flaggedSet.has(question.id)}
                      onToggleFlag={() => toggleFlag(question.id)}
                      isActive={isExam && activeQuestionId === question.id}
                    />
                  );
                })}
              </div>
            );

            return (
              <section key={section.id} className="space-y-5">
                <div
                  className={`${
                    isExam
                      ? 'border-b-2 border-[#261C21] pb-2'
                      : isQuiz
                      ? 'px-1'
                      : 'border-b border-[#1E2028]/12 pb-3'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2
                          lang={secTitle.primaryLang}
                          className={`font-bold text-[#1E2028] ${
                            secTitle.primaryLang === 'my' ? 'font-my' : ''
                          } ${
                            isQuiz
                              ? 'text-xl'
                              : isExam
                              ? 'text-base uppercase tracking-wide'
                              : 'text-lg'
                          }`}
                        >
                          {secTitle.primary}
                        </h2>
                        {!isExam && (
                          <SkillBadge skill={section.skill} locale={locale} />
                        )}
                      </div>
                      {secTitle.secondary && (
                        <p
                          lang="my"
                          className="font-my mt-0.5 text-sm font-medium text-[#575B66]"
                        >
                          {secTitle.secondary}
                        </p>
                      )}
                    </div>

                    {splitEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          setReadingLayout((prev) => ({
                            ...prev,
                            [section.id]: isSplitLayout ? 'stacked' : 'split',
                          }))
                        }
                        aria-pressed={isSplitLayout}
                        title={pickText(
                          isSplitLayout
                            ? PORTAL_STRINGS.room.switchToStackedView
                            : PORTAL_STRINGS.room.switchToSplitView,
                          locale
                        )}
                        className="hidden md:inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#1E2028]/12 bg-[#FFFCF6]/80 px-3.5 py-2 text-xs font-semibold text-[#1E2028] hover:border-[#6E2430]/35 hover:bg-white dark:bg-[var(--sc-surface-strong)] cursor-pointer"
                      >
                        {isSplitLayout ? (
                          <Rows2 className="h-3.5 w-3.5" />
                        ) : (
                          <Columns2 className="h-3.5 w-3.5" />
                        )}
                        {pickText(
                          isSplitLayout
                            ? PORTAL_STRINGS.room.stackedView
                            : PORTAL_STRINGS.room.splitView,
                          locale
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Section Listening Audio */}
                {section.audioUrl && (
                  <AudioPlayer
                    src={section.audioUrl}
                    maxPlays={section.maxAudioPlays}
                    storageKey={`sayarcheck_audio_${test.shareCode}_sec_${section.id}`}
                    locale={locale}
                    mode={test.mode}
                  />
                )}

                {isSplitLayout ? (
                  <div className="grid gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-6 lg:items-start">
                    <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
                      {renderPassageCard(
                        'lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto overscroll-contain'
                      )}
                    </div>
                    <div className="min-w-0 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:pr-1.5 overscroll-contain">
                      {renderQuestionCards()}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Reading Passage */}
                    {renderPassageCard()}

                    {/* Questions */}
                    {renderQuestionCards()}
                  </>
                )}
              </section>
            );
            })
          )}

          {/* Bottom Submit Card */}
          <div
            className={`p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isExam ? 'glass-card-exam rounded-2xl' : 'glass-card rounded-3xl'
            }`}
          >
            <div>
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-sm font-bold text-[#1E2028] ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.readyTitle, locale)}
              </p>
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs text-[#575B66] ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(
                  PORTAL_STRINGS.room.readySubtitle(answeredCount, allQuestions.length),
                  locale
                )}
                {flaggedCount > 0 && (
                  <span className="ml-2 font-semibold text-[#C86D2D]">
                    · {flaggedCount} {pickText(PORTAL_STRINGS.room.flaggedLabel, locale)}
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowConfirmModal(true)}
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold cursor-pointer disabled:opacity-50 ${
                isMyUI ? 'font-my' : ''
              } ${primaryBtnClass}`}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4 shrink-0" />
              )}
              {pickText(submitLabel, locale)}
            </button>
          </div>
        </div>

        {/* Exam Mode Sticky Question Navigator */}
        {isExam && viewMode === 'scroll' && (
          <aside className="mt-8 lg:mt-0">
            <div className="glass-card-exam lg:sticky lg:top-24 rounded-2xl p-4 space-y-3.5">
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-bold text-[#1E2028] ${
                  locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                }`}
              >
                {pickText(PORTAL_STRINGS.room.navigatorTitle, locale)}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {allQuestions.map((q, idx) => {
                  const answered = isQuestionAnswered(q, answers[q.id]);
                  const flagged = flaggedSet.has(q.id);
                  const active = activeQuestionId === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => scrollToQuestion(q.id)}
                      className={`relative h-9 rounded-lg border text-xs font-bold cursor-pointer ${
                        answered
                          ? 'border-[#261C21] bg-[#261C21] text-[#F5F1E8]'
                          : 'border-[#261C21]/20 bg-white/90 text-[#1E2028] hover:border-[#6E2430]/50'
                      } ${active ? 'ring-2 ring-[#A8323E]/60' : ''}`}
                    >
                      {idx + 1}
                      {flagged && (
                        <Bookmark className="absolute -top-1.5 -right-1 h-3.5 w-3.5 text-[#C86D2D] fill-[#C86D2D]" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div
                lang={isMyUI ? 'my' : 'en'}
                className={`pt-2.5 border-t border-[#1E2028]/10 space-y-1.5 text-[11px] text-[#575B66] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-[#261C21] inline-block shrink-0" />
                  {pickText(PORTAL_STRINGS.room.answeredLabel, locale)} ({answeredCount})
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded border border-[#261C21]/25 bg-white inline-block shrink-0" />
                  {pickText(PORTAL_STRINGS.room.remainingLabel, locale)} (
                  {unansweredCount})
                </div>
                <div className="flex items-center gap-2">
                  <Bookmark className="h-3 w-3 text-[#C86D2D] fill-[#C86D2D] shrink-0" />
                  {pickText(PORTAL_STRINGS.room.flaggedLabel, locale)} ({flaggedCount})
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Compact Question Navigator Drawer */}
      <AnimatePresence>
        {navigatorOpen && (
          <motion.div
            className="fixed inset-0 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="absolute inset-0 bg-[#1E2028]/45 backdrop-blur-xs"
              onClick={() => setNavigatorOpen(false)}
            />
            <motion.aside
              initial={reducedMotion ? false : { x: 320 }}
              animate={{ x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { x: 320 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="absolute right-0 top-0 h-full w-80 max-w-[88vw] overflow-y-auto border-l border-[var(--sc-border)] bg-[var(--sc-surface)] p-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-xs font-bold text-[#1E2028] ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.room.navigatorTitle, locale)}
                </p>
                <button
                  type="button"
                  onClick={() => setNavigatorOpen(false)}
                  className="sc-icon-btn rounded-full p-2 cursor-pointer"
                  aria-label="Close question navigator"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {allQuestions.map((q, idx) => {
                  const answered = isQuestionAnswered(q, answers[q.id]);
                  const flagged = flaggedSet.has(q.id);
                  const active =
                    viewMode === 'focus'
                      ? allQuestions[focusIndex]?.id === q.id
                      : activeQuestionId === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        if (viewMode === 'focus') {
                          goToFocusIndex(idx);
                        } else {
                          scrollToQuestion(q.id);
                          setNavigatorOpen(false);
                        }
                      }}
                      aria-current={active ? 'step' : undefined}
                      aria-label={`Question ${idx + 1}${
                        flagged ? ' flagged' : answered ? ' answered' : ' unanswered'
                      }`}
                      className={`relative flex h-9 items-center justify-center rounded-xl border text-xs font-bold cursor-pointer ${
                        active
                          ? 'border-[var(--sc-primary)] ring-2 ring-[var(--sc-primary)]/20'
                          : 'border-[var(--sc-border)]'
                      } ${
                        answered
                          ? 'bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]'
                          : 'bg-[var(--sc-surface-strong)] sc-ink'
                      }`}
                    >
                      {idx + 1}
                      <span
                        className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--sc-surface)] ${
                          flagged
                            ? 'bg-[var(--sc-accent)]'
                            : answered
                            ? 'bg-[var(--sc-complement)]'
                            : 'bg-[var(--sc-border-strong)]'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 space-y-2 border-t border-[var(--sc-border)] pt-3 text-[11px] sc-muted">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--sc-complement)]" />
                  Answered ({answeredCount})
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--sc-accent)]" />
                  Flagged ({flaggedCount})
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--sc-border-strong)]" />
                  Unanswered ({unansweredCount})
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Anti-Cheat Warning Modal (Tab Switch / Fullscreen Exit) */}
      {proctor.warning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2028]/55 backdrop-blur-sm p-4">
          <div className="glass-card-exam w-full max-w-md rounded-3xl p-6 shadow-2xl animate-pop-in space-y-4 bg-[#FFFCF6]/95 border-[#A8323E]/35">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#A8323E]/12 text-[#A8323E]">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h2
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-lg font-bold text-[#1E2028] ${isMyUI ? 'font-my' : ''}`}
                >
                  {proctor.warning.type === 'fullscreen_exit'
                    ? pickText(PORTAL_STRINGS.room.warningTitleFullscreen, locale)
                    : pickText(PORTAL_STRINGS.room.warningTitleTab, locale)}
                </h2>
                {locale === 'both' && (
                  <p lang="my" className="font-my text-xs font-medium text-[#6E2430]">
                    {proctor.warning.type === 'fullscreen_exit'
                      ? PORTAL_STRINGS.room.warningTitleFullscreen.my
                      : PORTAL_STRINGS.room.warningTitleTab.my}
                  </p>
                )}
              </div>
            </div>

            <p
              lang={isMyUI ? 'my' : 'en'}
              className={`text-sm text-[#575B66] ${isMyUI ? 'font-my' : 'leading-relaxed'}`}
            >
              {proctor.warning.exceeded
                ? pickText(PORTAL_STRINGS.room.warningExceeded, locale)
                : proctor.warning.type === 'fullscreen_exit'
                ? pickText(PORTAL_STRINGS.room.warningBodyFullscreen, locale)
                : pickText(
                    PORTAL_STRINGS.room.warningBodyTab(
                      proctor.warning.count,
                      proctor.warning.maxSwitches
                    ),
                    locale
                  )}
            </p>
            {locale === 'both' && !proctor.warning.exceeded && (
              <p lang="my" className="font-my text-xs text-[#575B66]">
                {proctor.warning.type === 'fullscreen_exit'
                  ? PORTAL_STRINGS.room.warningBodyFullscreen.my
                  : PORTAL_STRINGS.room.warningBodyTab(
                      proctor.warning.count,
                      proctor.warning.maxSwitches
                    ).my}
              </p>
            )}

            {!proctor.warning.exceeded && (
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={proctor.dismissWarning}
                  lang={isMyUI ? 'my' : 'en'}
                  className={`rounded-full border border-[#1E2028]/14 bg-white px-4 py-2.5 text-xs font-semibold text-[#1E2028] hover:bg-[#F5F1E8] cursor-pointer ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {pickText(PORTAL_STRINGS.room.dismissWarning, locale)}
                </button>
                {test.settings.requireFullscreen && proctor.fullscreenSupported && (
                  <button
                    type="button"
                    onClick={async () => {
                      await proctor.enterFullscreen();
                      proctor.dismissWarning();
                    }}
                    lang={isMyUI ? 'my' : 'en'}
                    className={`btn-brand inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold cursor-pointer ${
                      isMyUI ? 'font-my' : ''
                    }`}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    {pickText(PORTAL_STRINGS.room.returnToFullscreen, locale)}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pre-Submit Summary Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2028]/45 backdrop-blur-xs p-4"
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            className="glass-card-exam w-full max-w-md rounded-3xl p-6 shadow-2xl animate-pop-in space-y-4 bg-[#FFFCF6]/95"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2
                lang={isMyUI ? 'my' : 'en'}
                className={`text-lg font-bold text-[#1E2028] ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.confirmTitle, locale)}
              </h2>
              {locale === 'both' && (
                <p lang="my" className="font-my text-sm font-medium text-[#575B66]">
                  {PORTAL_STRINGS.room.confirmTitle.my}
                </p>
              )}
            </div>

            {/* Summary counts: Answered / Unanswered / Flagged */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-[#2D6A6E]/25 bg-[#DCECEF]/70 p-3 text-center">
                <p className="text-xl font-extrabold text-[#235457]">{answeredCount}</p>
                <p
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-[11px] font-semibold text-[#235457] ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {pickText(PORTAL_STRINGS.room.summaryAnswered, locale)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#A8323E]/25 bg-[#A8323E]/10 p-3 text-center">
                <p className="text-xl font-extrabold text-[#6E2430]">{unansweredCount}</p>
                <p
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-[11px] font-semibold text-[#6E2430] ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {pickText(PORTAL_STRINGS.room.summaryUnanswered, locale)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#C86D2D]/30 bg-[#F6E6D4]/80 p-3 text-center">
                <p className="text-xl font-extrabold text-[#9A4E1A]">{flaggedCount}</p>
                <p
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-[11px] font-semibold text-[#9A4E1A] ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {pickText(PORTAL_STRINGS.room.summaryFlagged, locale)}
                </p>
              </div>
            </div>

            <p
              lang={isMyUI ? 'my' : 'en'}
              className={`text-sm text-[#575B66] ${
                isMyUI ? 'font-my' : 'leading-relaxed'
              }`}
            >
              {unansweredCount > 0
                ? pickText(PORTAL_STRINGS.room.confirmUnanswered(unansweredCount), locale)
                : pickText(PORTAL_STRINGS.room.confirmAllAnswered, locale)}
            </p>
            {locale === 'both' && (
              <p lang="my" className="font-my text-xs text-[#575B66]">
                {unansweredCount > 0
                  ? PORTAL_STRINGS.room.confirmUnanswered(unansweredCount).my
                  : PORTAL_STRINGS.room.confirmAllAnswered.my}
              </p>
            )}
            {flaggedCount > 0 && (
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-medium text-[#9A4E1A] ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.room.reviewFlaggedHint, locale)}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                lang={isMyUI ? 'my' : 'en'}
                className={`rounded-full border border-[#1E2028]/14 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E2028] hover:bg-[#F5F1E8] cursor-pointer ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.room.confirmCancel, locale)}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitTest()}
                lang={isMyUI ? 'my' : 'en'}
                className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-50 ${
                  isMyUI ? 'font-my' : ''
                } ${primaryBtnClass}`}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {pickText(PORTAL_STRINGS.room.confirmProceed, locale)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
