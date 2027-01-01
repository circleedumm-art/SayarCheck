import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Columns2,
  Copy,
  Eye,
  Languages,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  BookOpen,
  Lock,
  UserPlus,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ModeBadge, SkillBadge, TestStatusBadge } from '../components/Badges';
import { QuestionEditor } from '../components/QuestionEditor';
import { AudioFieldEditor } from '../components/AudioFieldEditor';
import {
  GenerateWithAiModal,
  type AiQuizInsertPayload,
} from '../components/GenerateWithAiModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getTestById, saveTest } from '../services/storage';
import {
  createExamAssignment,
  listSayarLogStudents,
} from '../services/examAssignments';
import {
  formatIntegrationError,
  getSafeReturnTo,
} from '../utils/examAssignments';
import {
  ALL_SKILLS,
  SKILL_LABELS,
  type Question,
  type SayarLogStudent,
  type SkillTag,
  type Test,
  type TestMode,
  type TestSection,
  type TestStatus,
} from '../types/sayarcheck';
import {
  cloneQuestion,
  computeTotalPossibleScore,
  flattenQuestions,
  generateId,
  generateShareCode,
  testRequiresManualReview,
} from '../utils/grading';

function createBlankTest(ownerId: string): Test {
  const now = new Date().toISOString();
  return {
    id: generateId('test'),
    ownerId,
    title: '',
    description: '',
    mode: 'quiz',
    status: 'draft',
    shareCode: generateShareCode(6),
    settings: {
      timeLimitMinutes: 15,
      passScorePercent: 70,
      shuffleQuestions: false,
      showInstantFeedback: true,
    },
    sections: [
      {
        id: generateId('sec'),
        title: 'Section 1',
        skill: 'grammar',
        passage: '',
        questions: [
          {
            id: generateId('q'),
            type: 'mcq_single',
            skill: 'grammar',
            prompt: '',
            points: 2,
            options: [
              { id: generateId('opt'), text: 'Option A' },
              { id: generateId('opt'), text: 'Option B' },
              { id: generateId('opt'), text: 'Option C' },
            ],
            correctAnswers: [],
          },
        ],
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function createBlankQuestion(skill: SkillTag): Question {
  const opt1 = generateId('opt');
  return {
    id: generateId('q'),
    type: 'mcq_single',
    skill,
    prompt: '',
    points: 2,
    options: [
      { id: opt1, text: '' },
      { id: generateId('opt'), text: '' },
      { id: generateId('opt'), text: '' },
    ],
    correctAnswers: [opt1],
  };
}

export function BuilderPage() {
  const { testId } = useParams<{ testId?: string }>();
  const isNew = !testId || testId === 'new';

  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const source = searchParams.get('source')?.trim() ?? '';
  const studentId = searchParams.get('studentId')?.trim() ?? '';
  const studentCode = searchParams.get('studentCode')?.trim() ?? '';
  const sessionId = searchParams.get('sessionId')?.trim() ?? '';
  const returnToRaw = searchParams.get('returnTo');
  const isSayarLogFlow = source === 'sayarlog';
  const safeReturnTo = getSafeReturnTo(returnToRaw);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hasSavedTest, setHasSavedTest] = useState(!isNew);
  const [showSetupMy, setShowSetupMy] = useState(false);
  const [openSectionMy, setOpenSectionMy] = useState<Record<string, boolean>>({});
  const [openSectionPanels, setOpenSectionPanels] = useState<Record<string, boolean>>({});
  const [aiModalSectionId, setAiModalSectionId] = useState<string | null>(null);
  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [sayarLogStudents, setSayarLogStudents] = useState<SayarLogStudent[]>([]);
  const [assigningStudentId, setAssigningStudentId] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const autoAssignedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setLoading(true);
      try {
        if (isNew) {
          const blank = createBlankTest(user.uid);
          // ensure first option is pre-selected as correct
          const firstOpt = blank.sections[0].questions[0].options?.[0]?.id;
          if (firstOpt) {
            blank.sections[0].questions[0].correctAnswers = [firstOpt];
          }
          setTest(blank);
        } else if (testId) {
          const existing = await getTestById(testId, isDemo);
          if (!existing) {
            toast('Test not found', 'error');
            navigate('/dashboard', { replace: true });
            return;
          }
          setTest(existing);
          if (existing.titleMy?.trim() || existing.descriptionMy?.trim()) {
            setShowSetupMy(true);
          }
          const initialOpen: Record<string, boolean> = {};
          for (const sec of existing.sections) {
            if (sec.titleMy?.trim() || sec.passageMy?.trim()) {
              initialOpen[sec.id] = true;
            }
          }
          setOpenSectionMy(initialOpen);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [testId, isNew, user, isDemo]);

  if (loading || !test) {
    return (
      <AppShell>
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#575B66]">
          <Loader2 className="h-5 w-5 animate-spin text-[#6E2430]" />
          Loading test builder...
        </div>
      </AppShell>
    );
  }

  const totalQuestions = flattenQuestions(test).length;
  const totalPoints = computeTotalPossibleScore(test);
  const hasManualQuestions = testRequiresManualReview(test);
  const shareUrl = `${window.location.origin}/t/${test.shareCode}`;

  const handleSave = async (statusOverride?: TestStatus) => {
    if (!test.title.trim()) {
      toast('Please enter a test title first', 'error');
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      const toSave: Test = statusOverride ? { ...test, status: statusOverride } : test;
      const saved = await saveTest(toSave, isDemo);
      setTest(saved);
      setHasSavedTest(true);
      toast(
        statusOverride === 'published'
          ? 'Test published and ready to share!'
          : 'Changes saved'
      );

      if (isNew) {
        if (isSayarLogFlow && saved.id && saved.shareCode) {
          if (!studentId) {
            toast('SayarLog link is missing a student reference', 'error');
          } else {
            const assignmentKey = `${saved.id}:${studentId}`;
            if (autoAssignedKeyRef.current !== assignmentKey) {
              try {
                await createExamAssignment(
                  {
                    ownerId: user?.uid || saved.ownerId,
                    studentId,
                    studentCode: studentCode.trim() || studentId,
                    sessionId: sessionId || undefined,
                    testId: saved.id,
                    shareCode: saved.shareCode,
                    title: saved.title,
                  },
                  isDemo
                );
                autoAssignedKeyRef.current = assignmentKey;
                toast('Test assigned in SayarLog');
              } catch (err) {
                console.error('SayarCheck: unable to create SayarLog assignment:', err);
                const message = formatIntegrationError(
                  err,
                  'Unable to create SayarLog assignment.'
                );
                toast(
                  `Test saved, but SayarLog assignment failed (${message}) — save again to retry`,
                  'error'
                );
                return;
              }
            }
            if (safeReturnTo) {
              window.location.assign(safeReturnTo);
              return;
            }
          }
        }
        navigate(
          `/builder/${saved.id}${
            searchParams.toString() ? `?${searchParams.toString()}` : ''
          }`,
          { replace: true }
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const openStudentPicker = async () => {
    if (!user) {
      const message = 'Sign in to load SayarLog students.';
      console.error('SayarCheck: cannot open SayarLog student picker without a signed-in user.');
      setPickerError(message);
      setShowStudentPicker(true);
      toast(message, 'error');
      return;
    }
    setShowStudentPicker(true);
    setLoadingStudents(true);
    setPickerError(null);
    try {
      const students = await listSayarLogStudents(user.uid, isDemo);
      setSayarLogStudents(students);
    } catch (err) {
      console.error('SayarCheck: unable to load SayarLog students:', err);
      const message = formatIntegrationError(err, 'Unable to load SayarLog students.');
      setPickerError(message);
      toast(`Unable to load SayarLog students: ${message}`, 'error');
      setSayarLogStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleAssignStudent = async (student: SayarLogStudent) => {
    if (!test || !user) {
      const message = !user
        ? 'Sign in to assign students in SayarLog.'
        : 'Save the test before assigning a student.';
      console.error('SayarCheck: cannot assign student in SayarLog:', message);
      setPickerError(message);
      toast(message, 'error');
      return;
    }
    setAssigningStudentId(student.id);
    setPickerError(null);
    try {
      const studentCode = student.studentCode?.trim() || student.id;
      await createExamAssignment(
        {
          ownerId: user.uid,
          studentId: student.id,
          studentCode,
          testId: test.id,
          shareCode: test.shareCode,
          title: test.title,
        },
        isDemo
      );
      toast(`${student.name} assigned in SayarLog`);
      setShowStudentPicker(false);
    } catch (err) {
      console.error('SayarCheck: unable to create SayarLog assignment:', err);
      const message = formatIntegrationError(
        err,
        'Unable to assign student in SayarLog.'
      );
      setPickerError(message);
      toast(`Unable to assign ${student.name} in SayarLog: ${message}`, 'error');
    } finally {
      setAssigningStudentId(null);
    }
  };

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore
    }
    setCopied(true);
    toast('Share link copied to clipboard!');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const selectMode = (mode: TestMode) => {
    setTest({
      ...test,
      mode,
      settings: {
        ...test.settings,
        showInstantFeedback: mode === 'quiz',
        timeLimitMinutes:
          mode === 'exam' && !test.settings.timeLimitMinutes
            ? 45
            : test.settings.timeLimitMinutes,
        ...(mode === 'exam'
          ? {
              requireFullscreen: test.settings.requireFullscreen ?? true,
              detectTabSwitches: test.settings.detectTabSwitches ?? true,
              maxTabSwitches: test.settings.maxTabSwitches ?? 3,
              blockCopyPaste: test.settings.blockCopyPaste ?? true,
              shuffleOptions: test.settings.shuffleOptions ?? true,
              autoSubmitOnLimit: test.settings.autoSubmitOnLimit ?? false,
            }
          : {}),
      },
    });
  };

  const addSection = () => {
    const nextSkill: SkillTag = ALL_SKILLS[test.sections.length % ALL_SKILLS.length];
    const newSec: TestSection = {
      id: generateId('sec'),
      title: `Section ${test.sections.length + 1}`,
      skill: nextSkill,
      passage: '',
      questions: [createBlankQuestion(nextSkill)],
    };
    setTest({ ...test, sections: [...test.sections, newSec] });
  };

  const updateSection = (secId: string, updater: (sec: TestSection) => TestSection) => {
    setTest({
      ...test,
      sections: test.sections.map((s) => (s.id === secId ? updater(s) : s)),
    });
  };

  const removeSection = (secId: string) => {
    if (test.sections.length <= 1) {
      toast('A test needs at least one section', 'error');
      return;
    }
    setTest({
      ...test,
      sections: test.sections.filter((s) => s.id !== secId),
    });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= test.sections.length) return;
    const copy = [...test.sections];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setTest({ ...test, sections: copy });
  };

  const addQuestionToSection = (secId: string) => {
    updateSection(secId, (sec) => ({
      ...sec,
      questions: [...sec.questions, createBlankQuestion(sec.skill)],
    }));
  };

  const handleAiInsert = (payload: AiQuizInsertPayload) => {
    const targetSectionId = aiModalSectionId;
    const chosenCount = payload.questions.length;
    const hasPassage = payload.includePassage && Boolean(payload.passageText?.trim());

    setTest((prev) => {
      if (!prev) return prev;
      if (hasPassage) {
        const newSection: TestSection = {
          id: generateId('sec'),
          title: payload.passageTitle?.trim() || 'Reading Passage',
          skill: 'reading',
          passage: payload.passageText?.trim() ?? '',
          ...(payload.sideBySideReading ? { sideBySideReading: true } : {}),
          questions: payload.questions,
        };
        return { ...prev, sections: [...prev.sections, newSection] };
      }

      const target = prev.sections.find((section) => section.id === targetSectionId);
      if (target) {
        return {
          ...prev,
          sections: prev.sections.map((section) =>
            section.id === target.id
              ? { ...section, questions: [...section.questions, ...payload.questions] }
              : section
          ),
        };
      }

      // Fallback if the original section was removed while the modal was open.
      if (prev.sections.length === 0) {
        return {
          ...prev,
          sections: [
            {
              id: generateId('sec'),
              title: 'Section 1',
              skill: 'reading',
              passage: '',
              questions: payload.questions,
            },
          ],
        };
      }
      return {
        ...prev,
        sections: prev.sections.map((section, index) =>
          index === 0
            ? { ...section, questions: [...section.questions, ...payload.questions] }
            : section
        ),
      };
    });

    setAiModalSectionId(null);
    if (hasPassage) {
      toast(
        `${chosenCount} question${chosenCount === 1 ? '' : 's'} added in a new reading passage section`
      );
    } else {
      toast(`${chosenCount} question${chosenCount === 1 ? '' : 's'} added to the test`);
    }
  };

  const duplicateQuestionInSection = (secId: string, qIndex: number) => {
    updateSection(secId, (sec) => {
      const original = sec.questions[qIndex];
      if (!original) return sec;
      const clone = cloneQuestion(original);
      const next = [...sec.questions];
      next.splice(qIndex + 1, 0, clone);
      return { ...sec, questions: next };
    });
    toast('Question duplicated');
  };

  const moveQuestionInSection = (secId: string, qIndex: number, direction: -1 | 1) => {
    updateSection(secId, (sec) => {
      const target = qIndex + direction;
      if (target < 0 || target >= sec.questions.length) return sec;
      const copy = [...sec.questions];
      [copy[qIndex], copy[target]] = [copy[target], copy[qIndex]];
      return { ...sec, questions: copy };
    });
  };

  const modeCards: {
    key: TestMode;
    title: string;
    desc: string;
    icon: typeof Sparkles;
    activeClass: string;
    iconClass: string;
  }[] = [
    {
      key: 'quiz',
      title: 'Quiz',
      desc: 'Playful, warm amber-coral cards with instant right/wrong feedback & confetti.',
      icon: Sparkles,
      activeClass: 'border-[#C86D2D] bg-[#F6E6D4]/75 ring-2 ring-[#C86D2D]/20',
      iconClass: 'bg-[#F6E6D4] text-[#C86D2D]',
    },
    {
      key: 'assessment',
      title: 'Assessment',
      desc: 'Calm slate-teal diagnostic layout with skill progress bar and clear headers.',
      icon: ClipboardCheck,
      activeClass: 'border-[#2D6A6E] bg-[#DCECEF]/75 ring-2 ring-[#2D6A6E]/20',
      iconClass: 'bg-[#DCECEF] text-[#2D6A6E]',
    },
    {
      key: 'exam',
      title: 'Exam',
      desc: 'Hardened distraction-free UI with fullscreen gate, tab-switch logs & timer.',
      icon: ShieldCheck,
      activeClass: 'border-[#6E2430] bg-[#261C21]/6 ring-2 ring-[#6E2430]/20',
      iconClass: 'bg-[#261C21] text-[#F5F1E8]',
    },
  ];

  const steps: { num: 1 | 2 | 3; label: string }[] = [
    { num: 1, label: 'Setup' },
    { num: 2, label: 'Sections & Questions' },
    { num: 3, label: 'Publish & Share' },
  ];

  return (
    <AppShell>
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#1E2028]/10">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard"
            className="glass-pill inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#575B66] hover:text-[#1E2028]"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E2028] truncate">
              {test.title.trim() || (isNew ? 'Create New Test' : 'Untitled Test')}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ModeBadge mode={test.mode} compact />
              <TestStatusBadge status={test.status} />
              <span className="text-xs text-[#575B66]">
                {totalQuestions} Qs · {totalPoints} pts
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isNew && safeReturnTo && (
            <a
              href={safeReturnTo}
              className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold text-[#6E2430] hover:border-[#6E2430]/35 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to SayarLog
            </a>
          )}
          {!isSayarLogFlow && hasSavedTest && test.id && test.shareCode && (
            <button
              type="button"
              onClick={() => void openStudentPicker()}
              className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold text-[#6E2430] hover:border-[#6E2430]/35 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Assign to student in SayarLog
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4.5 py-2 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/35 hover:text-[#6E2430] disabled:opacity-50 cursor-pointer shrink-0"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Draft
          </button>
        </div>
      </div>

      {/* 3-Step Indicator */}
      <div className="my-6 flex items-center gap-2 overflow-x-auto pb-1">
        {steps.map((s, idx) => {
          const active = step === s.num;
          const completed = step > s.num;
          return (
            <div key={s.num} className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStep(s.num)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer ${
                  active
                    ? 'border-transparent bg-brand-gradient text-white shadow-sm'
                    : completed
                    ? 'border-[#2D6A6E]/30 bg-[#DCECEF]/85 text-[#235457]'
                    : 'glass-pill text-[#575B66] hover:text-[#1E2028]'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    active
                      ? 'bg-white/22 text-white'
                      : completed
                      ? 'bg-[#2D6A6E] text-white'
                      : 'bg-[#1E2028]/8 text-[#575B66]'
                  }`}
                >
                  {completed ? <Check className="h-3 w-3" strokeWidth={3} /> : s.num}
                </span>
                {s.label}
              </button>
              {idx < steps.length - 1 && (
                <div className="h-px w-6 bg-[#DACCB6] hidden sm:block" />
              )}
            </div>
          );
        })}
      </div>

      {/* Step 1: Setup */}
      {step === 1 && (
        <div className="max-w-4xl space-y-6 animate-fade-in-up">
          <div className="glass-card rounded-3xl p-6 space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#575B66] mb-1.5">
                Test Title *
              </label>
              <input
                type="text"
                value={test.title}
                onChange={(e) => setTest({ ...test, title: e.target.value })}
                placeholder="e.g. Unit 4 Reading & Vocabulary Check"
                className="input-glass w-full rounded-2xl px-4 py-2.5 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#575B66] mb-1.5">
                Description / Instructions
              </label>
              <textarea
                rows={3}
                value={test.description}
                onChange={(e) => setTest({ ...test, description: e.target.value })}
                placeholder="Brief instructions students will see before starting..."
                className="input-glass w-full rounded-2xl px-4 py-2.5 text-sm"
              />
            </div>

            {/* Optional Burmese Setup Translation */}
            <div className="pt-2 border-t border-[#1E2028]/8">
              <button
                type="button"
                onClick={() => setShowSetupMy((prev) => !prev)}
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#575B66] hover:border-[#6E2430]/35 hover:text-[#6E2430] cursor-pointer"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>Add Burmese translation (Optional)</span>
                {(test.titleMy?.trim() || test.descriptionMy?.trim()) && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#A8323E]" />
                )}
                {showSetupMy ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showSetupMy && (
                <div className="mt-3 space-y-4 rounded-2xl border border-[#DACCB6]/70 bg-[#F5F1E8]/70 p-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                      Test Title (Burmese / <span lang="my">မြန်မာ</span>)
                    </label>
                    <input
                      type="text"
                      lang="my"
                      value={test.titleMy ?? ''}
                      onChange={(e) => setTest({ ...test, titleMy: e.target.value })}
                      placeholder="စာမေးပွဲ ခေါင်းစဉ်ကို မြန်မာလို ရေးပါ..."
                      className="font-my input-glass w-full rounded-xl px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                      Description / Instructions (Burmese /{' '}
                      <span lang="my">မြန်မာ</span>)
                    </label>
                    <textarea
                      rows={3}
                      lang="my"
                      value={test.descriptionMy ?? ''}
                      onChange={(e) =>
                        setTest({ ...test, descriptionMy: e.target.value })
                      }
                      placeholder="ကျောင်းသားများအတွက် လမ်းညွှန်ချက်ကို မြန်မာလို ရေးပါ..."
                      className="font-my input-glass w-full rounded-xl px-4 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mode Selector Cards */}
          <div className="glass-card rounded-3xl p-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#575B66] mb-3">
              Student Visual Preset & Mode
            </h2>
            <div className="grid gap-3.5 md:grid-cols-3">
              {modeCards.map((card) => {
                const Icon = card.icon;
                const selected = test.mode === card.key;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => selectMode(card.key)}
                    className={`rounded-2xl border p-4 text-left cursor-pointer ${
                      selected
                        ? card.activeClass
                        : 'border-[#1E2028]/10 bg-[#FFFCF6]/65 hover:border-[#1E2028]/20 hover:bg-[#FFFCF6]/95'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.iconClass}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      {selected && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-gradient text-white shadow-xs">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-base font-bold text-[#1E2028]">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#575B66] leading-relaxed">
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Settings */}
          <div className="glass-card rounded-3xl p-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#575B66] mb-4">
              Test Settings
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                  Time Limit (minutes, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={test.settings.timeLimitMinutes ?? ''}
                  onChange={(e) =>
                    setTest({
                      ...test,
                      settings: {
                        ...test.settings,
                        timeLimitMinutes: e.target.value
                          ? Math.max(1, Number(e.target.value))
                          : undefined,
                      },
                    })
                  }
                  placeholder="Leave blank for untimed"
                  className="input-glass w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                  Pass Score Threshold (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={test.settings.passScorePercent ?? ''}
                  onChange={(e) =>
                    setTest({
                      ...test,
                      settings: {
                        ...test.settings,
                        passScorePercent: e.target.value
                          ? Math.min(100, Math.max(0, Number(e.target.value)))
                          : undefined,
                      },
                    })
                  }
                  placeholder="e.g. 70"
                  className="input-glass w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 border-t border-[#1E2028]/8 pt-5">
              <label className="flex items-start gap-3 rounded-2xl border border-[#1E2028]/10 bg-[#FFFCF6]/60 p-3.5 cursor-pointer hover:bg-white/90">
                <input
                  type="checkbox"
                  checked={test.settings.shuffleQuestions}
                  onChange={(e) =>
                    setTest({
                      ...test,
                      settings: {
                        ...test.settings,
                        shuffleQuestions: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#1E2028]">
                    Shuffle questions
                  </span>
                  <span className="block text-xs text-[#575B66]">
                    Randomize question order within each section.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-2xl border border-[#1E2028]/10 bg-[#FFFCF6]/60 p-3.5 cursor-pointer hover:bg-white/90">
                <input
                  type="checkbox"
                  checked={test.settings.showInstantFeedback}
                  onChange={(e) =>
                    setTest({
                      ...test,
                      settings: {
                        ...test.settings,
                        showInstantFeedback: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#1E2028]">
                    Show instant feedback
                  </span>
                  <span className="block text-xs text-[#575B66]">
                    Best for Quiz mode — reveals right/wrong cues immediately.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-2xl border border-[#1E2028]/10 bg-[#FFFCF6]/60 p-3.5 cursor-pointer hover:bg-white/90 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={Boolean(test.settings.sideBySideReading)}
                  onChange={(e) =>
                    setTest({
                      ...test,
                      settings: {
                        ...test.settings,
                        sideBySideReading: e.target.checked,
                      },
                    })
                  }
                  className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-[#1E2028]">
                    <Columns2 className="h-4 w-4" />
                    Side-by-side reading layout (default)
                  </span>
                  <span className="block text-xs text-[#575B66]">
                    Place reading passages beside their questions on large screens. You can override this per section. Off = stacked.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Phase 3: Exam Mode Integrity & Anti-Cheating Settings */}
          {test.mode === 'exam' && (
            <div className="glass-card-exam rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#261C21] text-[#F5F1E8]">
                    <Lock className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#1E2028]">
                      Exam Integrity & Anti-Cheating
                    </h2>
                    <p className="text-xs text-[#575B66]">
                      Active only in Exam mode. Events are logged on each student submission.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#6E2430]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#6E2430]">
                  Phase 3 Hardening
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-2xl border border-[#261C21]/12 bg-white/75 p-3.5 cursor-pointer hover:bg-white">
                  <input
                    type="checkbox"
                    checked={Boolean(test.settings.requireFullscreen)}
                    onChange={(e) =>
                      setTest({
                        ...test,
                        settings: {
                          ...test.settings,
                          requireFullscreen: e.target.checked,
                        },
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-[#1E2028]">
                      Require fullscreen
                    </span>
                    <span className="block text-xs text-[#575B66]">
                      Prompts students to enter fullscreen and logs exits.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-2xl border border-[#261C21]/12 bg-white/75 p-3.5 cursor-pointer hover:bg-white">
                  <input
                    type="checkbox"
                    checked={Boolean(test.settings.detectTabSwitches)}
                    onChange={(e) =>
                      setTest({
                        ...test,
                        settings: {
                          ...test.settings,
                          detectTabSwitches: e.target.checked,
                        },
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-[#1E2028]">
                      Detect tab switches
                    </span>
                    <span className="block text-xs text-[#575B66]">
                      Tracks tab switches and window blurs with warning modal.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-2xl border border-[#261C21]/12 bg-white/75 p-3.5 cursor-pointer hover:bg-white">
                  <input
                    type="checkbox"
                    checked={Boolean(test.settings.blockCopyPaste)}
                    onChange={(e) =>
                      setTest({
                        ...test,
                        settings: {
                          ...test.settings,
                          blockCopyPaste: e.target.checked,
                        },
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-[#1E2028]">
                      Block copy / paste & context menu
                    </span>
                    <span className="block text-xs text-[#575B66]">
                      Disables copying prompts and right-click; keeps essay typing open.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-2xl border border-[#261C21]/12 bg-white/75 p-3.5 cursor-pointer hover:bg-white">
                  <input
                    type="checkbox"
                    checked={Boolean(test.settings.shuffleOptions)}
                    onChange={(e) =>
                      setTest({
                        ...test,
                        settings: {
                          ...test.settings,
                          shuffleOptions: e.target.checked,
                        },
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded accent-[#6E2430]"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-[#1E2028]">
                      Shuffle answer options
                    </span>
                    <span className="block text-xs text-[#575B66]">
                      Deterministic per-attempt option order for MCQ & dropdowns.
                    </span>
                  </div>
                </label>
              </div>

              {test.settings.detectTabSwitches && (
                <div className="grid gap-4 sm:grid-cols-2 border-t border-[#261C21]/10 pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E2028] mb-1.5">
                      Max allowed tab switches
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={test.settings.maxTabSwitches ?? 3}
                      onChange={(e) =>
                        setTest({
                          ...test,
                          settings: {
                            ...test.settings,
                            maxTabSwitches: Math.max(
                              1,
                              Math.min(10, Number(e.target.value) || 3)
                            ),
                          },
                        })
                      }
                      className="input-glass w-32 rounded-xl px-3.5 py-2 text-sm font-semibold"
                    />
                  </div>

                  <label className="flex items-center gap-3 rounded-2xl border border-[#A8323E]/25 bg-[#A8323E]/6 px-4 py-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(test.settings.autoSubmitOnLimit)}
                      onChange={(e) =>
                        setTest({
                          ...test,
                          settings: {
                            ...test.settings,
                            autoSubmitOnLimit: e.target.checked,
                          },
                        })
                      }
                      className="h-4 w-4 rounded accent-[#A8323E]"
                    />
                    <span className="text-xs font-semibold text-[#6E2430]">
                      Auto-submit exam if max switches exceeded
                    </span>
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="btn-brand inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer"
            >
              Next: Sections & Questions
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Sections & Questions */}
      {step === 2 && (
        <div className="space-y-6 animate-fade-in-up">
          {test.sections.map((section, sIdx) => (
            <section
              key={section.id}
              className="glass-card rounded-3xl overflow-hidden"
            >
              {/* Section Header */}
              <div className="border-b border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-5 py-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
                    <span className="inline-flex items-center rounded-full bg-brand-gradient px-3 py-1 text-xs font-bold text-white shadow-xs">
                      Section {sIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={section.title}
                      onChange={(e) =>
                        updateSection(section.id, (sec) => ({
                          ...sec,
                          title: e.target.value,
                        }))
                      }
                      placeholder="Section title..."
                      aria-label="Section title"
                      className="field-control flex-1 min-h-10 min-w-[180px] rounded-xl px-3 py-1.5 text-sm font-semibold"
                    />
                    <select
                      value={section.skill}
                      onChange={(e) =>
                        updateSection(section.id, (sec) => ({
                          ...sec,
                          skill: e.target.value as SkillTag,
                        }))
                      }
                      aria-label="Section skill"
                      className="field-control field-select min-h-10 rounded-xl px-3 py-1.5 text-xs font-semibold"
                    >
                      {ALL_SKILLS.map((sk) => (
                        <option key={sk} value={sk}>
                          Skill: {SKILL_LABELS[sk]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={sIdx === 0}
                      onClick={() => moveSection(sIdx, -1)}
                      className="sc-icon-btn rounded-lg p-2 disabled:opacity-30"
                      title="Move section up"
                      aria-label="Move section up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === test.sections.length - 1}
                      onClick={() => moveSection(sIdx, 1)}
                      className="sc-icon-btn rounded-lg p-2 disabled:opacity-30"
                      title="Move section down"
                      aria-label="Move section down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSection(section.id)}
                      className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
                      title="Remove section"
                      aria-label="Remove section"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Optional Reading Passage (collapsed by default) */}
                <div>
                  {openSectionPanels[`${section.id}:passage`] ?? Boolean(section.passage?.trim()) ? (
                    <div className="sc-panel-soft space-y-2 rounded-xl p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider sc-muted">
                          <BookOpen className="h-3.5 w-3.5" />
                          Reading Passage / Context
                        </span>
                        <div className="flex items-center gap-1.5">
                          {(section.passage?.trim() || section.passageMy?.trim()) && (
                            <button
                              type="button"
                              onClick={() => {
                                updateSection(section.id, (sec) => ({
                                  ...sec,
                                  passage: '',
                                  passageMy: '',
                                }));
                                setOpenSectionPanels((prev) => ({
                                  ...prev,
                                  [`${section.id}:passage`]: false,
                                }));
                              }}
                              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setOpenSectionPanels((prev) => ({
                                ...prev,
                                [`${section.id}:passage`]: false,
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] px-2.5 py-1 text-[11px] font-semibold sc-muted hover:sc-ink cursor-pointer"
                          >
                            <ChevronUp className="h-3 w-3" />
                            Collapse
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={section.passage ? 4 : 3}
                        value={section.passage ?? ''}
                        onChange={(e) =>
                          updateSection(section.id, (sec) => ({
                            ...sec,
                            passage: e.target.value,
                          }))
                        }
                        placeholder="Paste a reading passage, email, or context text for questions in this section..."
                        className="field-control w-full rounded-xl px-3.5 py-2 text-xs sm:text-sm"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSectionPanels((prev) => ({
                          ...prev,
                          [`${section.id}:passage`]: true,
                        }))
                      }
                      className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {section.passage?.trim() || section.passageMy?.trim()
                        ? 'Edit Reading Passage'
                        : '+ Add Reading Passage'}
                      {(section.passage?.trim() || section.passageMy?.trim()) && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc-accent)]" />
                      )}
                    </button>
                  )}
                </div>

                {/* Optional Section Listening Audio (collapsed by default) */}
                <div>
                  {openSectionPanels[`${section.id}:audio`] ?? Boolean(section.audioUrl) ? (
                    <div className="sc-panel-soft space-y-2.5 rounded-xl p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider sc-muted">
                          <Sparkles className="h-3.5 w-3.5" />
                          Section Listening Audio
                        </span>
                        <div className="flex items-center gap-1.5">
                          {section.audioUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                updateSection(section.id, (sec) => ({
                                  ...sec,
                                  audioUrl: undefined,
                                  maxAudioPlays: undefined,
                                }));
                                setOpenSectionPanels((prev) => ({
                                  ...prev,
                                  [`${section.id}:audio`]: false,
                                }));
                              }}
                              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setOpenSectionPanels((prev) => ({
                                ...prev,
                                [`${section.id}:audio`]: false,
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] px-2.5 py-1 text-[11px] font-semibold sc-muted hover:sc-ink cursor-pointer"
                          >
                            <ChevronUp className="h-3 w-3" />
                            Collapse
                          </button>
                        </div>
                      </div>
                      <AudioFieldEditor
                        audioUrl={section.audioUrl}
                        maxAudioPlays={section.maxAudioPlays}
                        label="Audio file or URL"
                        onChange={({ audioUrl, maxAudioPlays }) =>
                          updateSection(section.id, (sec) => ({
                            ...sec,
                            audioUrl,
                            maxAudioPlays,
                          }))
                        }
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenSectionPanels((prev) => ({
                          ...prev,
                          [`${section.id}:audio`]: true,
                        }))
                      }
                      className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {section.audioUrl ? 'Edit Audio' : '+ Add Audio'}
                      {section.audioUrl && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc-accent)]" />
                      )}
                    </button>
                  )}
                </div>

                {/* Side-by-side reading toggle (reading sections / sections with passage) */}
                {(section.skill === 'reading' || section.passage?.trim()) && (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        const effective =
                          section.sideBySideReading ??
                          Boolean(test.settings.sideBySideReading);
                        updateSection(section.id, (sec) => ({
                          ...sec,
                          sideBySideReading: !effective,
                        }));
                      }}
                      aria-pressed={Boolean(
                        section.sideBySideReading ??
                          test.settings.sideBySideReading
                      )}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                        (section.sideBySideReading ??
                          test.settings.sideBySideReading)
                          ? 'border-[var(--sc-complement)] bg-[var(--sc-complement-soft)] text-[var(--sc-complement-ink)]'
                          : 'border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-muted)] hover:sc-ink'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                      Side-by-side reading: {(section.sideBySideReading ?? test.settings.sideBySideReading) ? 'On' : 'Off'}
                    </button>
                  </div>
                )}

                {/* Collapsible Section Burmese Translation */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSectionMy((prev) => ({
                        ...prev,
                        [section.id]: !prev[section.id],
                      }))
                    }
                    className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                  >
                    <Languages className="h-3.5 w-3.5" />
                    <span>Add Burmese translation (Optional)</span>
                    {(section.titleMy?.trim() || section.passageMy?.trim()) && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A8323E]" />
                    )}
                    {openSectionMy[section.id] ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>

                  {openSectionMy[section.id] && (
                    <div className="sc-panel-soft mt-2 space-y-2.5 rounded-xl p-3.5">
                      <div>
                        <label className="block text-[11px] font-semibold sc-muted mb-1">
                          Section Title (Burmese / <span lang="my">မြန်မာ</span>)
                        </label>
                        <input
                          type="text"
                          lang="my"
                          value={section.titleMy ?? ''}
                          onChange={(e) =>
                            updateSection(section.id, (sec) => ({
                              ...sec,
                              titleMy: e.target.value,
                            }))
                          }
                          placeholder="အပိုင်းခေါင်းစဉ်ကို မြန်မာလို ရေးပါ..."
                          className="font-my field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold sc-muted mb-1">
                          Reading Passage (Burmese /{' '}
                          <span lang="my">မြန်မာ</span>)
                        </label>
                        <textarea
                          rows={section.passageMy ? 4 : 2}
                          lang="my"
                          value={section.passageMy ?? ''}
                          onChange={(e) =>
                            updateSection(section.id, (sec) => ({
                              ...sec,
                              passageMy: e.target.value,
                            }))
                          }
                          placeholder="ဖတ်ရှုရန် စာပိုဒ် ဘာသာပြန်ကို ဤနေရာတွင် ထည့်ပါ..."
                          className="font-my field-control w-full rounded-xl px-3 py-2 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Questions List */}
              <div className="p-5 space-y-4">
                {section.questions.map((question, qIdx) => (
                  <QuestionEditor
                    key={question.id}
                    question={question}
                    index={qIdx}
                    totalInSection={section.questions.length}
                    onChange={(updated) =>
                      updateSection(section.id, (sec) => ({
                        ...sec,
                        questions: sec.questions.map((q) =>
                          q.id === updated.id ? updated : q
                        ),
                      }))
                    }
                    onDelete={() =>
                      updateSection(section.id, (sec) => ({
                        ...sec,
                        questions: sec.questions.filter((q) => q.id !== question.id),
                      }))
                    }
                    onDuplicate={() =>
                      duplicateQuestionInSection(section.id, qIdx)
                    }
                    onMove={(dir) => moveQuestionInSection(section.id, qIdx, dir)}
                  />
                ))}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => addQuestionToSection(section.id)}
                    className="sc-chip-add w-full inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-dashed py-3 text-sm font-semibold cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add Question to {section.title || `Section ${sIdx + 1}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiModalSectionId(section.id)}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--sc-border-strong)] bg-[var(--sc-surface)] px-4 py-3 text-sm font-semibold sc-ink shadow-xs transition hover:border-[var(--sc-primary)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4 text-[var(--sc-primary)]" />
                    Generate with AI
                  </button>
                </div>
              </div>
            </section>
          ))}

          <button
            type="button"
            onClick={addSection}
            className="w-full inline-flex items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#6E2430]/30 bg-[#FFFCF6]/55 py-4 text-sm font-bold text-[#6E2430] hover:border-[#6E2430]/60 hover:bg-[#FFFCF6]/90 cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5" />
            Add Another Section
          </button>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-[#1E2028] hover:border-[#6E2430]/30 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back: Setup
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="btn-brand inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer"
            >
              Next: Publish & Share
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Publish & Share */}
      {step === 3 && (
        <div className="max-w-3xl space-y-6 animate-fade-in-up">
          {/* Summary Card */}
          <div className="glass-card rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <ModeBadge mode={test.mode} />
                  <TestStatusBadge status={test.status} />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  {test.title.trim() || 'Untitled Test'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {test.description || 'No description added.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Sections</p>
                <p className="text-lg font-bold text-slate-900">
                  {test.sections.length}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Questions</p>
                <p className="text-lg font-bold text-slate-900">{totalQuestions}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Total Points</p>
                <p className="text-lg font-bold text-slate-900">{totalPoints}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] font-medium text-slate-500">Timer</p>
                <p className="text-lg font-bold text-slate-900">
                  {test.settings.timeLimitMinutes
                    ? `${test.settings.timeLimitMinutes}m`
                    : 'Untimed'}
                </p>
              </div>
            </div>

            {/* Section skill summary */}
            <div className="flex flex-wrap gap-2">
              {test.sections.map((s) => (
                <div
                  key={s.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                >
                  <SkillBadge skill={s.skill} />
                  <span className="font-medium text-slate-700">{s.title}</span>
                  <span className="text-slate-400">({s.questions.length} Qs)</span>
                </div>
              ))}
            </div>

            {hasManualQuestions && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                This test includes <strong>Essay</strong> or <strong>Speaking</strong>{' '}
                questions, so student submissions will be flagged as{' '}
                <strong>Needs Review</strong> for manual grading.
              </p>
            )}
          </div>

          {/* Status Toggle */}
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Publication Status</h3>
            <div className="grid grid-cols-3 gap-2.5">
              {(['draft', 'published', 'closed'] as TestStatus[]).map((st) => {
                const active = test.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTest({ ...test, status: st })}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize cursor-pointer ${
                      active
                        ? st === 'published'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-200'
                          : st === 'closed'
                          ? 'border-rose-400 bg-rose-50 text-rose-800 ring-2 ring-rose-200'
                          : 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            {/* Shareable Link */}
            <div className="pt-3 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Student Share Link (Code:{' '}
                <span className="font-mono text-slate-900">{test.shareCode}</span>)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs sm:text-sm text-slate-700"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back: Questions
            </button>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {!isSayarLogFlow && hasSavedTest && test.id && test.shareCode && (
                <button
                  type="button"
                  onClick={() => void openStudentPicker()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#6E2430]/25 bg-[#6E2430]/8 px-4 py-2.5 text-sm font-semibold text-[#6E2430] hover:bg-[#6E2430]/14 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  Assign to student in SayarLog
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await handleSave();
                  window.open(`/t/${test.shareCode}?preview=1`, '_blank');
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Eye className="h-4 w-4" />
                Preview as Student
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('published')}
                className="btn-brand inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                )}
                {test.status === 'published' ? 'Save & Keep Published' : 'Publish Test'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showStudentPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2028]/45 px-4 backdrop-blur-xs"
          onClick={() => {
            if (!assigningStudentId) setShowStudentPicker(false);
          }}
        >
          <div
            className="glass-card w-full max-w-lg rounded-3xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[#1E2028]">
                  Assign to student in SayarLog
                </h2>
                <p className="mt-1 text-xs text-[#575B66]">
                  Choose a student to receive this exam assignment.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(assigningStudentId)}
                onClick={() => setShowStudentPicker(false)}
                className="rounded-full p-1.5 text-[#575B66] hover:bg-[#1E2028]/8 disabled:opacity-40 cursor-pointer"
                aria-label="Close student picker"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {pickerError && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-[#A8323E]/25 bg-[#A8323E]/8 px-4 py-3 text-xs font-medium text-[#6E2430] break-words"
              >
                {pickerError}
              </div>
            )}

            <div className="mt-5 max-h-80 overflow-y-auto space-y-2">
              {loadingStudents ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#575B66]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#6E2430]" />
                  Loading students...
                </div>
              ) : sayarLogStudents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#1E2028]/15 p-6 text-center text-sm text-[#575B66]">
                  No SayarLog students found for this teacher.
                </div>
              ) : (
                sayarLogStudents.map((student) => (
                  <button
                    key={student.id}
                    type="button"
                    disabled={Boolean(assigningStudentId)}
                    onClick={() => void handleAssignStudent(student)}
                    className="w-full rounded-2xl border border-[#1E2028]/10 bg-white/70 px-4 py-3 text-left hover:border-[#6E2430]/35 hover:bg-[#6E2430]/5 disabled:opacity-60 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1E2028]">
                          {student.name}
                        </p>
                        {student.nameMy && (
                          <p className="truncate text-xs text-[#575B66]">
                            {student.nameMy}
                          </p>
                        )}
                        <p className="mt-0.5 font-mono text-[11px] text-[#6E2430]">
                          {student.studentCode?.trim() || student.id}
                        </p>
                      </div>
                      {assigningStudentId === student.id ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#6E2430]" />
                      ) : (
                        <UserPlus className="h-4 w-4 shrink-0 text-[#6E2430]" />
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {aiModalSectionId && (() => {
        const aiSection = test.sections.find((section) => section.id === aiModalSectionId);
        return (
          <GenerateWithAiModal
            onClose={() => setAiModalSectionId(null)}
            onInsert={handleAiInsert}
            sectionTitle={aiSection?.title || 'Test Builder'}
            defaultSkill={aiSection?.skill}
          />
        );
      })()}
    </AppShell>
  );
}
