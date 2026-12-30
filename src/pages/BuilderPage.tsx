import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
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
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ModeBadge, SkillBadge, TestStatusBadge } from '../components/Badges';
import { QuestionEditor } from '../components/QuestionEditor';
import { AudioFieldEditor } from '../components/AudioFieldEditor';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getTestById, saveTest } from '../services/storage';
import {
  ALL_SKILLS,
  SKILL_LABELS,
  type Question,
  type SkillTag,
  type Test,
  type TestMode,
  type TestSection,
  type TestStatus,
} from '../types/sayarcheck';
import {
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

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showSetupMy, setShowSetupMy] = useState(false);
  const [openSectionMy, setOpenSectionMy] = useState<Record<string, boolean>>({});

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
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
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
      toast(
        statusOverride === 'published'
          ? 'Test published and ready to share!'
          : 'Changes saved'
      );
      if (isNew) {
        navigate(`/builder/${saved.id}`, { replace: true });
      }
    } finally {
      setSaving(false);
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
      desc: 'Playful, bright, encouraging with instant right/wrong feedback & confetti.',
      icon: Sparkles,
      activeClass: 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-200',
      iconClass: 'bg-amber-100 text-amber-700',
    },
    {
      key: 'assessment',
      title: 'Assessment',
      desc: 'Calm, diagnostic layout with skill progress bar and clear section headers.',
      icon: ClipboardCheck,
      activeClass: 'border-teal-400 bg-teal-50/70 ring-2 ring-teal-200',
      iconClass: 'bg-teal-100 text-teal-700',
    },
    {
      key: 'exam',
      title: 'Exam',
      desc: 'Focused, distraction-free UI with sticky timer, auto-submit & question grid.',
      icon: ShieldCheck,
      activeClass: 'border-slate-900 bg-slate-100 ring-2 ring-slate-300',
      iconClass: 'bg-slate-900 text-white',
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
              {test.title.trim() || (isNew ? 'Create New Test' : 'Untitled Test')}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ModeBadge mode={test.mode} compact />
              <TestStatusBadge status={test.status} />
              <span className="text-xs text-slate-400">
                {totalQuestions} Qs · {totalPoints} pts
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer shrink-0"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Draft
        </button>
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
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : completed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {completed ? <Check className="h-3 w-3" strokeWidth={3} /> : s.num}
                </span>
                {s.label}
              </button>
              {idx < steps.length - 1 && (
                <div className="h-px w-6 bg-slate-300 hidden sm:block" />
              )}
            </div>
          );
        })}
      </div>

      {/* Step 1: Setup */}
      {step === 1 && (
        <div className="max-w-4xl space-y-6 animate-fade-in-up">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-2xs">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Test Title *
              </label>
              <input
                type="text"
                value={test.title}
                onChange={(e) => setTest({ ...test, title: e.target.value })}
                placeholder="e.g. Unit 4 Reading & Vocabulary Check"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Description / Instructions
              </label>
              <textarea
                rows={3}
                value={test.description}
                onChange={(e) => setTest({ ...test, description: e.target.value })}
                placeholder="Brief instructions students will see before starting..."
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>

            {/* Optional Burmese Setup Translation */}
            <div className="pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSetupMy((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#6E2430]/30 hover:bg-[#F3EFE6]/50 hover:text-[#6E2430] cursor-pointer"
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
                <div className="mt-3 space-y-4 rounded-xl border border-[#F3EFE6] bg-[#F3EFE6]/35 p-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Test Title (Burmese / <span lang="my">မြန်မာ</span>)
                    </label>
                    <input
                      type="text"
                      lang="my"
                      value={test.titleMy ?? ''}
                      onChange={(e) => setTest({ ...test, titleMy: e.target.value })}
                      placeholder="စာမေးပွဲ ခေါင်းစဉ်ကို မြန်မာလို ရေးပါ..."
                      className="font-my w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6E2430] focus:outline-none focus:ring-4 focus:ring-[#6E2430]/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                      className="font-my w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6E2430] focus:outline-none focus:ring-4 focus:ring-[#6E2430]/10"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mode Selector Cards */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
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
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.iconClass}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      {selected && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Settings */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-4">
              Test Settings
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 border-t border-slate-100 pt-5">
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50">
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
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Shuffle questions
                  </span>
                  <span className="block text-xs text-slate-500">
                    Randomize question order within each section.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50">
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
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    Show instant feedback
                  </span>
                  <span className="block text-xs text-slate-500">
                    Best for Quiz mode — reveals right/wrong cues immediately.
                  </span>
                </div>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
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
              className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden"
            >
              {/* Section Header */}
              <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
                    <span className="inline-flex items-center rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">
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
                      className="flex-1 min-w-[180px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <select
                      value={section.skill}
                      onChange={(e) =>
                        updateSection(section.id, (sec) => ({
                          ...sec,
                          skill: e.target.value as SkillTag,
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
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
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move section up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === test.sections.length - 1}
                      onClick={() => moveSection(sIdx, 1)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                      title="Move section down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSection(section.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Remove section"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Optional Reading Passage */}
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    <BookOpen className="h-3.5 w-3.5" />
                    Optional Reading Passage / Context
                  </label>
                  <textarea
                    rows={section.passage ? 4 : 2}
                    value={section.passage ?? ''}
                    onChange={(e) =>
                      updateSection(section.id, (sec) => ({
                        ...sec,
                        passage: e.target.value,
                      }))
                    }
                    placeholder="Paste a reading passage, email, or context text for questions in this section..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Optional Section Listening Audio */}
                <AudioFieldEditor
                  audioUrl={section.audioUrl}
                  maxAudioPlays={section.maxAudioPlays}
                  label="Optional Section Audio (Listening)"
                  onChange={({ audioUrl, maxAudioPlays }) =>
                    updateSection(section.id, (sec) => ({
                      ...sec,
                      audioUrl,
                      maxAudioPlays,
                    }))
                  }
                />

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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#6E2430]/30 hover:bg-[#F3EFE6]/50 hover:text-[#6E2430] cursor-pointer"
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
                    <div className="mt-2 space-y-2.5 rounded-xl border border-[#F3EFE6] bg-[#F3EFE6]/45 p-3.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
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
                          className="font-my w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6E2430] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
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
                          className="font-my w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#6E2430] focus:outline-none"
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
                    onMove={(dir) => moveQuestionInSection(section.id, qIdx, dir)}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => addQuestionToSection(section.id)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-3 text-sm font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/50 hover:text-indigo-700 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Question to {section.title || `Section ${sIdx + 1}`}
                </button>
              </div>
            </section>
          ))}

          <button
            type="button"
            onClick={addSection}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/30 py-4 text-sm font-bold text-indigo-700 hover:border-indigo-400 hover:bg-indigo-50/70 cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5" />
            Add Another Section
          </button>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back: Setup
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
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
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer shadow-sm"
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
    </AppShell>
  );
}
