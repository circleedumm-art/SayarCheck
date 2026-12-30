import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock3,
  Copy,
  Loader2,
  Save,
  X,
  Users,
  TrendingUp,
  AlertCircle,
  MessageSquare,
  Mic,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import {
  ModeBadge,
  SkillBadge,
  SubmissionStatusBadge,
} from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getTestById,
  listSubmissionsForTest,
  saveSubmission,
} from '../services/storage';
import {
  ALL_SKILLS,
  SKILL_LABELS,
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
  getCorrectAnswerDisplay,
  gradeQuestion,
  isAudioAnswer,
  isManualReviewQuestion,
  isMatchingAnswer,
  normalizeText,
  testRequiresManualReview,
} from '../utils/grading';

export function ResultsPage() {
  const { testId } = useParams<{ testId: string }>();
  const { isDemo } = useAuth();
  const { toast } = useToast();

  const [test, setTest] = useState<Test | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftGrades, setDraftGrades] = useState<Record<string, ManualQuestionGrade>>({});
  const [savingGrade, setSavingGrade] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!testId) return;
      setLoading(true);
      try {
        const [loadedTest, loadedSubs] = await Promise.all([
          getTestById(testId, isDemo),
          listSubmissionsForTest(testId, isDemo),
        ]);
        setTest(loadedTest);
        setSubmissions(loadedSubs);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [testId, isDemo]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedId) ?? null,
    [submissions, selectedId]
  );

  useEffect(() => {
    if (selectedSubmission) {
      setDraftGrades(selectedSubmission.manualGrades ?? {});
    } else {
      setDraftGrades({});
    }
  }, [selectedSubmission?.id]);

  const stats = useMemo(() => {
    const total = submissions.length;
    const pending = submissions.filter((s) => s.status === 'pending_review').length;
    const avg =
      total > 0
        ? Math.round(submissions.reduce((sum, s) => sum + s.percentage, 0) / total)
        : 0;
    return { total, pending, avg };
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

  if (loading) {
    return (
      <AppShell>
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Loading submissions...
        </div>
      </AppShell>
    );
  }

  if (!test) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Test not found</h2>
          <Link
            to="/dashboard"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </AppShell>
    );
  }

  const activeSkills = (submission: Submission) =>
    ALL_SKILLS.filter((skill) => submission.skillBreakdown[skill]?.total > 0);

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            to="/dashboard"
            className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ModeBadge mode={test.mode} compact />
              <span className="font-mono text-xs font-semibold text-slate-500">
                Code: {test.shareCode}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {test.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Submissions & Grading Hub
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyShare()}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <Copy className="h-4 w-4" />
          Copy Student Link
        </button>
      </div>

      {/* Mini Stats */}
      <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4 max-w-2xl">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Users className="h-3.5 w-3.5" />
            Submissions
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock3 className="h-3.5 w-3.5 text-amber-500" />
            Needs Review
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.pending}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
            Avg Score
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.total > 0 ? `${stats.avg}%` : '—'}
          </p>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {submissions.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No submissions yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Share <span className="font-mono font-semibold">/t/{test.shareCode}</span>{' '}
              with your students to start collecting responses.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Auto Score</th>
                  <th className="px-4 py-3.5">Manual Score</th>
                  <th className="px-4 py-3.5">Total %</th>
                  <th className="px-4 py-3.5">Submitted</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => (
                  <tr
                    key={sub.id}
                    onClick={() => setSelectedId(sub.id)}
                    className={`cursor-pointer hover:bg-indigo-50/40 ${
                      selectedId === sub.id ? 'bg-indigo-50/60' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{sub.studentName}</p>
                      {sub.studentRef && (
                        <p className="text-[11px] font-mono text-slate-400">
                          {sub.studentRef}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <SubmissionStatusBadge status={sub.status} />
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700">
                      {sub.autoScore}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700">
                      {sub.manualScore}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-bold ${
                          sub.percentage >= (test.settings.passScorePercent ?? 60)
                            ? 'text-emerald-700'
                            : 'text-rose-600'
                        }`}
                      >
                        {sub.percentage}%
                      </span>
                      <span className="ml-1 text-xs text-slate-400">
                        ({sub.autoScore + sub.manualScore}/{sub.totalPossibleScore})
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(sub.submittedAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(sub.id);
                        }}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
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

      {/* Grading Detail Drawer / Modal */}
      {selectedSubmission && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="h-full w-full max-w-2xl bg-white shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 bg-slate-50/70">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">
                    {selectedSubmission.studentName}
                  </h2>
                  <SubmissionStatusBadge status={selectedSubmission.status} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Submitted {formatDateTime(selectedSubmission.submittedAt)}
                  {selectedSubmission.studentRef
                    ? ` · Ref: ${selectedSubmission.studentRef}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Overall Score Summary */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Overall Score
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-slate-900">
                    {selectedSubmission.percentage}%
                    <span className="ml-2 text-base font-medium text-slate-500">
                      ({selectedSubmission.autoScore + selectedSubmission.manualScore} /{' '}
                      {selectedSubmission.totalPossibleScore} pts)
                    </span>
                  </p>
                </div>
                <div className="flex gap-4 text-xs">
                  <div>
                    <p className="text-slate-400">Auto</p>
                    <p className="text-base font-bold text-slate-800">
                      {selectedSubmission.autoScore}
                    </p>
                  </div>
                  <div className="border-l border-slate-200 pl-4">
                    <p className="text-slate-400">Manual</p>
                    <p className="text-base font-bold text-slate-800">
                      {selectedSubmission.manualScore}
                    </p>
                  </div>
                </div>
              </div>

              {/* Per-skill Breakdown Chart */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Skill Breakdown
                </h3>
                <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                  {activeSkills(selectedSubmission).map((skill) => {
                    const data = selectedSubmission.skillBreakdown[skill];
                    const pct =
                      data.total > 0 ? Math.round((data.earned / data.total) * 100) : 0;
                    return (
                      <div key={skill}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-800">
                            {SKILL_LABELS[skill]}
                          </span>
                          <span className="text-slate-500">
                            <strong className="text-slate-900">{data.earned}</strong>/
                            {data.total} pts ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              pct >= 75
                                ? 'bg-emerald-500'
                                : pct >= 50
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Question-by-question Review */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Response Review
                </h3>

                {test.sections.map((section) => (
                  <div key={section.id} className="space-y-3">
                    <p className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-1">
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
                          className={`rounded-xl border p-4 space-y-2.5 ${
                            isManual
                              ? 'border-indigo-200 bg-indigo-50/20'
                              : result.isCorrect
                              ? 'border-emerald-200 bg-emerald-50/30'
                              : result.earned > 0
                              ? 'border-amber-200 bg-amber-50/30'
                              : 'border-rose-200 bg-rose-50/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              {question.type === 'audio_response' ? (
                                <Mic className="h-4.5 w-4.5 shrink-0 mt-0.5 text-indigo-600" />
                              ) : question.type === 'long_answer' ? (
                                <MessageSquare className="h-4.5 w-4.5 shrink-0 mt-0.5 text-indigo-600" />
                              ) : result.isCorrect ? (
                                <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5 text-emerald-600" />
                              ) : (
                                <XCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-500" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span className="text-xs font-bold text-slate-700">
                                    Q{idx + 1}
                                  </span>
                                  <SkillBadge skill={question.skill} />
                                  {result.partialDetail && (
                                    <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                      {result.partialDetail.correctCount}/
                                      {result.partialDetail.totalCount} correct
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm font-medium text-slate-900">
                                  {question.prompt}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-xs font-bold text-slate-700 border border-slate-200">
                              {result.earned}/{result.total} pts
                            </span>
                          </div>

                          {isManual ? (
                            <div className="space-y-3 pl-6">
                              {question.type === 'audio_response' ? (
                                <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
                                  {isAudioAnswer(answer) ? (
                                    <>
                                      <p className="text-xs font-semibold text-slate-600">
                                        Student Recording (
                                        {formatDuration(answer.durationSeconds)})
                                      </p>
                                      <audio
                                        controls
                                        src={answer.audioDataUrl}
                                        className="w-full h-10"
                                      />
                                    </>
                                  ) : (
                                    <p className="text-sm text-slate-500">
                                      No audio recording submitted.
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                                    {typeof answer === 'string' && answer.trim()
                                      ? answer
                                      : 'No response submitted.'}
                                  </div>
                                  <p className="text-[11px] text-slate-500">
                                    Word count:{' '}
                                    <strong>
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
                              <div className="rounded-xl border border-indigo-200 bg-white p-3.5 space-y-3">
                                <div className="flex flex-wrap items-center gap-3">
                                  <label className="text-xs font-bold text-slate-700">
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
                                    className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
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
                                        ? 'border-emerald-200 bg-white text-emerald-800'
                                        : 'border-rose-200 bg-white text-rose-800'
                                    }`}
                                  >
                                    <span className="font-semibold">{pair.left}</span>
                                    <span>→</span>
                                    <span>{chosen?.right ?? 'No match'}</span>
                                    {!ok && (
                                      <span className="ml-auto text-emerald-700 font-medium">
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
                                          ? 'border-emerald-200 bg-white text-emerald-700'
                                          : 'border-rose-200 bg-white text-rose-700'
                                      }`}
                                    >
                                      #{bIdx + 1}: {given || '—'}
                                      {!ok && (
                                        <span className="ml-1 text-emerald-700">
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
                              <p className="text-slate-700">
                                <span className="font-semibold">Student answer:</span>{' '}
                                {getAnswerDisplay(question, answer)}
                              </p>
                              {!result.isCorrect && (
                                <p className="text-emerald-700">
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
              <div className="border-t border-slate-200 bg-white px-6 py-4 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Saving updates manual score, total %, and marks as Graded.
                </p>
                <button
                  type="button"
                  disabled={savingGrade}
                  onClick={() => void handleSaveManualGrades()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shrink-0"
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
