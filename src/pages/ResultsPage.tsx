import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock3,
  Copy,
  Download,
  Share2,
  Loader2,
  Save,
  X,
  Users,
  TrendingUp,
  AlertCircle,
  MessageSquare,
  Mic,
  Printer,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
  Award,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  IntegrityBadge,
  ModeBadge,
  SkillBadge,
  SubmissionStatusBadge,
} from '../components/Badges';
import { Logo } from '../components/Logo';
import { KanoteCorner, LotusMandala, WovenBorder } from '../components/BurmeseMotifs';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getSubmissionById,
  getTestById,
  listSubmissionsForTest,
  saveSubmission,
} from '../services/storage';
import {
  buildSayarLogExportPayload,
  exportResultsAsJson,
} from '../services/sayarlogSync';
import {
  listAssignmentsByFirstAttempt,
  updateCheckedGradeOnAssignment,
} from '../services/examAssignments';
import {
  formatIntegrationError,
  getSafeReturnTo,
} from '../utils/examAssignments';
import {
  ALL_SKILLS,
  SKILL_LABELS,
  type IntegrityEventType,
  type ManualQuestionGrade,
  type Submission,
  type Test,
} from '../types/sayarcheck';
import {
  applyManualGrades,
  countWords,
  formatDateTime,
  formatDuration,
  getAnswerDisplay,
  getCefrReadinessBand,
  getCorrectAnswerDisplay,
  getIntegrityLevel,
  gradeQuestion,
  isAudioAnswer,
  isManualReviewQuestion,
  isMatchingAnswer,
  normalizeText,
  testRequiresManualReview,
  type CefrReadinessBand,
} from '../utils/grading';
import { getTeacherHonorific } from '../utils/honorific';

const EVENT_LABELS: Record<IntegrityEventType, string> = {
  tab_switch: 'Tab Switched',
  window_blur: 'Window Lost Focus',
  fullscreen_exit: 'Exited Fullscreen',
  copy_blocked: 'Copy / Right-Click Blocked',
};

const READINESS_STYLES: Record<CefrReadinessBand, string> = {
  Strong: 'border-[#2D6A6E]/35 bg-[#DCECEF] text-[#1D474A]',
  Proficient: 'border-[#2D6A6E]/25 bg-[#DCECEF]/70 text-[#235457]',
  Approaching: 'border-[#C86D2D]/35 bg-[#F6E6D4] text-[#9A4E1A]',
  Developing: 'border-[#A8323E]/30 bg-[#A8323E]/12 text-[#6E2430]',
};

