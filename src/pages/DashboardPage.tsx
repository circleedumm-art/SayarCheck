import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Copy,
  Eye,
  BarChart2,
  Pencil,
  Trash2,
  FileText,
  Users,
  Clock3,
  TrendingUp,
  Search,
  Loader2,
  Check,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ModeBadge, TestStatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteTest,
  listSubmissionsForOwner,
  listTests,
} from '../services/storage';
import { flattenQuestions, formatRelativeDate } from '../utils/grading';
import type { Submission, Test, TestMode } from '../types/sayarcheck';

type FilterMode = 'all' | TestMode;

export function DashboardPage() {
  const { user, isDemo } = useAuth();
  const { toast } = useToast();

  const [tests, setTests] = useState<Test[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [loadedTests, loadedSubs] = await Promise.all([
        listTests(user.uid, isDemo),
        listSubmissionsForOwner(user.uid, isDemo),
      ]);
      setTests(loadedTests);
      setSubmissions(loadedSubs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user, isDemo]);

  const submissionsByTest = useMemo(() => {
    const map: Record<string, Submission[]> = {};
    for (const sub of submissions) {
      if (!map[sub.testId]) map[sub.testId] = [];
      map[sub.testId].push(sub);
    }
    return map;
  }, [submissions]);

  const stats = useMemo(() => {
    const activeTests = tests.filter((t) => t.status === 'published').length;
    const totalSubmissions = submissions.length;
    const pendingReview = submissions.filter((s) => s.status === 'pending_review').length;
    const avgScore =
      submissions.length > 0
        ? Math.round(
            submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length
          )
        : 0;
    return { activeTests, totalSubmissions, pendingReview, avgScore };
  }, [tests, submissions]);

  const filteredTests = useMemo(() => {
    return tests.filter((test) => {
      if (filterMode !== 'all' && test.mode !== filterMode) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          test.title.toLowerCase().includes(q) ||
          test.shareCode.toLowerCase().includes(q) ||
          test.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tests, filterMode, search]);

  const handleCopyLink = async (test: Test) => {
    const url = `${window.location.origin}/t/${test.shareCode}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // fallback
    }
    setCopiedId(test.id);
    toast(`Share link copied (${test.shareCode})`);
    window.setTimeout(() => setCopiedId((prev) => (prev === test.id ? null : prev)), 1800);
  };

  const handleDelete = async (test: Test) => {
    const confirmed = window.confirm(
      `Delete "${test.title}" and all of its submissions? This cannot be undone.`
    );
    if (!confirmed) return;
    await deleteTest(test.id, isDemo);
    setTests((prev) => prev.filter((t) => t.id !== test.id));
    setSubmissions((prev) => prev.filter((s) => s.testId !== test.id));
    toast('Test deleted', 'info');
  };

  const tabs: { key: FilterMode; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: tests.length },
    { key: 'quiz', label: 'Quiz', count: tests.filter((t) => t.mode === 'quiz').length },
    {
      key: 'assessment',
      label: 'Assessment',
      count: tests.filter((t) => t.mode === 'assessment').length,
    },
    { key: 'exam', label: 'Exam', count: tests.filter((t) => t.mode === 'exam').length },
  ];

  return (
    <AppShell>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Teacher Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, share, and grade your Quizzes, Assessments, and Exams in one place.
          </p>
        </div>
        <Link
          to="/builder/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 shrink-0"
        >
          <Plus className="h-4.5 w-4.5" strokeWidth={2.5} />
          Create New
        </Link>
      </div>

      {/* Summary Stat Cards */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Tests</span>
            <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {stats.activeTests}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {tests.length} total created
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Submissions</span>
            <span className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {stats.totalSubmissions}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">Across all tests</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Pending Review</span>
            <span className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
              <Clock3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {stats.pendingReview}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {stats.pendingReview > 0 ? 'Essays awaiting grades' : 'All caught up'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Average Score</span>
            <span className="rounded-lg bg-sky-50 p-1.5 text-sky-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            {stats.totalSubmissions > 0 ? `${stats.avgScore}%` : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">Overall accuracy</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = filterMode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterMode(tab.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or code..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>
      </div>

      {/* Test Cards Grid */}
      {loading ? (
        <div className="mt-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Loading your tests...
        </div>
      ) : filteredTests.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No matching tests found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {search || filterMode !== 'all'
              ? 'Try clearing your filter or search query.'
              : 'Create your first Quiz, Assessment, or Exam to get started.'}
          </p>
          <Link
            to="/builder/new"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create New Test
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTests.map((test) => {
            const qCount = flattenQuestions(test).length;
            const testSubs = submissionsByTest[test.id] ?? [];
            const pendingCount = testSubs.filter(
              (s) => s.status === 'pending_review'
            ).length;
            const isCopied = copiedId === test.id;

            return (
              <article
                key={test.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ModeBadge mode={test.mode} />
                    <TestStatusBadge status={test.status} />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(test)}
                    className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    title="Delete test"
                    aria-label="Delete test"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3.5 flex-1">
                  <h2 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                    {test.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {test.description || 'No description added.'}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-slate-100 py-3 text-xs text-slate-600">
                  <span>
                    <strong className="text-slate-900">{qCount}</strong> questions
                  </span>
                  <span>
                    <strong className="text-slate-900">{testSubs.length}</strong>{' '}
                    submissions
                  </span>
                  {pendingCount > 0 && (
                    <span className="font-semibold text-amber-700">
                      {pendingCount} needs review
                    </span>
                  )}
                  <span className="ml-auto font-mono font-semibold text-slate-500">
                    {test.shareCode}
                  </span>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(test)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                      isCopied
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>

                  <Link
                    to={`/t/${test.shareCode}?preview=1`}
                    target="_blank"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    title="Preview as student"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Link>

                  <Link
                    to={`/results/${test.id}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    title="View results & grading"
                  >
                    <BarChart2 className="h-3.5 w-3.5" />
                    Results
                  </Link>

                  <Link
                    to={`/builder/${test.id}`}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    title="Edit test"
                    aria-label="Edit test"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <p className="mt-2.5 text-[11px] text-slate-400">
                  Updated {formatRelativeDate(test.updatedAt)}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
