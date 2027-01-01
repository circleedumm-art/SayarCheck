import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutGroup, motion } from 'motion/react';
import {
  Plus,
  Copy,
  CopyPlus,
  Eye,
  BarChart2,
  Pencil,
  Radio,
  Trash2,
  FileText,
  Users,
  Clock3,
  TrendingUp,
  Search,
  Loader2,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ModeBadge, TestStatusBadge } from '../components/Badges';
import { WovenBorder } from '../components/BurmeseMotifs';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  deleteTest,
  listSubmissionsForOwner,
  listTests,
  saveTest,
} from '../services/storage';
import {
  cloneQuestion,
  flattenQuestions,
  formatRelativeDate,
  generateId,
  generateShareCode,
} from '../utils/grading';
import { formatTeacherGreeting } from '../utils/honorific';
import type { Submission, TeacherProfile, Test, TestMode } from '../types/sayarcheck';

type FilterMode = 'all' | TestMode;

function getWarmGreeting(
  date: Date = new Date(),
  profile?: Partial<TeacherProfile> | null
): {
  en: string;
  my: string;
  sub: string;
} {
  const en = formatTeacherGreeting(profile, 'en');
  const my = formatTeacherGreeting(profile, 'my');
  const hour = date.getHours();
  if (hour < 12) {
    return {
      en,
      my,
      sub: 'A bright morning for shaping curious minds.',
    };
  }
  if (hour < 17) {
    return {
      en,
      my,
      sub: 'Wishing you a calm and productive afternoon of teaching.',
    };
  }
  return {
    en,
    my,
    sub: 'Warm evening greetings — your students’ progress awaits.',
  };
}

