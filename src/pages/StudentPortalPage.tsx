import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Save,
  Send,
  Sparkles,
  Trophy,
  XCircle,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { ModeBadge, SkillBadge } from '../components/Badges';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { AudioPlayer } from '../components/AudioPlayer';
import { StudentQuestionCard } from '../components/StudentQuestionCard';
import {
  clearStudentDraft,
  getTestByShareCode,
  loadStudentDraft,
  saveStudentDraft,
  saveSubmission,
} from '../services/storage';
import { isFirebaseConfigured } from '../lib/firebase';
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
  isQuestionAnswered,
  shuffleArray,
} from '../utils/grading';

type Stage = 'loading' | 'not_found' | 'closed' | 'join' | 'taking' | 'complete';

export function StudentPortalPage() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';

  const [locale, setLocale] = useState<PortalLocale>(() => loadPortalLocale());
  const [stage, setStage] = useState<Stage>('loading');
  const [test, setTest] = useState<Test | null>(null);
  const [orderedSections, setOrderedSections] = useState<Test['sections']>([]);

  const [studentName, setStudentName] = useState('');
  const [studentRef, setStudentRef] = useState('');
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [startedAt, setStartedAt] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const submittedRef = useRef(false);

  const handleLocaleChange = (next: PortalLocale) => {
    setLocale(next);
    savePortalLocale(next);
  };

  const isMyUI = locale === 'my';

  // Load test by share code
  useEffect(() => {
    const load = async () => {
      if (!shareCode) {
        setStage('not_found');
        return;
      }
      setStage('loading');
      const loaded = await getTestByShareCode(shareCode, !isFirebaseConfigured);
      if (!loaded) {
        setStage('not_found');
        return;
      }
      if (loaded.status === 'closed' && !isPreview) {
        setTest(loaded);
        setStage('closed');
        return;
      }

      setTest(loaded);
      const prepared = loaded.sections.map((sec) => ({
        ...sec,
        questions: loaded.settings.shuffleQuestions
          ? shuffleArray(sec.questions)
          : sec.questions,
      }));
      setOrderedSections(prepared);

      const draft = loadStudentDraft(loaded.shareCode);
      if (draft && draft.studentName && !isPreview) {
        setStudentName(draft.studentName);
        setStudentRef(draft.studentRef ?? '');
        setAnswers(draft.answers ?? {});
        setStartedAt(draft.startedAt);
        setDraftRestored(true);
      }

      setStage('join');
    };
    void load();
  }, [shareCode, isPreview]);

  const allQuestions: Question[] = useMemo(
    () => orderedSections.flatMap((s) => s.questions),
    [orderedSections]
  );

  const answeredCount = useMemo(
    () => allQuestions.filter((q) => isQuestionAnswered(q, answers[q.id])).length,
    [allQuestions, answers]
  );

  const progressPercent =
    allQuestions.length > 0
      ? Math.round((answeredCount / allQuestions.length) * 100)
      : 0;

  // Save draft on answer change
  useEffect(() => {
    if (stage !== 'taking' || !test || isPreview) return;
    saveStudentDraft(test.shareCode, {
      studentName,
      studentRef: studentRef.trim() || undefined,
      answers,
      startedAt,
      savedAt: new Date().toISOString(),
    });
    setDraftSavedAt(Date.now());
  }, [answers, stage, test, studentName, studentRef, startedAt, isPreview]);

  const submitTest = useCallback(async () => {
    if (!test || submittedRef.current) return;
    setShowConfirmModal(false);
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const summary = gradeSubmission(test, answers);
      const record: Submission = {
        id: generateId('sub'),
        testId: test.id,
        ownerId: test.ownerId,
        studentName: studentName.trim() || 'Student',
        studentRef: studentRef.trim() || undefined,
        answers,
        autoScore: summary.autoScore,
        manualScore: summary.manualScore,
        totalPossibleScore: summary.totalPossibleScore,
        percentage: summary.percentage,
        skillBreakdown: summary.skillBreakdown,
        status: summary.status,
        startedAt: startedAt || new Date().toISOString(),
        submittedAt: new Date().toISOString(),
      };

      if (!isPreview) {
        await saveSubmission(record, !isFirebaseConfigured);
        clearStudentDraft(test.shareCode);
      }
      setSubmission(record);
      setStage('complete');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  }, [test, answers, studentName, studentRef, startedAt, isPreview]);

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
      if (next <= 0) {
        window.clearInterval(interval);
        if (test.mode === 'exam') {
          void submitTest();
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [stage, test, startedAt, submitTest]);

  const handleStart = (e: FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) return;
    if (!startedAt) {
      setStartedAt(new Date().toISOString());
    }
    submittedRef.current = false;
    setStage('taking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnswerChange = (qId: string, val: AnswerValue | undefined) => {
    setAnswers((prev) => {
      const next = { ...prev };
      if (val === undefined) delete next[qId];
      else next[qId] = val;
      return next;
    });
    if (checkedMap[qId]) {
      setCheckedMap((prev) => ({ ...prev, [qId]: false }));
    }
  };

  const scrollToQuestion = (qId: string) => {
    const el = document.getElementById(`student-q-${qId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Loading state
  if (stage === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div
          lang={isMyUI ? 'my' : 'en'}
          className={`flex items-center gap-3 text-sm font-medium text-slate-600 ${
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
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 text-center">
        <Logo size="lg" />
        <div className="mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex justify-center mb-4">
            <LanguageSwitcher locale={locale} onChange={handleLocaleChange} compact />
          </div>
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1
            lang={isMyUI ? 'my' : 'en'}
            className={`mt-3 text-xl font-bold text-slate-900 ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.notFound.title, locale)}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            <span className="font-mono font-semibold text-slate-800">{shareCode}</span>
          </p>
          <Link
            to="/"
            lang={isMyUI ? 'my' : 'en'}
            className={`mt-6 inline-flex items-center justify-center rounded-xl bg-brand-gradient px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            {pickText(PORTAL_STRINGS.notFound.backHome, locale)}
          </Link>
        </div>
      </div>
    );
  }

  const isQuiz = test.mode === 'quiz';
  const isExam = test.mode === 'exam';
  const totalQs = flattenQuestions(test).length;
  const totalPts = computeTotalPossibleScore(test);

  const testTitleData = resolveContent(test.title, test.titleMy, locale);
  const testDescData = resolveContent(test.description, test.descriptionMy, locale);

  // Closed
  if (stage === 'closed') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 text-center">
        <Logo size="lg" />
        <div className="mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex justify-center mb-4">
            <LanguageSwitcher locale={locale} onChange={handleLocaleChange} compact />
          </div>
          <ModeBadge mode={test.mode} locale={locale} />
          <h1
            lang={testTitleData.primaryLang}
            className={`mt-4 text-xl font-bold text-slate-900 ${
              testTitleData.primaryLang === 'my' ? 'font-my' : ''
            }`}
          >
            {testTitleData.primary}
          </h1>
          <p
            lang={isMyUI ? 'my' : 'en'}
            className={`mt-2 text-sm text-slate-500 ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.closed.message, locale)}
          </p>
          <Link
            to="/"
            lang={isMyUI ? 'my' : 'en'}
            className={`mt-6 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 ${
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
    ? 'bg-gradient-to-b from-amber-50 via-orange-50/40 to-rose-50/40'
    : isExam
    ? 'bg-slate-100'
    : 'bg-slate-50';

  const startLabel = draftRestored
    ? PORTAL_STRINGS.join.resumeTest
    : isQuiz
    ? PORTAL_STRINGS.join.startQuiz
    : isExam
    ? PORTAL_STRINGS.join.startExam
    : PORTAL_STRINGS.join.startAssessment;

  const submitLabel = isQuiz
    ? PORTAL_STRINGS.room.submitQuiz
    : isExam
    ? PORTAL_STRINGS.room.submitExam
    : PORTAL_STRINGS.room.submitAssessment;

  // JOIN SCREEN
  if (stage === 'join') {
    return (
      <div className={`min-h-screen ${pageBg} flex flex-col`}>
        {isPreview && (
          <div
            lang={isMyUI ? 'my' : 'en'}
            className={`bg-[#6E2430] px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-2 ${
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
            <LanguageSwitcher
              locale={locale}
              onChange={handleLocaleChange}
              tone={test.mode}
            />
            <span className="hidden sm:inline font-mono text-xs font-semibold text-slate-500 rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5">
              {test.shareCode}
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-8">
          <div
            className={`w-full max-w-lg animate-fade-in-up bg-white p-6 sm:p-9 ${
              isQuiz
                ? 'rounded-3xl border-2 border-amber-200 shadow-lg shadow-amber-100'
                : isExam
                ? 'rounded-xl border border-slate-300 shadow-sm'
                : 'rounded-2xl border border-slate-200 shadow-md'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <ModeBadge mode={test.mode} locale={locale} />
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 ${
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
                className={`text-xs font-medium text-slate-500 ${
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
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 ${
                  testTitleData.primaryLang === 'my' ? 'font-my' : ''
                }`}
              >
                {testTitleData.primary}
              </h1>
              {testTitleData.secondary && (
                <p lang="my" className="font-my text-base font-semibold text-slate-500">
                  {testTitleData.secondary}
                </p>
              )}
            </div>

            {testDescData.primary && (
              <div className="mt-2.5 space-y-1">
                <p
                  lang={testDescData.primaryLang}
                  className={`text-sm text-slate-600 ${
                    testDescData.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
                  }`}
                >
                  {testDescData.primary}
                </p>
                {testDescData.secondary && (
                  <p lang="my" className="font-my text-xs text-slate-500">
                    {testDescData.secondary}
                  </p>
                )}
              </div>
            )}

            {draftRestored && (
              <div
                lang={isMyUI ? 'my' : 'en'}
                className={`mt-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-800 ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.join.draftFound, locale)}
              </div>
            )}

            <form onSubmit={handleStart} className="mt-6 space-y-4">
              <div>
                <label
                  lang={isMyUI ? 'my' : 'en'}
                  className={`block text-xs font-bold text-slate-600 mb-1.5 ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.join.nameLabel, locale)}
                  {locale === 'both' && (
                    <span lang="my" className="font-my ml-1.5 font-medium text-slate-400">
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
                  className={`w-full border px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                    isMyUI ? 'font-my' : ''
                  } ${
                    isQuiz
                      ? 'rounded-2xl border-amber-200 focus:border-amber-500 focus:ring-amber-200/50'
                      : isExam
                      ? 'rounded-md border-slate-400 focus:border-slate-900 focus:ring-slate-300/50'
                      : 'rounded-xl border-slate-300 focus:border-teal-600 focus:ring-teal-200/50'
                  }`}
                />
              </div>

              <div>
                <label
                  lang={isMyUI ? 'my' : 'en'}
                  className={`block text-xs font-semibold text-slate-500 mb-1.5 ${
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
                  className={`w-full border px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
                    isMyUI ? 'font-my' : ''
                  } ${
                    isQuiz
                      ? 'rounded-2xl border-slate-200 focus:border-amber-500 focus:ring-amber-200/50'
                      : isExam
                      ? 'rounded-md border-slate-300 focus:border-slate-900 focus:ring-slate-300/50'
                      : 'rounded-xl border-slate-200 focus:border-teal-600 focus:ring-teal-200/50'
                  }`}
                />
              </div>

              <button
                type="submit"
                lang={isMyUI ? 'my' : 'en'}
                className={`w-full inline-flex items-center justify-center gap-2 py-3.5 text-sm font-bold text-white cursor-pointer shadow-sm ${
                  isMyUI ? 'font-my' : ''
                } ${
                  isQuiz
                    ? 'rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600'
                    : isExam
                    ? 'rounded-md bg-slate-900 hover:bg-slate-800'
                    : 'rounded-xl bg-teal-600 hover:bg-teal-700'
                }`}
              >
                <span>{pickText(startLabel, locale)}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </form>

            {isExam && (
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`mt-4 text-[11px] text-center text-slate-500 ${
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
      <div className={`min-h-screen ${pageBg} py-8 px-4`}>
        <ConfettiBurst active={isQuiz && !hasPendingReview} />

        <div className="mx-auto max-w-2xl space-y-6 animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Logo size="md" subtle={isExam} />
            <LanguageSwitcher
              locale={locale}
              onChange={handleLocaleChange}
              compact
              tone={test.mode}
            />
          </div>

          <div
            className={`bg-white p-7 sm:p-9 text-center ${
              isQuiz
                ? 'rounded-3xl border-2 border-amber-200 shadow-lg shadow-amber-100/80'
                : isExam
                ? 'rounded-xl border border-slate-300 shadow-xs'
                : 'rounded-2xl border border-slate-200 shadow-sm'
            }`}
          >
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                isQuiz
                  ? 'bg-amber-100 text-amber-600'
                  : hasPendingReview
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'bg-emerald-50 text-emerald-600'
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
              className={`mt-4 text-2xl sm:text-3xl font-extrabold text-slate-900 ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              {hasPendingReview
                ? pickText(PORTAL_STRINGS.complete.submittedTitle, locale)
                : isQuiz
                ? pickText(quizMessage, locale)
                : pickText(PORTAL_STRINGS.complete.allDoneTitle, locale)}
            </h1>

            <p
              lang={isMyUI ? 'my' : 'en'}
              className={`mt-2 text-sm text-slate-600 max-w-md mx-auto ${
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
              <p lang="my" className="font-my mt-1 text-xs text-slate-500 max-w-md mx-auto">
                {PORTAL_STRINGS.complete.pendingReviewMessage.my}
              </p>
            )}

            {!hasPendingReview && (
              <div
                className={`mt-6 inline-flex flex-col items-center rounded-2xl border px-8 py-5 ${
                  isQuiz
                    ? 'border-amber-200 bg-amber-50/70'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <span
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-xs font-bold text-slate-500 ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.complete.yourScore, locale)}
                </span>
                <span
                  className={`mt-1 text-4xl font-extrabold ${
                    passed ? 'text-emerald-600' : 'text-slate-900'
                  }`}
                >
                  {submission.percentage}%
                </span>
                <span
                  lang={isMyUI ? 'my' : 'en'}
                  className={`mt-0.5 text-xs font-medium text-slate-500 ${
                    isMyUI ? 'font-my' : ''
                  }`}
                >
                  {submission.autoScore + submission.manualScore} /{' '}
                  {submission.totalPossibleScore}{' '}
                  {pickText(PORTAL_STRINGS.join.points, locale)}
                </span>
              </div>
            )}

            {!hasPendingReview && activeSkills.length > 0 && (
              <div className="mt-6 text-left rounded-xl border border-slate-200 p-4 space-y-2.5">
                <p
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-[11px] font-bold text-slate-500 ${
                    locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                  }`}
                >
                  {pickText(PORTAL_STRINGS.complete.skillBreakdown, locale)}
                </p>
                {activeSkills.map((sk) => {
                  const data = submission.skillBreakdown[sk];
                  const pct =
                    data.total > 0 ? Math.round((data.earned / data.total) * 100) : 0;
                  return (
                    <div key={sk}>
                      <div className="flex justify-between text-xs mb-1">
                        <span
                          lang={isMyUI ? 'my' : 'en'}
                          className={`font-semibold text-slate-700 ${
                            isMyUI ? 'font-my' : ''
                          }`}
                        >
                          {locale === 'both'
                            ? `${PORTAL_STRINGS.skills[sk].en} · ${PORTAL_STRINGS.skills[sk].my}`
                            : pickText(PORTAL_STRINGS.skills[sk], locale)}
                        </span>
                        <span className="text-slate-500">
                          {data.earned}/{data.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isQuiz ? 'bg-amber-500' : 'bg-teal-600'
                          }`}
                          style={{ width: `${pct}%` }}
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
                    setStartedAt('');
                    setStage('join');
                  }}
                  lang={isMyUI ? 'my' : 'en'}
                  className={`inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ${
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
                className={`inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                {pickText(PORTAL_STRINGS.complete.doneButton, locale)}
              </Link>
            </div>
          </div>

          {/* Quiz answer review */}
          {isQuiz && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <h2
                  lang={isMyUI ? 'my' : 'en'}
                  className={`text-sm font-bold text-slate-900 ${isMyUI ? 'font-my' : ''}`}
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
                    className={`rounded-2xl border p-4 bg-white ${
                      res.isCorrect ? 'border-emerald-200' : 'border-rose-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {res.isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500 mt-0.5" />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
                      )}
                      <div className="flex-1 text-sm space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            lang={qPrompt.primaryLang}
                            className={`font-semibold text-slate-900 ${
                              qPrompt.primaryLang === 'my' ? 'font-my' : ''
                            }`}
                          >
                            {idx + 1}. {qPrompt.primary}
                          </span>
                          <span
                            lang={isMyUI ? 'my' : 'en'}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              res.isCorrect
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {res.isCorrect
                              ? pickText(PORTAL_STRINGS.complete.correctBadge, locale)
                              : pickText(PORTAL_STRINGS.complete.incorrectBadge, locale)}
                          </span>
                        </div>
                        {qPrompt.secondary && (
                          <p lang="my" className="font-my text-xs text-slate-500">
                            {qPrompt.secondary}
                          </p>
                        )}
                        <p className="text-xs text-slate-600">
                          <span lang={isMyUI ? 'my' : 'en'} className={isMyUI ? 'font-my' : ''}>
                            {pickText(PORTAL_STRINGS.complete.yourAnswer, locale)}
                          </span>{' '}
                          <span className="font-medium">
                            {getAnswerDisplay(q, answers[q.id])}
                          </span>
                        </p>
                        {!res.isCorrect && (
                          <p className="text-xs text-emerald-700">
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
  const lowTime = secondsLeft !== null && secondsLeft <= 300;
  const unansweredCount = allQuestions.length - answeredCount;
  let runningQNum = 0;

  return (
    <div className={`min-h-screen ${pageBg} flex flex-col`}>
      {isPreview && (
        <div
          lang={isMyUI ? 'my' : 'en'}
          className={`bg-[#6E2430] px-4 py-1.5 text-center text-[11px] font-semibold text-white ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          {pickText(PORTAL_STRINGS.join.previewBanner, locale)}
        </div>
      )}

      {/* Sticky Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isQuiz
            ? 'border-amber-200/80 bg-white/95'
            : isExam
            ? 'border-slate-300 bg-white'
            : 'border-slate-200 bg-white/95'
        }`}
      >
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {!isExam && <ModeBadge mode={test.mode} compact locale={locale} />}
            <h1
              lang={testTitleData.primaryLang}
              className={`truncate font-bold text-slate-900 text-sm sm:text-base ${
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
                className={`hidden md:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                <Save className="h-3.5 w-3.5" />
                {pickText(PORTAL_STRINGS.room.saved, locale)}
              </span>
            )}

            {secondsLeft !== null && (
              <div
                title={pickText(PORTAL_STRINGS.room.timeLeft, locale)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs sm:text-sm font-bold ${
                  lowTime
                    ? 'border-rose-300 bg-rose-50 text-rose-700 animate-pulse'
                    : isExam
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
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
              className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                isMyUI ? 'font-my' : ''
              } ${
                isQuiz
                  ? 'rounded-xl bg-amber-500 hover:bg-amber-600'
                  : isExam
                  ? 'rounded-md bg-slate-900 hover:bg-slate-800'
                  : 'rounded-lg bg-teal-600 hover:bg-teal-700'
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
        <div className="h-1 w-full bg-slate-100">
          <div
            className={`h-full transition-all duration-300 ${
              isQuiz ? 'bg-amber-500' : isExam ? 'bg-slate-900' : 'bg-teal-600'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Main Content Grid */}
      <div
        className={`mx-auto w-full flex-1 px-4 py-6 sm:px-6 sm:py-8 ${
          isExam ? 'max-w-6xl lg:grid lg:grid-cols-[1fr_240px] lg:gap-6' : 'max-w-3xl'
        }`}
      >
        <div className="space-y-8">
          {/* Calm Skill Progress Strip for Assessment */}
          {test.mode === 'assessment' && (
            <div className="rounded-2xl border border-teal-200/70 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {Array.from(new Set(allQuestions.map((q) => q.skill))).map((sk) => {
                  const skQs = allQuestions.filter((q) => q.skill === sk);
                  const skDone = skQs.filter((q) =>
                    isQuestionAnswered(q, answers[q.id])
                  ).length;
                  return (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs"
                    >
                      <span
                        lang={isMyUI ? 'my' : 'en'}
                        className={`font-semibold text-slate-700 ${
                          isMyUI ? 'font-my' : ''
                        }`}
                      >
                        {pickText(PORTAL_STRINGS.skills[sk], locale)}
                      </span>
                      <span className="text-slate-400">
                        {skDone}/{skQs.length}
                      </span>
                    </span>
                  );
                })}
              </div>
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-bold text-teal-700 ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.completePct(progressPercent), locale)}
              </span>
            </div>
          )}

          {/* Sections & Questions */}
          {orderedSections.map((section) => {
            const secTitle = resolveContent(section.title, section.titleMy, locale);
            const secPassage = section.passage?.trim()
              ? resolveContent(section.passage, section.passageMy, locale)
              : null;

            return (
              <section key={section.id} className="space-y-5">
                <div
                  className={`${
                    isExam
                      ? 'border-b-2 border-slate-900 pb-2'
                      : isQuiz
                      ? 'px-1'
                      : 'border-b border-slate-200 pb-3'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2
                      lang={secTitle.primaryLang}
                      className={`font-bold text-slate-900 ${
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
                    {!isExam && <SkillBadge skill={section.skill} locale={locale} />}
                  </div>
                  {secTitle.secondary && (
                    <p lang="my" className="font-my mt-0.5 text-sm font-medium text-slate-500">
                      {secTitle.secondary}
                    </p>
                  )}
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

                {/* Reading Passage */}
                {secPassage && (
                  <div
                    className={`p-5 sm:p-6 ${
                      isExam
                        ? 'rounded-lg border border-slate-300 bg-white'
                        : 'rounded-2xl border border-indigo-100 bg-white shadow-2xs'
                    }`}
                  >
                    <div
                      lang={isMyUI ? 'my' : 'en'}
                      className={`flex items-center gap-2 text-xs font-bold text-slate-500 mb-3 ${
                        locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      {pickText(PORTAL_STRINGS.room.readingPassage, locale)}
                    </div>
                    <p
                      lang={secPassage.primaryLang}
                      className={`text-sm sm:text-[15px] text-slate-800 whitespace-pre-line ${
                        secPassage.primaryLang === 'my' ? 'font-my' : 'leading-7'
                      }`}
                    >
                      {secPassage.primary}
                    </p>
                    {secPassage.secondary && (
                      <div className="mt-4 pt-4 border-t border-slate-100">
                        <p
                          lang="my"
                          className="font-my text-sm text-slate-600 whitespace-pre-line"
                        >
                          {secPassage.secondary}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Questions */}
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
                        showInstantFeedback={isQuiz && test.settings.showInstantFeedback}
                        checked={Boolean(checkedMap[question.id])}
                        onCheck={() =>
                          setCheckedMap((prev) => ({ ...prev, [question.id]: true }))
                        }
                        onPrev={prevQ ? () => scrollToQuestion(prevQ.id) : undefined}
                        onNext={nextQ ? () => scrollToQuestion(nextQ.id) : undefined}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Bottom Submit Card */}
          <div
            className={`p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isQuiz
                ? 'rounded-3xl bg-white border-2 border-amber-200'
                : isExam
                ? 'rounded-lg bg-white border border-slate-300'
                : 'rounded-2xl bg-white border border-slate-200'
            }`}
          >
            <div>
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-sm font-bold text-slate-900 ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.readyTitle, locale)}
              </p>
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs text-slate-500 ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(
                  PORTAL_STRINGS.room.readySubtitle(answeredCount, allQuestions.length),
                  locale
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowConfirmModal(true)}
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-50 ${
                isMyUI ? 'font-my' : ''
              } ${
                isQuiz
                  ? 'rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600'
                  : isExam
                  ? 'rounded-md bg-slate-900 hover:bg-slate-800'
                  : 'rounded-xl bg-teal-600 hover:bg-teal-700'
              }`}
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
        {isExam && (
          <aside className="mt-8 lg:mt-0">
            <div className="lg:sticky lg:top-24 rounded-lg border border-slate-300 bg-white p-4 space-y-3">
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-bold text-slate-700 ${
                  locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
                }`}
              >
                {pickText(PORTAL_STRINGS.room.navigatorTitle, locale)}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {allQuestions.map((q, idx) => {
                  const answered = isQuestionAnswered(q, answers[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => scrollToQuestion(q.id)}
                      className={`h-9 rounded border text-xs font-bold cursor-pointer ${
                        answered
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div
                lang={isMyUI ? 'my' : 'en'}
                className={`pt-2 border-t border-slate-200 space-y-1 text-[11px] text-slate-500 ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-xs bg-slate-900 inline-block shrink-0" />
                  {pickText(PORTAL_STRINGS.room.answeredLabel, locale)} ({answeredCount})
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-xs border border-slate-300 bg-slate-50 inline-block shrink-0" />
                  {pickText(PORTAL_STRINGS.room.remainingLabel, locale)} (
                  {unansweredCount})
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Confirm-Before-Submit Modal */}
      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl animate-pop-in space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2
                lang={isMyUI ? 'my' : 'en'}
                className={`text-lg font-bold text-slate-900 ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.confirmTitle, locale)}
              </h2>
              {locale === 'both' && (
                <p lang="my" className="font-my text-sm font-medium text-slate-500">
                  {PORTAL_STRINGS.room.confirmTitle.my}
                </p>
              )}
            </div>

            <p
              lang={isMyUI ? 'my' : 'en'}
              className={`text-sm text-slate-600 ${
                isMyUI ? 'font-my' : 'leading-relaxed'
              }`}
            >
              {unansweredCount > 0
                ? pickText(PORTAL_STRINGS.room.confirmUnanswered(unansweredCount), locale)
                : pickText(PORTAL_STRINGS.room.confirmAllAnswered, locale)}
            </p>
            {locale === 'both' && (
              <p lang="my" className="font-my text-xs text-slate-500">
                {unansweredCount > 0
                  ? PORTAL_STRINGS.room.confirmUnanswered(unansweredCount).my
                  : PORTAL_STRINGS.room.confirmAllAnswered.my}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                lang={isMyUI ? 'my' : 'en'}
                className={`rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ${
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
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-50 ${
                  isMyUI ? 'font-my' : ''
                } ${
                  isQuiz
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : isExam
                    ? 'bg-slate-900 hover:bg-slate-800'
                    : 'bg-teal-600 hover:bg-teal-700'
                }`}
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