export function ResultsPage() {
  const { testId } = useParams<{ testId: string }>();
  const [searchParams] = useSearchParams();
  const querySubmissionId = searchParams.get('submission')?.trim() ?? '';
  const returnTo = getSafeReturnTo(searchParams.get('returnTo'));
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const honorific = getTeacherHonorific(user?.gender);
  const autoSelectedRef = useRef(false);

  const [test, setTest] = useState<Test | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftGrades, setDraftGrades] = useState<Record<string, ManualQuestionGrade>>({});
  const [savingGrade, setSavingGrade] = useState(false);
  const [showIntegrityDetails, setShowIntegrityDetails] = useState(false);

  useEffect(() => {
    let cancelled = false;
    autoSelectedRef.current = false;
    setSelectedId(null);

    const load = async () => {
      if (!testId) {
        const message = 'This results link is missing a test id.';
        console.error('SayarCheck: results route is missing testId.');
        if (cancelled) return;
        setTest(null);
        setSubmissions([]);
        setLoadError(message);
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const [loadedTest, loadedSubs] = await Promise.all([
          getTestById(testId, isDemo),
          listSubmissionsForTest(testId, isDemo, user?.uid),
        ]);
        let nextSubs = loadedSubs;
        if (
          querySubmissionId &&
          !nextSubs.some((submission) => submission.id === querySubmissionId)
        ) {
          try {
            const linkedSubmission = await getSubmissionById(
              querySubmissionId,
              isDemo
            );
            if (linkedSubmission && linkedSubmission.testId === testId) {
              nextSubs = [...nextSubs, linkedSubmission];
            }
          } catch (error) {
            console.error(
              `SayarCheck: failed to load linked submission "${querySubmissionId}":`,
              error
            );
          }
        }
        if (cancelled) return;
        setTest(loadedTest);
        setSubmissions(nextSubs);
      } catch (error) {
        if (cancelled) return;
        const message = formatIntegrationError(
          error,
          'Unable to load results for this test.'
        );
        console.error(
          `SayarCheck: failed to load results for test "${testId}":`,
          error
        );
        setTest(null);
        setSubmissions([]);
        setLoadError(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [testId, isDemo, user?.uid, querySubmissionId]);

  useEffect(() => {
    if (autoSelectedRef.current || loading || !querySubmissionId) return;
    const match = submissions.find((s) => s.id === querySubmissionId);
    autoSelectedRef.current = true;
    if (!match) return;
    setSelectedId(match.id);
    window.requestAnimationFrame(() => {
      document
        .getElementById(`submission-row-${match.id}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }, [loading, querySubmissionId, submissions]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedId) ?? null,
    [submissions, selectedId]
  );

  useEffect(() => {
    if (selectedSubmission) {
      setDraftGrades(selectedSubmission.manualGrades ?? {});
      setShowIntegrityDetails(getIntegrityLevel(selectedSubmission.integrityLog) === 'flagged');
    } else {
      setDraftGrades({});
      setShowIntegrityDetails(false);
    }
  }, [selectedSubmission?.id]);

  const stats = useMemo(() => {
    const total = submissions.length;
    const pending = submissions.filter((s) => s.status === 'pending_review').length;
    const avg =
      total > 0
        ? Math.round(submissions.reduce((sum, s) => sum + s.percentage, 0) / total)
        : 0;
    const flagged = submissions.filter(
      (s) => getIntegrityLevel(s.integrityLog) === 'flagged'
    ).length;
    return { total, pending, avg, flagged };
  }, [submissions]);

  const handleSaveManualGrades = async () => {
    if (!test || !selectedSubmission) return;
    setSavingGrade(true);
    try {
      const updated = applyManualGrades(test, selectedSubmission, draftGrades);
      await saveSubmission(updated, isDemo);
      setSubmissions((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      try {
        const linked = await listAssignmentsByFirstAttempt(
          updated.id,
          isDemo,
          updated.ownerId
        );
        await Promise.all(
          linked.map((assignment) =>
            updateCheckedGradeOnAssignment(assignment.id, updated, isDemo)
          )
        );
      } catch (err) {
        console.warn('Unable to sync checked grade to SayarLog:', err);
      }
      toast(
        updated.status === 'graded'
          ? `Grades saved for ${updated.studentName} (${updated.percentage}%)`
          : `Saved partial grades for ${updated.studentName}`
      );
    } finally {
      setSavingGrade(false);
    }
  };

  const handleCopyShare = async () => {
    if (!test) return;
    const url = `${window.location.origin}/t/${test.shareCode}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
    toast(`Share link copied (${test.shareCode})`);
  };

  const handleCopyForSayarLog = async () => {
    if (!test) return;
    const payload = buildSayarLogExportPayload(test, submissions);
    const json = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      toast(
        `Copied SayarLog JSON for ${submissions.length} ${
          submissions.length === 1 ? 'submission' : 'submissions'
        }`
      );
    } catch {
      toast('Unable to copy JSON — clipboard access was blocked');
    }
  };

  const handleExportJson = () => {
    if (!test) return;
    exportResultsAsJson(test, submissions);
    toast(
      `Exported ${submissions.length} ${
        submissions.length === 1 ? 'result' : 'results'
      } as JSON`
    );
  };

  if (loading) {
    return (
      <AppShell>
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#575B66]">
          <Loader2 className="h-5 w-5 animate-spin text-[#6E2430]" />
          Loading submissions...
        </div>
      </AppShell>
    );
  }

  if (!test) {
    return (
      <AppShell>
        <div className="glass-card rounded-3xl p-12 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-[#DACCB6]" />
          <h2 className="mt-3 text-lg font-bold text-[#1E2028]">
            {loadError ? 'Unable to load results' : 'Test not found'}
          </h2>
          {loadError && (
            <p
              role="alert"
              className="mx-auto mt-3 max-w-xl rounded-2xl border border-[#A8323E]/25 bg-[#A8323E]/8 px-4 py-3 text-xs font-medium text-[#6E2430] break-words"
            >
              {loadError}
            </p>
          )}
          <Link
            to="/dashboard"
            className="btn-brand mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold"
          >
            Back to Dashboard
          </Link>
        </div>
      </AppShell>
    );
  }

  const passThreshold = test.settings.passScorePercent ?? 60;

  return (
    <AppShell>
      {/* Main List View (hidden while printing a student's detail report) */}
      <div className={selectedSubmission ? 'no-print' : ''}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Link
              to="/dashboard"
              className="glass-pill mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#575B66] hover:text-[#1E2028]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <ModeBadge mode={test.mode} compact />
                <span className="font-mono text-xs font-bold text-[#6E2430]">
                  Code: {test.shareCode}
                </span>
                <span className="text-xs text-[#575B66]">
                  · Pass threshold: {passThreshold}%
                </span>
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1E2028]">
                {test.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#575B66]">
                Submissions, Integrity Logs & Grading Hub
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {returnTo && (
              <a
                href={returnTo}
                className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold text-[#6E2430] hover:border-[#6E2430]/35 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to SayarLog
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleCopyShare()}
              className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/35 hover:text-[#6E2430] cursor-pointer"
            >
              <Copy className="h-4 w-4" />
              Copy Student Link
            </button>
            <button
              type="button"
              onClick={() => void handleCopyForSayarLog()}
              className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/35 hover:text-[#6E2430] cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              Copy for SayarLog
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="btn-brand inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </button>
          </div>
        </div>

        {/* Mini Stats */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl">
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#575B66]">
              <Users className="h-3.5 w-3.5 text-[#6E2430]" />
              Submissions
            </div>
            <p className="mt-1 text-2xl font-bold text-[#1E2028]">{stats.total}</p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#575B66]">
              <Clock3 className="h-3.5 w-3.5 text-[#C86D2D]" />
              Needs Review
            </div>
            <p className="mt-1 text-2xl font-bold text-[#1E2028]">{stats.pending}</p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#575B66]">
              <TrendingUp className="h-3.5 w-3.5 text-[#2D6A6E]" />
              Avg Score
            </div>
            <p className="mt-1 text-2xl font-bold text-[#1E2028]">
              {stats.total > 0 ? `${stats.avg}%` : '—'}
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#575B66]">
              <ShieldAlert className="h-3.5 w-3.5 text-[#A8323E]" />
              Flagged
            </div>
            <p className="mt-1 text-2xl font-bold text-[#1E2028]">{stats.flagged}</p>
          </div>
        </div>

        {/* Submissions Table */}
        <div className="glass-card mt-6 rounded-3xl overflow-hidden">
          {submissions.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="mx-auto h-10 w-10 text-[#DACCB6]" />
              <h3 className="mt-3 text-base font-bold text-[#1E2028]">
                No submissions yet
              </h3>
              <p className="mt-1 text-sm text-[#575B66]">
                Share{' '}
                <span className="font-mono font-semibold text-[#6E2430]">
                  /t/{test.shareCode}
                </span>{' '}
                with your students to start collecting responses.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#1E2028]/10 bg-[#F5F1E8]/60 text-[11px] font-bold uppercase tracking-wider text-[#575B66]">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Integrity</th>
                    <th className="px-4 py-3.5">Auto</th>
                    <th className="px-4 py-3.5">Manual</th>
                    <th className="px-4 py-3.5">Total %</th>
                    <th className="px-4 py-3.5">Submitted</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2028]/6">
                  {submissions.map((sub) => (
                    <tr
                      key={sub.id}
                      id={`submission-row-${sub.id}`}
                      onClick={() => setSelectedId(sub.id)}
                      className={`cursor-pointer hover:bg-[#6E2430]/5 ${
                        selectedId === sub.id ? 'bg-[#6E2430]/8' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1E2028]">{sub.studentName}</p>
                        {sub.studentRef && (
                          <p className="text-[11px] font-mono text-[#575B66]">
                            {sub.studentRef}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <SubmissionStatusBadge status={sub.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <IntegrityBadge log={sub.integrityLog} />
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#1E2028]">
                        {sub.autoScore}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#1E2028]">
                        {sub.manualScore}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`font-bold ${
                            sub.percentage >= passThreshold
                              ? 'text-[#235457]'
                              : 'text-[#A8323E]'
                          }`}
                        >
                          {sub.percentage}%
                        </span>
                        <span className="ml-1 text-xs text-[#575B66]">
                          ({sub.autoScore + sub.manualScore}/{sub.totalPossibleScore})
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#575B66] whitespace-nowrap">
                        {formatDateTime(sub.submittedAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(sub.id);
                          }}
                          className="rounded-full border border-[#6E2430]/25 bg-[#6E2430]/10 px-3.5 py-1.5 text-xs font-semibold text-[#6E2430] hover:bg-[#6E2430]/18 cursor-pointer"
                        >
                          {sub.status === 'pending_review' ? 'Grade Now' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Grading Detail Drawer / Printable Report */}
      {selectedSubmission && (
        <div
          className="print-reset-drawer fixed inset-0 z-40 flex justify-end bg-[#1E2028]/45 backdrop-blur-xs"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="print-report-sheet h-full w-full max-w-2xl bg-[#FFFCF6]/96 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden border-l border-white/70"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Print-only Branded Report Header */}
            <div className="print-only relative overflow-hidden pb-4 mb-4 border-b border-[#DACCB6]">
              <LotusMandala className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 text-[#6E2430] opacity-[0.08]" />
              <KanoteCorner className="pointer-events-none absolute left-0 top-0 h-12 w-12 text-[#6E2430] opacity-20" />
              <div className="relative flex items-center justify-between">
                <Logo size="md" />
                <div className="text-right text-xs text-[#575B66]">
                  <p className="font-bold text-[#1E2028]">Student Assessment Report</p>
                  <p>
                    {honorific.en}
                    {user?.displayName ? ` · ${user.displayName}` : ''}
                  </p>
                  <p>{test.title} · Code: {test.shareCode}</p>
                </div>
              </div>
              <WovenBorder className="pointer-events-none relative mt-3 h-3 w-full text-[#6E2430] opacity-25" />
            </div>

            {/* Drawer Header */}
            <div className="relative overflow-hidden flex items-start justify-between gap-4 border-b border-[#1E2028]/10 px-6 py-5 bg-[#F5F1E8]/70">
              <LotusMandala className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 text-[var(--sc-primary)] opacity-[0.07]" />
              <KanoteCorner className="pointer-events-none absolute right-3 bottom-2 h-14 w-14 -scale-x-100 text-[var(--sc-primary)] opacity-[0.14] no-print" />
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-[#1E2028]">
                    {selectedSubmission.studentName}
                  </h2>
                  <SubmissionStatusBadge status={selectedSubmission.status} />
                  <IntegrityBadge log={selectedSubmission.integrityLog} />
                </div>
                <p className="mt-1 text-xs text-[#575B66]">
                  Submitted {formatDateTime(selectedSubmission.submittedAt)}
                  {selectedSubmission.studentRef
                    ? ` · Ref: ${selectedSubmission.studentRef}`
                    : ''}
                </p>
              </div>
              <div className="relative flex items-center gap-2 no-print">
                {returnTo && (
                  <a
                    href={returnTo}
                    className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#6E2430] hover:border-[#6E2430]/35 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Back to SayarLog</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#1E2028] hover:border-[#6E2430]/35 hover:text-[#6E2430] cursor-pointer"
                  title="Print or Save as PDF"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Print / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-full p-1.5 text-[#575B66] hover:bg-[#1E2028]/8 hover:text-[#1E2028] cursor-pointer"
                  aria-label="Close detail drawer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="print-report-body flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Overall Score Summary + CEFR Readiness Band */}
              {(() => {
                const readiness = getCefrReadinessBand(
                  selectedSubmission.percentage,
                  passThreshold
                );
                return (
                  <div className="rounded-2xl border border-[#1E2028]/10 bg-white/80 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#575B66]">
                        Overall Score
                      </p>
                      <p className="mt-1 text-3xl font-extrabold text-[#1E2028]">
                        {selectedSubmission.percentage}%
                        <span className="ml-2 text-base font-medium text-[#575B66]">
                          ({selectedSubmission.autoScore + selectedSubmission.manualScore} /{' '}
                          {selectedSubmission.totalPossibleScore} pts)
                        </span>
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${READINESS_STYLES[readiness]}`}
                        >
                          <Award className="h-3.5 w-3.5" />
                          CEFR Readiness: {readiness}
                        </span>
                        <span className="text-[11px] text-[#575B66]">
                          (Pass: {passThreshold}%)
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-4 text-xs">
                      <div>
                        <p className="text-[#575B66]">Auto</p>
                        <p className="text-base font-bold text-[#1E2028]">
                          {selectedSubmission.autoScore}
                        </p>
                      </div>
                      <div className="border-l border-[#1E2028]/10 pl-4">
                        <p className="text-[#575B66]">Manual</p>
                        <p className="text-base font-bold text-[#1E2028]">
                          {selectedSubmission.manualScore}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Expandable Integrity Timestamp Log */}
              {(() => {
                const log = selectedSubmission.integrityLog;
                const level = getIntegrityLevel(log);
                const events = log?.events ?? [];
                const hasAnyEvent =
                  events.length > 0 ||
                  (log?.tabSwitchCount ?? 0) > 0 ||
                  (log?.fullscreenExitCount ?? 0) > 0;

                return (
                  <div
                    className={`rounded-2xl border p-4 ${
                      level === 'flagged'
                        ? 'border-[#A8323E]/30 bg-[#A8323E]/6'
                        : level === 'caution'
                        ? 'border-[#C86D2D]/30 bg-[#F6E6D4]/50'
                        : 'border-[#2D6A6E]/20 bg-[#DCECEF]/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => hasAnyEvent && setShowIntegrityDetails((p) => !p)}
                      className={`w-full flex items-center justify-between gap-3 text-left ${
                        hasAnyEvent ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {level === 'clean' ? (
                          <ShieldCheck className="h-5 w-5 text-[#2D6A6E] shrink-0" />
                        ) : (
                          <ShieldAlert
                            className={`h-5 w-5 shrink-0 ${
                              level === 'flagged' ? 'text-[#A8323E]' : 'text-[#C86D2D]'
                            }`}
                          />
                        )}
                        <div>
                          <p className="text-xs font-bold text-[#1E2028]">
                            Integrity Summary
                          </p>
                          <p className="text-[11px] text-[#575B66]">
                            {hasAnyEvent
                              ? `${log?.tabSwitchCount ?? 0} tab switch(es) · ${
                                  log?.fullscreenExitCount ?? 0
                                } fullscreen exit(s) · ${events.length} logged event(s)`
                              : 'No integrity flags recorded during this attempt.'}
                          </p>
                        </div>
                      </div>
                      {hasAnyEvent && (
                        <span className="no-print text-[#575B66]">
                          {showIntegrityDetails ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </span>
                      )}
                    </button>

                    {hasAnyEvent && showIntegrityDetails && (
                      <div className="mt-3 pt-3 border-t border-[#1E2028]/10 space-y-1.5">
                        {events.map((evt, idx) => (
                          <div
                            key={`${evt.type}-${evt.at}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-1.5 text-xs"
                          >
                            <span className="font-semibold text-[#1E2028]">
                              {EVENT_LABELS[evt.type] ?? evt.type}
                            </span>
                            <span className="font-mono text-[11px] text-[#575B66]">
                              {formatDateTime(evt.at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Enhanced Per-Skill Breakdown Chart (All 6 Skills) */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#575B66] mb-3">
                  Per-Skill Breakdown & Readiness
                </h3>
                <div className="rounded-2xl border border-[#1E2028]/10 bg-white/80 p-4 space-y-3.5">
                  {ALL_SKILLS.map((skill, skillIdx) => {
                    const data = selectedSubmission.skillBreakdown[skill] ?? {
                      earned: 0,
                      total: 0,
                    };
                    const assessed = data.total > 0;
                    const pct = assessed ? Math.round((data.earned / data.total) * 100) : 0;
                    const band = assessed
                      ? getCefrReadinessBand(pct, passThreshold)
                      : null;

                    return (
                      <div key={skill} className={assessed ? '' : 'opacity-50'}>
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#1E2028]">
                              {SKILL_LABELS[skill]}
                            </span>
                            {band && (
                              <span
                                className={`rounded-full border px-2 py-0.2 text-[10px] font-bold ${READINESS_STYLES[band]}`}
                              >
                                {band}
                              </span>
                            )}
                          </div>
                          <span className="text-[#575B66]">
                            {assessed ? (
                              <>
                                <strong className="text-[#1E2028]">{data.earned}</strong>/
                                {data.total} pts ({pct}%)
                              </>
                            ) : (
                              'Not assessed'
                            )}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#1E2028]/8 overflow-hidden">
                          {assessed && (
                            <div
                              className={`h-full rounded-full progress-elastic animate-bar-fill ${
                                pct >= passThreshold + 15
                                  ? 'bg-[#2D6A6E]'
                                  : pct >= passThreshold
                                  ? 'bg-[#458B8F]'
                                  : pct >= Math.max(0, passThreshold - 15)
                                  ? 'bg-[#C86D2D]'
                                  : 'bg-[#A8323E]'
                              }`}
                              style={
                                {
                                  width: `${pct}%`,
                                  ['--bar-delay' as string]: skillIdx,
                                } as CSSProperties
                              }
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Question-by-question Review */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#575B66]">
                  Response Review
                </h3>

                {test.sections.map((section) => (
                  <div key={section.id} className="space-y-3">
                    <p className="text-xs font-bold text-[#1E2028] border-b border-[#1E2028]/10 pb-1">
                      {section.title}
                    </p>
                    {section.questions.map((question, idx) => {
                      const answer = selectedSubmission.answers[question.id];
                      const existingManual = draftGrades[question.id];
                      const isManual = isManualReviewQuestion(question.type);
                      const result = gradeQuestion(question, answer, existingManual);

                      return (
                        <div
                          key={question.id}
                          className={`rounded-2xl border p-4 space-y-2.5 ${
                            isManual
                              ? 'border-[#6E2430]/20 bg-[#6E2430]/4'
                              : result.isCorrect
                              ? 'border-[#2D6A6E]/25 bg-[#DCECEF]/35'
                              : result.earned > 0
                              ? 'border-[#C86D2D]/30 bg-[#F6E6D4]/35'
                              : 'border-[#A8323E]/25 bg-[#A8323E]/5'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              {question.type === 'audio_response' ? (
                                <Mic className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#6E2430]" />
                              ) : question.type === 'long_answer' ? (
                                <MessageSquare className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#6E2430]" />
                              ) : result.isCorrect ? (
                                <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#2D6A6E]" />
                              ) : (
                                <XCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#A8323E]" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span className="text-xs font-bold text-[#1E2028]">
                                    Q{idx + 1}
                                  </span>
                                  <SkillBadge skill={question.skill} />
                                  {result.partialDetail && (
                                    <span className="rounded bg-white border border-[#1E2028]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#575B66]">
                                      {result.partialDetail.correctCount}/
                                      {result.partialDetail.totalCount} correct
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm font-medium text-[#1E2028]">
                                  {question.prompt}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#1E2028] border border-[#1E2028]/12">
                              {result.earned}/{result.total} pts
                            </span>
                          </div>

                          {isManual ? (
                            <div className="space-y-3 pl-6">
                              {question.type === 'audio_response' ? (
                                <div className="rounded-xl border border-[#1E2028]/10 bg-white p-3.5 space-y-2">
                                  {isAudioAnswer(answer) ? (
                                    <>
                                      <p className="text-xs font-semibold text-[#575B66]">
                                        Student Recording (
                                        {formatDuration(answer.durationSeconds)})
                                      </p>
                                      <audio
                                        controls
                                        src={answer.audioDataUrl}
                                        className="w-full h-10 no-print"
                                      />
                                    </>
                                  ) : (
                                    <p className="text-sm text-[#575B66]">
                                      No audio recording submitted.
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <div className="rounded-xl border border-[#1E2028]/10 bg-white p-3.5 text-sm text-[#1E2028] whitespace-pre-wrap leading-relaxed">
                                    {typeof answer === 'string' && answer.trim()
                                      ? answer
                                      : 'No response submitted.'}
                                  </div>
                                  <p className="text-[11px] text-[#575B66]">
                                    Word count:{' '}
                                    <strong className="text-[#1E2028]">
                                      {countWords(
                                        typeof answer === 'string' ? answer : ''
                                      )}
                                    </strong>
                                    {question.minWords || question.maxWords
                                      ? ` (target: ${question.minWords ?? 0}–${
                                          question.maxWords ?? '∞'
                                        } words)`
                                      : ''}
                                  </p>
                                </>
                              )}

                              {/* Manual Grade Inputs */}
                              <div className="rounded-xl border border-[#6E2430]/20 bg-white p-3.5 space-y-3">
                                <div className="flex flex-wrap items-center gap-3">
                                  <label className="text-xs font-bold text-[#1E2028]">
                                    Manual Score (max {question.points})
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={question.points}
                                    step={0.5}
                                    value={existingManual?.score ?? ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === '') {
                                        const next = { ...draftGrades };
                                        delete next[question.id];
                                        setDraftGrades(next);
                                      } else {
                                        const num = Math.min(
                                          question.points,
                                          Math.max(0, Number(val))
                                        );
                                        setDraftGrades({
                                          ...draftGrades,
                                          [question.id]: {
                                            score: num,
                                            feedback: existingManual?.feedback ?? '',
                                          },
                                        });
                                      }
                                    }}
                                    placeholder={`0–${question.points}`}
                                    className="input-glass w-24 rounded-lg px-3 py-1.5 text-sm font-bold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-[#575B66] mb-1">
                                    Teacher Feedback
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={existingManual?.feedback ?? ''}
                                    onChange={(e) =>
                                      setDraftGrades({
                                        ...draftGrades,
                                        [question.id]: {
                                          score: existingManual?.score ?? 0,
                                          feedback: e.target.value,
                                        },
                                      })
                                    }
                                    placeholder={
                                      question.type === 'audio_response'
                                        ? 'Notes on pronunciation, fluency, and vocabulary...'
                                        : 'Share constructive notes on clarity, vocabulary, and structure...'
                                    }
                                    className="input-glass w-full rounded-lg px-3 py-2 text-xs"
                                  />
                                </div>
                              </div>
                            </div>
                          ) : question.type === 'matching' ? (
                            <div className="pl-6 space-y-1.5 text-xs">
                              {(question.pairs ?? []).map((pair) => {
                                const map = isMatchingAnswer(answer) ? answer : {};
                                const chosenId = map[pair.id];
                                const chosen = (question.pairs ?? []).find(
                                  (p) => p.id === chosenId
                                );
                                const ok = chosenId === pair.id;
                                return (
                                  <div
                                    key={pair.id}
                                    className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                                      ok
                                        ? 'border-[#2D6A6E]/25 bg-white text-[#235457]'
                                        : 'border-[#A8323E]/25 bg-white text-[#6E2430]'
                                    }`}
                                  >
                                    <span className="font-semibold">{pair.left}</span>
                                    <span>→</span>
                                    <span>{chosen?.right ?? 'No match'}</span>
                                    {!ok && (
                                      <span className="ml-auto text-[#235457] font-medium">
                                        (Expected: {pair.right})
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : question.type === 'word_bank' ? (
                            <div className="pl-6 space-y-1.5 text-xs">
                              <div className="flex flex-wrap gap-1.5">
                                {(question.correctAnswers ?? []).map((expected, bIdx) => {
                                  const given = Array.isArray(answer)
                                    ? answer[bIdx] ?? ''
                                    : '';
                                  const ok =
                                    given &&
                                    normalizeText(given) === normalizeText(expected);
                                  return (
                                    <span
                                      key={bIdx}
                                      className={`rounded-md border px-2 py-1 font-medium ${
                                        ok
                                          ? 'border-[#2D6A6E]/25 bg-white text-[#235457]'
                                          : 'border-[#A8323E]/25 bg-white text-[#6E2430]'
                                      }`}
                                    >
                                      #{bIdx + 1}: {given || '—'}
                                      {!ok && (
                                        <span className="ml-1 text-[#235457]">
                                          (→ {expected})
                                        </span>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="pl-6 space-y-1 text-xs">
                              <p className="text-[#575B66]">
                                <span className="font-semibold text-[#1E2028]">
                                  Student answer:
                                </span>{' '}
                                {getAnswerDisplay(question, answer)}
                              </p>
                              {!result.isCorrect && (
                                <p className="text-[#235457]">
                                  <span className="font-semibold">Correct answer:</span>{' '}
                                  {getCorrectAnswerDisplay(question)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Save Bar */}
            {testRequiresManualReview(test) && (
              <div className="no-print border-t border-[#1E2028]/10 bg-[#FFFCF6]/90 px-6 py-4 flex items-center justify-between gap-3">
                <p className="text-xs text-[#575B66]">
                  Saving updates manual score, total %, and marks as Graded.
                </p>
                <button
                  type="button"
                  disabled={savingGrade}
                  onClick={() => void handleSaveManualGrades()}
                  className="btn-brand inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {savingGrade ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Manual Grades
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
