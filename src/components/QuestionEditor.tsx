import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Languages,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_SKILLS,
  QUESTION_TYPE_LABELS,
  SKILL_LABELS,
  type Question,
  type QuestionOption,
  type QuestionType,
  type SkillTag,
} from '../types/sayarcheck';
import { countTemplateBlanks, generateId } from '../utils/grading';
import { AudioFieldEditor } from './AudioFieldEditor';

interface QuestionEditorProps {
  question: Question;
  index: number;
  totalInSection: number;
  onChange: (updated: Question) => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
}

const QUESTION_TYPES: QuestionType[] = [
  'mcq_single',
  'mcq_multi',
  'short_answer',
  'dropdown',
  'long_answer',
  'true_false_ng',
  'matching',
  'reordering',
  'word_bank',
  'audio_response',
];

export function QuestionEditor({
  question,
  index,
  totalInSection,
  onChange,
  onDelete,
  onMove,
}: QuestionEditorProps) {
  const hasAnyMy = Boolean(
    question.promptMy?.trim() ||
      question.placeholderMy?.trim() ||
      question.options?.some((o) => o.textMy?.trim())
  );
  const [showBurmese, setShowBurmese] = useState(hasAnyMy);

  const isChoiceType =
    question.type === 'mcq_single' ||
    question.type === 'mcq_multi' ||
    question.type === 'dropdown';

  const handleTypeChange = (nextType: QuestionType) => {
    const base: Question = {
      ...question,
      type: nextType,
    };

    if (
      nextType === 'mcq_single' ||
      nextType === 'mcq_multi' ||
      nextType === 'dropdown'
    ) {
      const options =
        question.options && question.options.length >= 2
          ? question.options
          : [
              { id: generateId('opt'), text: 'Option 1' },
              { id: generateId('opt'), text: 'Option 2' },
              { id: generateId('opt'), text: 'Option 3' },
            ];
      base.options = options;
      base.correctAnswers =
        nextType === 'mcq_multi'
          ? (question.correctAnswers ?? [options[0].id]).filter((id) =>
              options.some((o) => o.id === id)
            )
          : [
              question.correctAnswers?.find((id) =>
                options.some((o) => o.id === id)
              ) ?? options[0].id,
            ];
      delete base.acceptedVariants;
      delete base.minWords;
      delete base.maxWords;
    } else if (nextType === 'short_answer') {
      base.correctAnswers = question.correctAnswers?.filter(Boolean).length
        ? [question.correctAnswers[0]]
        : [''];
      base.acceptedVariants = question.acceptedVariants ?? [];
      base.placeholder = question.placeholder || 'Type your answer...';
      delete base.options;
      delete base.minWords;
      delete base.maxWords;
    } else if (nextType === 'long_answer') {
      base.placeholder =
        question.placeholder || 'Write your detailed response here...';
      base.minWords = question.minWords ?? 50;
      base.maxWords = question.maxWords ?? 200;
      delete base.options;
      delete base.correctAnswers;
      delete base.acceptedVariants;
    } else if (nextType === 'true_false_ng') {
      base.correctAnswers = ['true'];
      delete base.options;
      delete base.acceptedVariants;
      delete base.minWords;
      delete base.maxWords;
    } else if (nextType === 'matching') {
      base.pairs = question.pairs?.length
        ? question.pairs
        : [
            { id: generateId('pair'), left: '', right: '' },
            { id: generateId('pair'), left: '', right: '' },
            { id: generateId('pair'), left: '', right: '' },
          ];
      delete base.options;
      delete base.correctAnswers;
    } else if (nextType === 'reordering') {
      base.sequenceItems = question.sequenceItems?.length
        ? question.sequenceItems
        : [
            { id: generateId('seq'), text: '' },
            { id: generateId('seq'), text: '' },
            { id: generateId('seq'), text: '' },
          ];
      delete base.options;
      delete base.correctAnswers;
    } else if (nextType === 'word_bank') {
      base.sentenceTemplate =
        question.sentenceTemplate || 'She ___ to school every ___.';
      base.wordBank = question.wordBank?.length
        ? question.wordBank
        : ['goes', 'morning', 'went'];
      base.correctAnswers = question.correctAnswers?.length
        ? question.correctAnswers
        : ['goes', 'morning'];
      delete base.options;
    } else if (nextType === 'audio_response') {
      base.prepSeconds = question.prepSeconds ?? 10;
      base.maxRecordSeconds = question.maxRecordSeconds ?? 60;
      base.allowReRecord = question.allowReRecord ?? true;
      delete base.options;
      delete base.correctAnswers;
    }

    onChange(base);
  };

  const updateOptionText = (optionId: string, text: string) => {
    const options = (question.options ?? []).map((opt) =>
      opt.id === optionId ? { ...opt, text } : opt
    );
    onChange({ ...question, options });
  };

  const updateOptionTextMy = (optionId: string, textMy: string) => {
    const options = (question.options ?? []).map((opt) =>
      opt.id === optionId ? { ...opt, textMy } : opt
    );
    onChange({ ...question, options });
  };

  const addOption = () => {
    const next: QuestionOption = {
      id: generateId('opt'),
      text: `Option ${(question.options?.length ?? 0) + 1}`,
    };
    onChange({ ...question, options: [...(question.options ?? []), next] });
  };

  const removeOption = (optionId: string) => {
    const options = (question.options ?? []).filter((o) => o.id !== optionId);
    const correctAnswers = (question.correctAnswers ?? []).filter(
      (id) => id !== optionId
    );
    onChange({
      ...question,
      options,
      correctAnswers:
        correctAnswers.length === 0 && options.length > 0 && question.type !== 'mcq_multi'
          ? [options[0].id]
          : correctAnswers,
    });
  };

  const toggleCorrectOption = (optionId: string) => {
    if (question.type === 'mcq_multi') {
      const current = new Set(question.correctAnswers ?? []);
      if (current.has(optionId)) {
        current.delete(optionId);
      } else {
        current.add(optionId);
      }
      onChange({ ...question, correctAnswers: [...current] });
    } else {
      onChange({ ...question, correctAnswers: [optionId] });
    }
  };

  const addVariant = () => {
    onChange({
      ...question,
      acceptedVariants: [...(question.acceptedVariants ?? []), ''],
    });
  };

  const updateVariant = (idx: number, val: string) => {
    const next = [...(question.acceptedVariants ?? [])];
    next[idx] = val;
    onChange({ ...question, acceptedVariants: next });
  };

  const removeVariant = (idx: number) => {
    const next = (question.acceptedVariants ?? []).filter((_, i) => i !== idx);
    onChange({ ...question, acceptedVariants: next });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3.5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-1.5 text-[11px] font-bold text-white">
            Q{index + 1}
          </span>

          <select
            value={question.type}
            onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            value={question.skill}
            onChange={(e) =>
              onChange({ ...question, skill: e.target.value as SkillTag })
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 focus:border-indigo-500 focus:outline-none"
          >
            {ALL_SKILLS.map((skill) => (
              <option key={skill} value={skill}>
                {SKILL_LABELS[skill]}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
            <span>Pts</span>
            <input
              type="number"
              min={1}
              max={100}
              value={question.points}
              onChange={(e) =>
                onChange({
                  ...question,
                  points: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="w-12 text-center font-semibold text-slate-900 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 cursor-pointer"
            title="Move question up"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={index === totalInSection - 1}
            onClick={() => onMove(1)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 cursor-pointer"
            title="Move question down"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            title="Delete question"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Prompt */}
      <div>
        <textarea
          rows={2}
          value={question.prompt}
          onChange={(e) => onChange({ ...question, prompt: e.target.value })}
          placeholder="Enter your question prompt..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10"
        />
        {question.type === 'dropdown' && (
          <p className="mt-1 text-[11px] text-slate-400">
            Tip: Use <code className="rounded bg-slate-200/70 px-1">___</code> to show
            where the dropdown fits inside the sentence.
          </p>
        )}

        {/* Collapsible Burmese Translation Toggle */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowBurmese((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#6E2430]/30 hover:bg-[#F3EFE6]/50 hover:text-[#6E2430] cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>Add Burmese translation (Optional)</span>
            {hasAnyMy && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#A8323E]" />
            )}
            {showBurmese ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>

          {showBurmese && (
            <div className="mt-2 space-y-2 rounded-xl border border-[#F3EFE6] bg-[#F3EFE6]/35 p-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Prompt (Burmese / <span lang="my">မြန်မာ</span>)
                </label>
                <textarea
                  rows={2}
                  lang="my"
                  value={question.promptMy ?? ''}
                  onChange={(e) =>
                    onChange({ ...question, promptMy: e.target.value })
                  }
                  placeholder="မေးခွန်းကို မြန်မာဘာသာဖြင့် ရေးသားပါ..."
                  className="font-my w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6E2430] focus:outline-none"
                />
              </div>

              {(question.type === 'short_answer' ||
                question.type === 'long_answer') && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Placeholder (Burmese / <span lang="my">မြန်မာ</span>)
                  </label>
                  <input
                    type="text"
                    lang="my"
                    value={question.placeholderMy ?? ''}
                    onChange={(e) =>
                      onChange({ ...question, placeholderMy: e.target.value })
                    }
                    placeholder="သင့်အဖြေကို ရိုက်ထည့်ပါ..."
                    className="font-my w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6E2430] focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Choice Options */}
      {isChoiceType && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {question.type === 'mcq_multi'
                ? 'Options — mark all correct answers'
                : 'Options — select the correct answer'}
            </span>
          </div>

          {(question.options ?? []).map((opt) => {
            const isCorrect = (question.correctAnswers ?? []).includes(opt.id);
            return (
              <div key={opt.id} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCorrectOption(opt.id)}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center border cursor-pointer ${
                      question.type === 'mcq_multi' ? 'rounded-md' : 'rounded-full'
                    } ${
                      isCorrect
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-transparent hover:border-emerald-400'
                    }`}
                    title={isCorrect ? 'Correct answer' : 'Mark as correct'}
                    aria-label="Toggle correct option"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </button>
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => updateOptionText(opt.id, e.target.value)}
                    placeholder="Option text..."
                    className={`flex-1 rounded-lg border px-3 py-1.5 text-sm focus:outline-none ${
                      isCorrect
                        ? 'border-emerald-300 bg-emerald-50/40 text-slate-900 focus:border-emerald-500'
                        : 'border-slate-200 bg-white text-slate-800 focus:border-indigo-500'
                    }`}
                  />
                  {(question.options?.length ?? 0) > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(opt.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Remove option"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {showBurmese && (
                  <div className="pl-9 pr-8">
                    <input
                      type="text"
                      lang="my"
                      value={opt.textMy ?? ''}
                      onChange={(e) => updateOptionTextMy(opt.id, e.target.value)}
                      placeholder="မြန်မာဘာသာပြန် (ထည့်လိုက ထည့်ပါ)..."
                      className="font-my w-full rounded-lg border border-slate-200 bg-[#F3EFE6]/30 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#6E2430] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={addOption}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Option
          </button>
        </div>
      )}

      {/* Short Answer */}
      {question.type === 'short_answer' && (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Primary Correct Answer
              </label>
              <input
                type="text"
                value={question.correctAnswers?.[0] ?? ''}
                onChange={(e) =>
                  onChange({ ...question, correctAnswers: [e.target.value] })
                }
                placeholder="e.g. layover"
                className="w-full rounded-lg border border-emerald-300 bg-emerald-50/40 px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Input Placeholder (optional)
              </label>
              <input
                type="text"
                value={question.placeholder ?? ''}
                onChange={(e) =>
                  onChange({ ...question, placeholder: e.target.value })
                }
                placeholder="Type one word..."
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Accepted Variants (case-insensitive)
            </span>
            {(question.acceptedVariants ?? []).map((variant, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={variant}
                  onChange={(e) => updateVariant(idx, e.target.value)}
                  placeholder="Alternate accepted spelling or phrase..."
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeVariant(idx)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addVariant}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add accepted variant
            </button>
          </div>
        </div>
      )}

      {/* Long Answer */}
      {question.type === 'long_answer' && (
        <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-slate-200 bg-white p-3.5">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Min Words
            </label>
            <input
              type="number"
              min={0}
              value={question.minWords ?? ''}
              onChange={(e) =>
                onChange({
                  ...question,
                  minWords: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              placeholder="e.g. 80"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Max Words
            </label>
            <input
              type="number"
              min={0}
              value={question.maxWords ?? ''}
              onChange={(e) =>
                onChange({
                  ...question,
                  maxWords: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              placeholder="e.g. 220"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Placeholder
            </label>
            <input
              type="text"
              value={question.placeholder ?? ''}
              onChange={(e) =>
                onChange({ ...question, placeholder: e.target.value })
              }
              placeholder="Write your essay..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* True / False / Not Given */}
      {question.type === 'true_false_ng' && (
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Correct Answer
          </span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'true', label: 'True' },
              { key: 'false', label: 'False' },
              { key: 'not_given', label: 'Not Given' },
            ].map((item) => {
              const active = (question.correctAnswers?.[0] ?? 'true') === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onChange({ ...question, correctAnswers: [item.key] })}
                  className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Matching Pairs */}
      {question.type === 'matching' && (
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Correct Pairs (shuffled automatically for students)
          </span>
          {(question.pairs ?? []).map((pair, idx) => (
            <div key={pair.id} className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <span className="text-[11px] font-bold text-slate-400 shrink-0 w-6">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={pair.left}
                  onChange={(e) =>
                    onChange({
                      ...question,
                      pairs: (question.pairs ?? []).map((p) =>
                        p.id === pair.id ? { ...p, left: e.target.value } : p
                      ),
                    })
                  }
                  placeholder="Left item..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <span className="hidden sm:inline text-slate-400">↔</span>
                <input
                  type="text"
                  value={pair.right}
                  onChange={(e) =>
                    onChange({
                      ...question,
                      pairs: (question.pairs ?? []).map((p) =>
                        p.id === pair.id ? { ...p, right: e.target.value } : p
                      ),
                    })
                  }
                  placeholder="Matching right item..."
                  className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50/30 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
                {(question.pairs?.length ?? 0) > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...question,
                        pairs: (question.pairs ?? []).filter((p) => p.id !== pair.id),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer self-end sm:self-auto"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {showBurmese && (
                <div className="flex flex-col sm:flex-row gap-2 sm:pl-8">
                  <input
                    type="text"
                    lang="my"
                    value={pair.leftMy ?? ''}
                    onChange={(e) =>
                      onChange({
                        ...question,
                        pairs: (question.pairs ?? []).map((p) =>
                          p.id === pair.id ? { ...p, leftMy: e.target.value } : p
                        ),
                      })
                    }
                    placeholder="ဘယ်ဘက် မြန်မာဘာသာပြန်..."
                    className="font-my flex-1 rounded-lg border border-slate-200 bg-[#F3EFE6]/30 px-2.5 py-1 text-xs focus:border-[#6E2430] focus:outline-none"
                  />
                  <input
                    type="text"
                    lang="my"
                    value={pair.rightMy ?? ''}
                    onChange={(e) =>
                      onChange({
                        ...question,
                        pairs: (question.pairs ?? []).map((p) =>
                          p.id === pair.id ? { ...p, rightMy: e.target.value } : p
                        ),
                      })
                    }
                    placeholder="ညာဘက် မြန်မာဘာသာပြန်..."
                    className="font-my flex-1 rounded-lg border border-slate-200 bg-[#F3EFE6]/30 px-2.5 py-1 text-xs focus:border-[#6E2430] focus:outline-none"
                  />
                </div>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...question,
                pairs: [
                  ...(question.pairs ?? []),
                  { id: generateId('pair'), left: '', right: '' },
                ],
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Pair
          </button>
        </div>
      )}

      {/* Reordering / Sequence */}
      {question.type === 'reordering' && (
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Items in Correct Order (shuffled for students)
          </span>
          {(question.sequenceItems ?? []).map((item, idx) => (
            <div key={item.id} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold text-white">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) =>
                    onChange({
                      ...question,
                      sequenceItems: (question.sequenceItems ?? []).map((s) =>
                        s.id === item.id ? { ...s, text: e.target.value } : s
                      ),
                    })
                  }
                  placeholder={`Step / line ${idx + 1}...`}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                {(question.sequenceItems?.length ?? 0) > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...question,
                        sequenceItems: (question.sequenceItems ?? []).filter(
                          (s) => s.id !== item.id
                        ),
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {showBurmese && (
                <div className="pl-8 pr-8">
                  <input
                    type="text"
                    lang="my"
                    value={item.textMy ?? ''}
                    onChange={(e) =>
                      onChange({
                        ...question,
                        sequenceItems: (question.sequenceItems ?? []).map((s) =>
                          s.id === item.id ? { ...s, textMy: e.target.value } : s
                        ),
                      })
                    }
                    placeholder="မြန်မာဘာသာပြန်..."
                    className="font-my w-full rounded-lg border border-slate-200 bg-[#F3EFE6]/30 px-2.5 py-1 text-xs focus:border-[#6E2430] focus:outline-none"
                  />
                </div>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...question,
                sequenceItems: [
                  ...(question.sequenceItems ?? []),
                  { id: generateId('seq'), text: '' },
                ],
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
          </button>
        </div>
      )}

      {/* Word Bank */}
      {question.type === 'word_bank' && (
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Sentence Template (use ___ for each blank)
            </label>
            <input
              type="text"
              value={question.sentenceTemplate ?? ''}
              onChange={(e) =>
                onChange({ ...question, sentenceTemplate: e.target.value })
              }
              placeholder="She ___ to school every ___."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {showBurmese && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Sentence Helper (Burmese / <span lang="my">မြန်မာ</span>)
              </label>
              <input
                type="text"
                lang="my"
                value={question.sentenceTemplateMy ?? ''}
                onChange={(e) =>
                  onChange({ ...question, sentenceTemplateMy: e.target.value })
                }
                placeholder="စာကြောင်း အဓိပ္ပာယ် ဘာသာပြန်..."
                className="font-my w-full rounded-lg border border-slate-200 bg-[#F3EFE6]/30 px-3 py-1.5 text-xs focus:border-[#6E2430] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Word Bank (comma-separated, include distractors)
            </label>
            <input
              type="text"
              value={(question.wordBank ?? []).join(', ')}
              onChange={(e) =>
                onChange({
                  ...question,
                  wordBank: e.target.value
                    .split(',')
                    .map((w) => w.trim())
                    .filter(Boolean),
                })
              }
              placeholder="goes, morning, went, yesterday"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Correct Answers in Blank Order (comma-separated —{' '}
              {countTemplateBlanks(question.sentenceTemplate ?? '')} blanks detected)
            </label>
            <input
              type="text"
              value={(question.correctAnswers ?? []).join(', ')}
              onChange={(e) =>
                onChange({
                  ...question,
                  correctAnswers: e.target.value
                    .split(',')
                    .map((w) => w.trim())
                    .filter(Boolean),
                })
              }
              placeholder="goes, morning"
              className="w-full rounded-lg border border-emerald-300 bg-emerald-50/40 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Speaking Audio Response */}
      {question.type === 'audio_response' && (
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Prep Countdown (sec)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={question.prepSeconds ?? 0}
                onChange={(e) =>
                  onChange({
                    ...question,
                    prepSeconds: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Max Record (sec)
              </label>
              <input
                type="number"
                min={10}
                max={300}
                value={question.maxRecordSeconds ?? 60}
                onChange={(e) =>
                  onChange({
                    ...question,
                    maxRecordSeconds: Math.max(10, Number(e.target.value) || 60),
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={question.allowReRecord ?? true}
                onChange={(e) =>
                  onChange({ ...question, allowReRecord: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Allow Re-record
            </label>
          </div>
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            Submissions with Speaking responses are flagged as <strong>Needs Review</strong>{' '}
            so you can play back recordings and score them in Results.
          </p>
        </div>
      )}

      {/* Optional Listening Audio per Question */}
      <AudioFieldEditor
        audioUrl={question.audioUrl}
        maxAudioPlays={question.maxAudioPlays}
        label="Optional Question Audio (Listening)"
        onChange={({ audioUrl, maxAudioPlays }) =>
          onChange({ ...question, audioUrl, maxAudioPlays })
        }
      />
    </div>
  );
}