export function DashboardPage() {
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const greeting = useMemo(
    () => getWarmGreeting(new Date(), user),
    [user]
  );

  const [tests, setTests] = useState<Test[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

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

  useEffect(() => {
    if (location.hash === '#results' && !loading) {
      const el = document.getElementById('results');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, loading]);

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

  const handleDuplicate = async (test: Test) => {
    if (!user || duplicatingId) return;
    setDuplicatingId(test.id);
    const now = new Date().toISOString();
    const copy: Test = {
      ...test,
      id: generateId('test'),
      ownerId: user.uid,
      title: `${test.title.trim() || 'Untitled Test'} (Copy)`,
      status: 'draft',
      shareCode: generateShareCode(6),
      createdAt: now,
      updatedAt: now,
      sections: test.sections.map((section) => ({
        ...section,
        id: generateId('sec'),
        questions: section.questions.map((question) => cloneQuestion(question)),
      })),
    };
    try {
      const saved = await saveTest(copy, isDemo);
      setTests((prev) => [saved, ...prev]);
      toast('Test duplicated');
    } catch (error) {
      console.error('SayarCheck: failed to duplicate test:', error);
      toast('Unable to duplicate the test. Please try again.', 'error');
    } finally {
      setDuplicatingId(null);
    }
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 animate-fade-in-up">
        <div>
          <div className="inline-flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E2028]">
              {greeting.en}
            </h1>
            <span
              lang="my"
              className="font-my text-base sm:text-lg font-semibold text-[var(--sc-primary)]"
            >
              {greeting.my}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#575B66]">
            {greeting.sub} Create, share, and grade Quizzes, Assessments, and Exams in one place.
          </p>
        </div>
        <Link
          to="/builder/new"
          className="btn-brand press-bounce inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shrink-0"
        >
          <Plus className="h-4.5 w-4.5" strokeWidth={2.5} />
          Create New
        </Link>
      </div>
      <WovenBorder className="pointer-events-none mt-4 h-3.5 w-full max-w-sm text-[var(--sc-primary)] opacity-20" />

      {/* Summary Stat Cards */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div
          className="glass-card spring-card animate-stagger-in rounded-3xl p-4 sm:p-5"
          style={{ ['--stagger' as string]: 0 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#575B66]">Active Tests</span>
            <span className="rounded-xl bg-[#DCECEF] p-2 text-[#2D6A6E]">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#1E2028]">
            {stats.activeTests}
          </p>
          <p className="mt-0.5 text-xs text-[#575B66]/80">
            {tests.length} total created
          </p>
        </div>

        <div
          className="glass-card spring-card animate-stagger-in rounded-3xl p-4 sm:p-5"
          style={{ ['--stagger' as string]: 1 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#575B66]">Total Submissions</span>
            <span className="rounded-xl bg-[#6E2430]/10 p-2 text-[#6E2430]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#1E2028]">
            {stats.totalSubmissions}
          </p>
          <p className="mt-0.5 text-xs text-[#575B66]/80">Across all tests</p>
        </div>

        <div
          className="glass-card spring-card animate-stagger-in rounded-3xl p-4 sm:p-5"
          style={{ ['--stagger' as string]: 2 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#575B66]">Pending Review</span>
            <span className="rounded-xl bg-[#F6E6D4] p-2 text-[#C86D2D]">
              <Clock3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#1E2028]">
            {stats.pendingReview}
          </p>
          <p className="mt-0.5 text-xs text-[#575B66]/80">
            {stats.pendingReview > 0 ? 'Essays / audio awaiting grades' : 'All caught up'}
          </p>
        </div>

        <div
          className="glass-card spring-card animate-stagger-in rounded-3xl p-4 sm:p-5"
          style={{ ['--stagger' as string]: 3 }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#575B66]">Average Score</span>
            <span className="rounded-xl bg-[#261C21]/10 p-2 text-[#261C21]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#1E2028]">
            {stats.totalSubmissions > 0 ? `${stats.avgScore}%` : '—'}
          </p>
          <p className="mt-0.5 text-xs text-[#575B66]/80">Overall accuracy</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <LayoutGroup id="dashboard-filter">
          <div className="glass-pill inline-flex items-center gap-1 rounded-full p-1 overflow-x-auto">
            {tabs.map((tab) => {
              const active = filterMode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterMode(tab.key)}
                  aria-pressed={active}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'text-[var(--sc-primary)]'
                      : 'text-[#575B66] hover:bg-[#1E2028]/6 hover:text-[#1E2028]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="dashboard-filter-pill"
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface-strong)] shadow-xs"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={`relative z-10 rounded-full px-1.5 py-0.2 text-[10px] ${
                      active
                        ? 'bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]'
                        : 'bg-[#1E2028]/8 text-[#575B66]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#575B66]/70" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or code..."
            className="input-glass w-full rounded-full py-2 pl-9.5 pr-4 text-sm"
          />
        </div>
      </div>

      {/* Test Cards Grid */}
      <div id="results" className="scroll-mt-24" />
      {loading ? (
        <div className="mt-12 flex items-center justify-center gap-2 text-sm text-[#575B66]">
          <Loader2 className="h-5 w-5 animate-spin text-[#6E2430]" />
          Loading your tests...
        </div>
      ) : filteredTests.length === 0 ? (
        <div className="glass-card mt-8 rounded-3xl border-dashed border-[#1E2028]/20 p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-[#DACCB6]" />
          <h3 className="mt-3 text-base font-bold text-[#1E2028]">
            No matching tests found
          </h3>
          <p className="mt-1 text-sm text-[#575B66]">
            {search || filterMode !== 'all'
              ? 'Try clearing your filter or search query.'
              : 'Create your first Quiz, Assessment, or Exam to get started.'}
          </p>
          <Link
            to="/builder/new"
            className="btn-brand mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            Create New Test
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTests.map((test, testIdx) => {
            const qCount = flattenQuestions(test).length;
            const testSubs = submissionsByTest[test.id] ?? [];
            const pendingCount = testSubs.filter(
              (s) => s.status === 'pending_review'
            ).length;
            const isCopied = copiedId === test.id;
            const isHardened =
              test.mode === 'exam' &&
              Boolean(
                test.settings.requireFullscreen ||
                  test.settings.detectTabSwitches ||
                  test.settings.blockCopyPaste
              );

            return (
              <article
                key={test.id}
                style={{ ['--stagger' as string]: testIdx }}
                className={`flex flex-col rounded-3xl p-5 spring-card animate-stagger-in hover:-translate-y-0.5 hover:shadow-xl ${
                  test.mode === 'exam' ? 'glass-card-exam' : 'glass-card'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ModeBadge mode={test.mode} />
                    <TestStatusBadge status={test.status} />
                    {isHardened && (
                      <span
                        title="Proctoring rules enabled"
                        className="inline-flex items-center gap-1 rounded-full bg-[#6E2430]/10 px-2 py-0.5 text-[10px] font-bold text-[#6E2430]"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        Hardened
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(test)}
                    className="rounded-full p-1.5 text-[#575B66]/50 hover:bg-[#A8323E]/10 hover:text-[#A8323E] cursor-pointer"
                    title="Delete test"
                    aria-label="Delete test"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3.5 flex-1">
                  <h2 className="text-base font-bold text-[#1E2028] leading-snug line-clamp-2">
                    {test.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#575B66] line-clamp-2 leading-relaxed">
                    {test.description || 'No description added.'}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-[#1E2028]/8 py-3 text-xs text-[#575B66]">
                  <span>
                    <strong className="text-[#1E2028]">{qCount}</strong> questions
                  </span>
                  <span>
                    <strong className="text-[#1E2028]">{testSubs.length}</strong>{' '}
                    submissions
                  </span>
                  {pendingCount > 0 && (
                    <span className="font-semibold text-[#C86D2D]">
                      {pendingCount} needs review
                    </span>
                  )}
                  <span className="ml-auto font-mono font-bold text-[#6E2430]">
                    {test.shareCode}
                  </span>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-1.5">
                  <Link
                    to={`/builder/${test.id}`}
                    className="quick-action-btn inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2028]/10 bg-[var(--sc-surface-strong)] px-2 py-2 text-[11px] font-semibold sc-ink hover:border-[var(--sc-primary)]/35 hover:text-[var(--sc-primary)]"
                    title="Edit test"
                    aria-label="Edit test"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    Edit
                  </Link>

                  <Link
                    to={`/host/${test.id}`}
                    className="quick-action-btn inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--sc-primary)]/25 bg-[var(--sc-surface-tint)] px-2 py-2 text-[11px] font-semibold text-[var(--sc-primary)] hover:border-[var(--sc-primary)]/50"
                    title="Host live game"
                    aria-label="Host live game"
                  >
                    <Radio className="h-3.5 w-3.5 shrink-0" />
                    Host Live
                  </Link>

                  <Link
                    to={`/results/${test.id}`}
                    className="quick-action-btn inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2028]/10 bg-[var(--sc-surface-strong)] px-2 py-2 text-[11px] font-semibold sc-ink hover:border-[var(--sc-primary)]/35 hover:text-[var(--sc-primary)]"
                    title="View results & grading"
                    aria-label="View results"
                  >
                    <BarChart2 className="h-3.5 w-3.5 shrink-0" />
                    Results
                  </Link>

                  <button
                    type="button"
                    onClick={() => void handleCopyLink(test)}
                    className={`quick-action-btn inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-semibold cursor-pointer ${
                      isCopied
                        ? 'border-[#2D6A6E]/40 bg-[#DCECEF] text-[#235457]'
                        : 'border-[#1E2028]/10 bg-[var(--sc-surface-strong)] text-[var(--sc-ink)] hover:border-[var(--sc-primary)]/35 hover:text-[var(--sc-primary)]'
                    }`}
                    title="Copy student share link"
                    aria-label="Copy share link"
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                    )}
                    {isCopied ? 'Copied' : 'Copy Link'}
                  </button>

                  <button
                    type="button"
                    disabled={duplicatingId === test.id}
                    onClick={() => void handleDuplicate(test)}
                    className="quick-action-btn inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2028]/10 bg-[var(--sc-surface-strong)] px-2 py-2 text-[11px] font-semibold sc-ink hover:border-[var(--sc-primary)]/35 hover:text-[var(--sc-primary)] disabled:opacity-50 cursor-pointer"
                    title="Duplicate test"
                    aria-label="Duplicate test"
                  >
                    {duplicatingId === test.id ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    ) : (
                      <CopyPlus className="h-3.5 w-3.5 shrink-0" />
                    )}
                    Duplicate
                  </button>

                  <Link
                    to={`/t/${test.shareCode}?preview=1`}
                    target="_blank"
                    className="quick-action-btn inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1E2028]/10 bg-[var(--sc-surface-strong)] px-2 py-2 text-[11px] font-semibold sc-ink hover:border-[var(--sc-primary)]/35 hover:text-[var(--sc-primary)]"
                    title="Preview as student"
                    aria-label="Preview as student"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    Preview
                  </Link>
                </div>

                <p className="mt-2.5 text-[11px] text-[#575B66]/70">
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
