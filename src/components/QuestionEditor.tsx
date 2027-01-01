import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Image as ImageIcon,
  Languages,
  Lightbulb,
  Plus,
  Trash2,
  Volume2,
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
  onDuplicate: () => void;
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
  onDuplicate,
  onMove,
}: QuestionEditorProps) {
  const hasAnyMy = Boolean(
    question.promptMy?.trim() ||
      question.placeholderMy?.trim() ||
      question.options?.some((o) => o.textMy?.trim())
  );
  const [showBurmese, setShowBurmese] = useState(hasAnyMy);
  const [showAudio, setShowAudio] = useState(Boolean(question.audioUrl));
  const [showImage, setShowImage] = useState(Boolean(question.imageUrl?.trim()));
  const hasExtraNotes = Boolean(
    question.hint?.trim() ||
      question.hintMy?.trim() ||
      question.explanation?.trim() ||
      question.explanationMy?.trim()
  );
  const [showExtra, setShowExtra] = useState(hasExtraNotes);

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
    <div className="sc-panel rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-900 px-1.5 text-[11px] font-bold text-white">
            Q{index + 1}
          </span>

          <select
            value={question.type}
            onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
            className="field-control field-select min-h-10 rounded-xl px-3 py-2 text-xs font-semibold"
            aria-label="Question type"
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
            className="field-control field-select min-h-10 rounded-xl px-3 py-2 text-xs font-medium"
            aria-label="Skill tag"
          >
            {ALL_SKILLS.map((skill) => (
              <option key={skill} value={skill}>
                {SKILL_LABELS[skill]}
              </option>
            ))}
          </select>

          <label className="sc-panel-soft inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sc-muted">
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
              className="w-12 bg-transparent text-center font-semibold sc-ink focus:outline-none"
              aria-label="Question points"
            />
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onDuplicate}
            className="sc-icon-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
            title="Duplicate question"
            aria-label="Duplicate question"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            className="sc-icon-btn rounded-lg p-2 disabled:opacity-30"
            title="Move question up"
            aria-label="Move question up"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={index === totalInSection - 1}
            onClick={() => onMove(1)}
            className="sc-icon-btn rounded-lg p-2 disabled:opacity-30"
            title="Move question down"
            aria-label="Move question down"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
            title="Delete question"
            aria-label="Delete question"
          >
            <Trash2 className="h-4 w-4" />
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
          className="field-control w-full rounded-xl px-3.5 py-2.5 text-sm"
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
            className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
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
                    className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 cursor-pointer ${
                      question.type === 'mcq_multi' ? 'rounded-lg' : 'rounded-full'
                    } ${
                      isCorrect
                        ? 'border-[var(--sc-complement)] bg-[var(--sc-complement)] text-white shadow-sm'
                        : 'border-[var(--sc-border-strong)] bg-[var(--sc-surface-strong)] text-transparent hover:border-[var(--sc-complement)]'
                    }`}
                    aria-pressed={isCorrect}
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
                    className={`field-control min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm ${
                      isCorrect ? 'sc-field-correct' : ''
                    }`}
                  />
                  {(question.options?.length ?? 0) > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(opt.id)}
                      className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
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
                      className="font-my field-control w-full rounded-lg px-3 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={addOption}
            className="sc-chip-add inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Option
          </button>
        </div>
      )}

      {/* Short Answer */}
      {question.type === 'short_answer' && (
        <div className="sc-panel-soft space-y-3 rounded-xl p-3.5">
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
                className="field-control sc-field-correct min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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
                className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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
                  className="field-control min-h-10 flex-1 rounded-xl px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeVariant(idx)}
                  className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addVariant}
              className="sc-chip-add inline-flex min-h-9 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add accepted variant
            </button>
          </div>
        </div>
      )}

      {/* Long Answer */}
      {question.type === 'long_answer' && (
        <div className="sc-panel-soft grid gap-3 sm:grid-cols-3 rounded-xl p-3.5">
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
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      )}

      {/* True / False / Not Given */}
      {question.type === 'true_false_ng' && (
        <div className="sc-panel-soft rounded-xl p-3.5 space-y-2">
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
                  className={`min-h-11 rounded-xl border-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
                    active
                      ? 'border-[var(--sc-complement)] bg-[var(--sc-complement)] text-white shadow-sm'
                      : 'border-[var(--sc-border)] bg-[var(--sc-surface)] sc-ink hover:border-[var(--sc-complement)]'
                  }`}
                  aria-pressed={active}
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
        <div className="sc-panel-soft rounded-xl p-3.5 space-y-2.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Correct Pairs (shuffled automatically for students)
          </span>
          {(question.pairs ?? []).map((pair, idx) => (
            <div key={pair.id} className="sc-panel space-y-1.5 rounded-xl p-2.5">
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
                  className="field-control min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm"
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
                  className="field-control sc-field-correct min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm"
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
                    className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2 self-end sm:self-auto"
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
            className="sc-chip-add inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Pair
          </button>
        </div>
      )}

      {/* Reordering / Sequence */}
      {question.type === 'reordering' && (
        <div className="sc-panel-soft rounded-xl p-3.5 space-y-2.5">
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
                    className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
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
            className="sc-chip-add inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Item
          </button>
        </div>
      )}

      {/* Word Bank */}
      {question.type === 'word_bank' && (
        <div className="sc-panel-soft rounded-xl p-3.5 space-y-3">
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
              className="field-control w-full rounded-xl px-3 py-2 text-sm"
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
                className="font-my field-control w-full rounded-xl px-3 py-1.5 text-xs"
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
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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
              className="field-control sc-field-correct min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      )}

      {/* Speaking Audio Response */}
      {question.type === 'audio_response' && (
        <div className="sc-panel-soft rounded-xl p-3.5 space-y-3">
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
                className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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
                className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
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

      {/* Optional media & notes collapsed by default unless already saved */}
      <div className="space-y-2.5 pt-1 border-t border-[var(--sc-border)]">
        <div className="flex flex-wrap gap-2">
          {!showAudio && (
            <button
              type="button"
              onClick={() => setShowAudio(true)}
              className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {question.audioUrl ? 'Edit Audio' : '+ Add Audio'}
              {question.audioUrl && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc-accent)]" />
              )}
            </button>
          )}
          {!showImage && (
            <button
              type="button"
              onClick={() => setShowImage(true)}
              className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              {question.imageUrl?.trim() ? 'Edit Image' : '+ Add Image'}
              {question.imageUrl?.trim() && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc-accent)]" />
              )}
            </button>
          )}
          {!showExtra && (
            <button
              type="button"
              onClick={() => setShowExtra(true)}
              className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {hasExtraNotes ? 'Edit Hint / Explanation' : '+ Add Hint / Explanation'}
              {hasExtraNotes && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc-accent)]" />
              )}
            </button>
          )}
        </div>

        {showAudio && (
          <div className="sc-panel-soft space-y-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider sc-muted">
                <Volume2 className="h-3.5 w-3.5" />
                Question Audio (Listening)
              </span>
              <div className="flex items-center gap-1.5">
                {question.audioUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ ...question, audioUrl: undefined, maxAudioPlays: undefined });
                      setShowAudio(false);
                    }}
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAudio(false)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] px-2.5 py-1 text-[11px] font-semibold sc-muted hover:sc-ink cursor-pointer"
                >
                  <ChevronUp className="h-3 w-3" />
                  Collapse
                </button>
              </div>
            </div>
            <AudioFieldEditor
              audioUrl={question.audioUrl}
              maxAudioPlays={question.maxAudioPlays}
              label="Audio file or URL"
              onChange={({ audioUrl, maxAudioPlays }) =>
                onChange({ ...question, audioUrl, maxAudioPlays })
              }
            />
          </div>
        )}

        {showImage && (
          <div className="sc-panel-soft space-y-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider sc-muted">
                <ImageIcon className="h-3.5 w-3.5" />
                Question Image
              </span>
              <div className="flex items-center gap-1.5">
                {question.imageUrl?.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ ...question, imageUrl: undefined });
                      setShowImage(false);
                    }}
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowImage(false)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] px-2.5 py-1 text-[11px] font-semibold sc-muted hover:sc-ink cursor-pointer"
                >
                  <ChevronUp className="h-3 w-3" />
                  Collapse
                </button>
              </div>
            </div>
            <input
              type="url"
              value={question.imageUrl ?? ''}
              onChange={(e) =>
                onChange({ ...question, imageUrl: e.target.value || undefined })
              }
              placeholder="Paste image URL (https://...)"
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
            />
            {question.imageUrl?.trim() && (
              <img
                src={question.imageUrl.trim()}
                alt="Question media preview"
                className="max-h-48 rounded-lg border border-[var(--sc-border)] object-contain"
              />
            )}
          </div>
        )}

        {showExtra && (
          <div className="sc-panel-soft space-y-2.5 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider sc-muted">
                <Lightbulb className="h-3.5 w-3.5" />
                Hint / Explanation
              </span>
              <div className="flex items-center gap-1.5">
                {hasExtraNotes && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange({
                        ...question,
                        hint: undefined,
                        hintMy: undefined,
                        explanation: undefined,
                        explanationMy: undefined,
                      });
                      setShowExtra(false);
                    }}
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowExtra(false)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] px-2.5 py-1 text-[11px] font-semibold sc-muted hover:sc-ink cursor-pointer"
                >
                  <ChevronUp className="h-3 w-3" />
                  Collapse
                </button>
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold sc-muted">
                  Hint (optional)
                </label>
                <input
                  type="text"
                  value={question.hint ?? ''}
                  onChange={(e) =>
                    onChange({ ...question, hint: e.target.value || undefined })
                  }
                  placeholder="A small clue before answering..."
                  className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold sc-muted">
                  Hint (Burmese / <span lang="my">မြန်မာ</span>)
                </label>
                <input
                  type="text"
                  lang="my"
                  value={question.hintMy ?? ''}
                  onChange={(e) =>
                    onChange({ ...question, hintMy: e.target.value || undefined })
                  }
                  placeholder="မြန်မာဘာသာဖြင့် အရိပ်အမြွက်..."
                  className="font-my field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold sc-muted">
                Explanation shown after answer
              </label>
              <textarea
                rows={2}
                value={question.explanation ?? ''}
                onChange={(e) =>
                  onChange({
                    ...question,
                    explanation: e.target.value || undefined,
                  })
                }
                placeholder="Explain why the answer is correct..."
                className="field-control w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold sc-muted">
                Explanation (Burmese / <span lang="my">မြန်မာ</span>)
              </label>
              <textarea
                rows={2}
                lang="my"
                value={question.explanationMy ?? ''}
                onChange={(e) =>
                  onChange({
                    ...question,
                    explanationMy: e.target.value || undefined,
                  })
                }
                placeholder="အဖြေရှင်းလင်းချက်ကို မြန်မာလို ရေးပါ..."
                className="font-my field-control w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
