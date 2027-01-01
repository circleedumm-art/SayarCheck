import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  ExternalLink,
  FileText,
  Languages,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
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
import {
  AiQuizError,
  buildQuizGenerationPrompt,
  generateQuizWithAi,
  parsePastedQuizJson,
  type AiLanguageMode,
  type AiSkillFocus,
  type AiSourceMode,
  type CefrLevel,
  type GeneratedQuiz,
  type GenerateQuizRequest,
} from '../services/aiQuizGenerator';
import {
  extractTextFromFile,
  FileExtractionError,
  MAX_EXTRACTED_CHARS,
} from '../utils/fileTextExtractor';
import { cloneQuestion, getCorrectAnswerDisplay } from '../utils/grading';
import { useToast } from '../context/ToastContext';

export interface AiQuizInsertPayload {
  questions: Question[];
  includePassage: boolean;
  passageTitle?: string;
  passageText?: string;
  sideBySideReading: boolean;
}

interface GenerateWithAiModalProps {
  onClose: () => void;
  onInsert: (payload: AiQuizInsertPayload) => void;
  sectionTitle?: string;
  defaultSkill?: SkillTag;
}

const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const SKILL_FOCUS_OPTIONS: { value: AiSkillFocus; label: string }[] = [
  { value: 'mixed', label: 'Mixed skills' },
  { value: 'grammar', label: 'Grammar' },
  { value: 'vocabulary', label: 'Vocabulary' },
  { value: 'reading', label: 'Reading' },
  { value: 'listening', label: 'Listening' },
];

const TYPE_CHIPS: { type: QuestionType; label: string; hint: string }[] = [
  { type: 'mcq_single', label: 'MCQ', hint: 'Single-select multiple choice' },
  { type: 'true_false_ng', label: 'TFNG', hint: 'True / False / Not Given' },
  { type: 'short_answer', label: 'Short Answer', hint: 'Short written answer' },
  { type: 'matching', label: 'Matching', hint: 'Matching pairs' },
  { type: 'word_bank', label: 'Word Bank', hint: 'Fill in the blanks from a word bank' },
];

const QUESTION_COUNT_PRESETS = [5, 10, 15];

const LANGUAGE_OPTIONS: { value: AiLanguageMode; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'my', label: 'မြန်မာ' },
  { value: 'both', label: 'Both' },
];

const TFNG_OPTIONS = [
  { key: 'true', label: 'True' },
  { key: 'false', label: 'False' },
  { key: 'not_given', label: 'Not Given' },
];

const AI_CHAT_LINKS = [
  { label: 'ChatGPT', href: 'https://chatgpt.com/' },
  { label: 'Gemini', href: 'https://gemini.google.com/app' },
  { label: 'Claude', href: 'https://claude.ai/new' },
];

type GenerationMode = 'copy' | 'server';

function fallbackCopyText(value: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function defaultSkillFocus(skill?: SkillTag): AiSkillFocus {
  if (skill === 'grammar' || skill === 'vocabulary' || skill === 'reading') {
    return skill;
  }
  if (skill === 'listening') return 'listening';
  return 'mixed';
}

function clampQuestionCount(value: number): number {
  if (!Number.isFinite(value)) return 10;
  return Math.max(1, Math.min(20, Math.round(value)));
}

function friendlyError(error: unknown): string {
  if (error instanceof FileExtractionError) return error.message;
  if (error instanceof AiQuizError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return 'Something went wrong while generating the quiz. Please try again.';
}

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function GenerateWithAiModal({
  onClose,
  onInsert,
  sectionTitle,
  defaultSkill,
}: GenerateWithAiModalProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<'configure' | 'preview'>('configure');
  const [generationMode, setGenerationMode] = useState<GenerationMode>('copy');
  const [sourceTab, setSourceTab] = useState<AiSourceMode>('prompt');
  const [prompt, setPrompt] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [fileText, setFileText] = useState('');
  const [fileInfo, setFileInfo] = useState<{
    fileName: string;
    pageCount?: number;
    truncated?: boolean;
    warning?: string;
  } | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cefrLevel, setCefrLevel] = useState<CefrLevel>('B1');
  const [skillFocus, setSkillFocus] = useState<AiSkillFocus>(() =>
    defaultSkillFocus(defaultSkill)
  );
  const [questionCount, setQuestionCount] = useState(10);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    'mcq_single',
    'true_false_ng',
    'short_answer',
    'matching',
    'word_bank',
  ]);
  const [languageMode, setLanguageMode] = useState<AiLanguageMode>('en');
  const [includePassage, setIncludePassage] = useState(false);
  const [sideBySideReading, setSideBySideReading] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedQuiz | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [pastedJson, setPastedJson] = useState('');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [parsingJson, setParsingJson] = useState(false);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !generating && !extracting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [generating, extracting, onClose]);

  const activeSourceText = (sourceTab === 'text' ? pastedText : sourceTab === 'file' ? fileText : '')
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);

  const validationError = (): string | null => {
    if (sourceTab === 'prompt' && !prompt.trim()) {
      return 'Enter a topic or set of instructions for the quiz.';
    }
    if (sourceTab === 'text' && !pastedText.trim()) {
      return 'Paste a reading passage or some text to generate questions from.';
    }
    if (sourceTab === 'file') {
      if (extracting) return 'Please wait for the file text to finish extracting.';
      if (!fileText.trim()) {
        return extractError
          ? 'The file could not be read. Fix the upload or paste the text instead.'
          : 'Upload a PDF, DOCX, TXT, or MD file first (or paste the text instead).';
      }
    }
    if (selectedTypes.length === 0) {
      return 'Select at least one question type.';
    }
    return null;
  };

  const toggleType = (type: QuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    );
  };

  const applyExtractedFile = async (file: File) => {
    setExtracting(true);
    setExtractError(null);
    setError(null);
    try {
      const extracted = await extractTextFromFile(file);
      setFileText(extracted.text);
      setFileInfo({
        fileName: extracted.fileName,
        pageCount: extracted.pageCount,
        truncated: extracted.truncated,
        warning: extracted.warning,
      });
    } catch (err) {
      setFileText('');
      setFileInfo(null);
      setExtractError(friendlyError(err));
    } finally {
      setExtracting(false);
    }
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void applyExtractedFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void applyExtractedFile(file);
  };

  const buildRequest = (): GenerateQuizRequest => ({
    sourceMode: sourceTab,
    prompt: prompt.trim(),
    ...(sourceTab === 'prompt' ? {} : { sourceText: activeSourceText }),
    cefrLevel,
    skillFocus,
    questionCount,
    questionTypes: selectedTypes,
    languageMode,
    includePassage,
  });

  const promptPreview = useMemo(
    () => buildQuizGenerationPrompt(buildRequest()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      sourceTab,
      prompt,
      activeSourceText,
      cefrLevel,
      skillFocus,
      questionCount,
      selectedTypes,
      languageMode,
      includePassage,
    ]
  );

  const copyAiPrompt = async () => {
    const problem = validationError();
    if (problem) {
      setError(problem);
      toast(problem, 'error');
      return;
    }
    const promptText = buildQuizGenerationPrompt(buildRequest());
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(promptText);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) copied = fallbackCopyText(promptText);
    if (copied) {
      setError(null);
      setShowPromptPreview(true);
      toast('AI prompt copied to clipboard! Paste it into ChatGPT, Gemini, or Claude.');
    } else {
      setShowPromptPreview(true);
      setError(
        'Could not copy automatically. Open the prompt preview below and copy it manually.'
      );
    }
  };

  const parsePastedReply = () => {
    if (!pastedJson.trim()) {
      setError('Paste the AI JSON reply into the Paste AI JSON box first.');
      return;
    }
    setError(null);
    setParsingJson(true);
    try {
      const generated = parsePastedQuizJson(pastedJson, {
        languageMode,
        allowedTypes: selectedTypes,
        defaultSkill:
          skillFocus === 'mixed' ? undefined : (skillFocus as SkillTag),
      });
      setResult(generated);
      setSelectedIds(new Set(generated.questions.map((question) => question.id)));
      setStep('preview');
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setParsingJson(false);
    }
  };

  const handleJsonFileInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('That reply file is larger than 2 MB. Please paste the JSON text instead.');
      return;
    }
    try {
      const text = await file.text();
      setPastedJson(text);
      setError(null);
      toast(`Loaded "${file.name}". Click Parse & Preview to continue.`, 'info');
    } catch {
      setError('Could not read that file. Please open it and paste the JSON text instead.');
    }
  };

  const runGeneration = async (targetStep: 'configure' | 'preview') => {
    if (generating || extracting) return;
    const problem = validationError();
    if (problem) {
      setError(problem);
      if (targetStep === 'preview') setStep('configure');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const generated = await generateQuizWithAi(buildRequest());
      setResult(generated);
      setSelectedIds(new Set(generated.questions.map((question) => question.id)));
      setStep('preview');
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setGenerating(false);
    }
  };

  const updateQuestion = (questionId: string, updater: (question: Question) => Question) => {
    setResult((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((question) =>
              question.id === questionId ? updater(question) : question
            ),
          }
        : prev
    );
  };

  const updateOption = (
    question: Question,
    optionId: string,
    patch: Partial<QuestionOption>
  ) => ({
    ...question,
    options: (question.options ?? []).map((option) =>
      option.id === optionId ? { ...option, ...patch } : option
    ),
  });

  const toggleCorrectOption = (question: Question, optionId: string): Question => {
    if (question.type === 'mcq_multi') {
      const current = new Set(question.correctAnswers ?? []);
      if (current.has(optionId)) current.delete(optionId);
      else current.add(optionId);
      return { ...question, correctAnswers: [...current] };
    }
    return { ...question, correctAnswers: [optionId] };
  };

  const deleteQuestion = (questionId: string) => {
    setResult((prev) =>
      prev
        ? { ...prev, questions: prev.questions.filter((question) => question.id !== questionId) }
        : prev
    );
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(questionId);
      return next;
    });
  };

  const toggleSelected = (questionId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const handleInsert = () => {
    if (!result) return;
    const chosen = result.questions.filter((question) => selectedIds.has(question.id));
    if (chosen.length === 0) {
      setError('Select at least one question to insert into the test.');
      return;
    }
    const passageText = result.passageText?.trim() ?? '';
    onInsert({
      questions: chosen.map((question) => cloneQuestion(question)),
      includePassage: includePassage && Boolean(passageText),
      passageTitle: result.passageTitle?.trim() || undefined,
      passageText: passageText || undefined,
      sideBySideReading,
    });
    onClose();
  };

  const renderAnswerEditor = (question: Question) => {
    if (
      (question.type === 'mcq_single' ||
        question.type === 'mcq_multi' ||
        question.type === 'dropdown') &&
      question.options
    ) {
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider sc-muted">
              Options — {question.type === 'mcq_multi' ? 'mark all correct' : 'mark the correct answer'}
            </span>
            <span className="text-[11px] sc-muted">Answer key updates automatically</span>
          </div>
          {question.options.map((option) => {
            const correct = (question.correctAnswers ?? []).includes(option.id);
            return (
              <div key={option.id} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuestion(question.id, (current) =>
                        toggleCorrectOption(current, option.id)
                      )
                    }
                    aria-pressed={correct}
                    title={correct ? 'Correct answer' : 'Mark as correct'}
                    aria-label="Toggle correct option"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 cursor-pointer ${
                      question.type === 'mcq_multi' ? 'rounded-lg' : 'rounded-full'
                    } ${
                      correct
                        ? 'border-[var(--sc-complement)] bg-[var(--sc-complement)] text-white shadow-sm'
                        : 'border-[var(--sc-border-strong)] bg-[var(--sc-surface-strong)] text-transparent hover:border-[var(--sc-complement)]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </button>
                  <input
                    type="text"
                    value={option.text}
                    onChange={(event) =>
                      updateQuestion(question.id, (current) =>
                        updateOption(current, option.id, { text: event.target.value })
                      )
                    }
                    className={`field-control min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm ${
                      correct ? 'sc-field-correct' : ''
                    }`}
                    placeholder="Option text..."
                  />
                  {(question.options?.length ?? 0) > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(question.id, (current) => ({
                          ...current,
                          options: (current.options ?? []).filter((item) => item.id !== option.id),
                          correctAnswers: (current.correctAnswers ?? []).filter(
                            (id) => id !== option.id
                          ),
                        }))
                      }
                      className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
                      aria-label="Remove option"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {(languageMode !== 'en' || option.textMy) && (
                  <div className="pl-11 pr-10">
                    <input
                      type="text"
                      lang="my"
                      value={option.textMy ?? ''}
                      onChange={(event) =>
                        updateQuestion(question.id, (current) =>
                          updateOption(current, option.id, { textMy: event.target.value })
                        )
                      }
                      placeholder="မြန်မာဘာသာပြန်..."
                      className="font-my field-control w-full rounded-lg px-3 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() =>
              updateQuestion(question.id, (current) => ({
                ...current,
                options: [
                  ...(current.options ?? []),
                  { id: `opt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, text: '' },
                ],
              }))
            }
            className="sc-chip-add inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            + Add option
          </button>
        </div>
      );
    }

    if (question.type === 'true_false_ng') {
      return (
        <div className="space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider sc-muted">
            Correct Answer
          </span>
          <div className="grid grid-cols-3 gap-2">
            {TFNG_OPTIONS.map((item) => {
              const active = (question.correctAnswers?.[0] ?? 'true') === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    updateQuestion(question.id, (current) => ({
                      ...current,
                      correctAnswers: [item.key],
                    }))
                  }
                  aria-pressed={active}
                  className={`min-h-10 rounded-xl border-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
                    active
                      ? 'border-[var(--sc-complement)] bg-[var(--sc-complement)] text-white shadow-sm'
                      : 'border-[var(--sc-border)] bg-[var(--sc-surface)] sc-ink hover:border-[var(--sc-complement)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (question.type === 'short_answer') {
      return (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider sc-muted">
              Correct Answer
            </label>
            <input
              type="text"
              value={question.correctAnswers?.[0] ?? ''}
              onChange={(event) =>
                updateQuestion(question.id, (current) => ({
                  ...current,
                  correctAnswers: [event.target.value],
                }))
              }
              className="field-control sc-field-correct min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider sc-muted">
              Accepted Variants (comma-separated)
            </label>
            <input
              type="text"
              value={(question.acceptedVariants ?? []).join(', ')}
              onChange={(event) =>
                updateQuestion(question.id, (current) => ({
                  ...current,
                  acceptedVariants: splitCommaList(event.target.value),
                }))
              }
              placeholder="e.g. layover, stop over"
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      );
    }

    if (question.type === 'matching') {
      return (
        <div className="space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider sc-muted">
            Matching Pairs (answer key)
          </span>
          {(question.pairs ?? []).map((pair) => (
            <div key={pair.id} className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="text"
                value={pair.left}
                onChange={(event) =>
                  updateQuestion(question.id, (current) => ({
                    ...current,
                    pairs: (current.pairs ?? []).map((item) =>
                      item.id === pair.id ? { ...item, left: event.target.value } : item
                    ),
                  }))
                }
                className="field-control min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm"
                placeholder="Left item..."
              />
              <span className="hidden sm:inline sc-muted">↔</span>
              <input
                type="text"
                value={pair.right}
                onChange={(event) =>
                  updateQuestion(question.id, (current) => ({
                    ...current,
                    pairs: (current.pairs ?? []).map((item) =>
                      item.id === pair.id ? { ...item, right: event.target.value } : item
                    ),
                  }))
                }
                className="field-control sc-field-correct min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm"
                placeholder="Matching item..."
              />
              {(question.pairs?.length ?? 0) > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    updateQuestion(question.id, (current) => ({
                      ...current,
                      pairs: (current.pairs ?? []).filter((item) => item.id !== pair.id),
                    }))
                  }
                  className="sc-icon-btn sc-icon-btn-danger self-end sm:self-auto rounded-lg p-2"
                  aria-label="Remove pair"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (question.type === 'reordering') {
      return (
        <div className="space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider sc-muted">
            Items in Correct Order
          </span>
          {(question.sequenceItems ?? []).map((item, idx) => (
            <div key={item.id} className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--sc-exam)] text-[11px] font-bold text-[var(--sc-exam-ink)]">
                {idx + 1}
              </span>
              <input
                type="text"
                value={item.text}
                onChange={(event) =>
                  updateQuestion(question.id, (current) => ({
                    ...current,
                    sequenceItems: (current.sequenceItems ?? []).map((entry) =>
                      entry.id === item.id ? { ...entry, text: event.target.value } : entry
                    ),
                  }))
                }
                className="field-control min-h-10 flex-1 rounded-xl px-3 py-1.5 text-sm"
              />
              {(question.sequenceItems?.length ?? 0) > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    updateQuestion(question.id, (current) => ({
                      ...current,
                      sequenceItems: (current.sequenceItems ?? []).filter(
                        (entry) => entry.id !== item.id
                      ),
                    }))
                  }
                  className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
                  aria-label="Remove item"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      );
    }

    if (question.type === 'word_bank') {
      return (
        <div className="grid gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider sc-muted">
              Sentence Template (use ___ for blanks)
            </label>
            <input
              type="text"
              value={question.sentenceTemplate ?? ''}
              onChange={(event) =>
                updateQuestion(question.id, (current) => ({
                  ...current,
                  sentenceTemplate: event.target.value,
                }))
              }
              className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
            />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider sc-muted">
                Word Bank (comma-separated)
              </label>
              <input
                type="text"
                value={(question.wordBank ?? []).join(', ')}
                onChange={(event) =>
                  updateQuestion(question.id, (current) => ({
                    ...current,
                    wordBank: splitCommaList(event.target.value),
                  }))
                }
                className="field-control min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider sc-muted">
                Correct Answers in Blank Order
              </label>
              <input
                type="text"
                value={(question.correctAnswers ?? []).join(', ')}
                onChange={(event) =>
                  updateQuestion(question.id, (current) => ({
                    ...current,
                    correctAnswers: splitCommaList(event.target.value),
                  }))
                }
                className="field-control sc-field-correct min-h-10 w-full rounded-xl px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3 py-2 text-xs sc-muted">
        {question.type === 'long_answer' || question.type === 'audio_response'
          ? 'Manual grading — this question type is scored by the teacher.'
          : `Answer key: ${getCorrectAnswerDisplay(question)}`}
      </div>
    );
  };

  const selectedCount = result
    ? result.questions.filter((question) => selectedIds.has(question.id)).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-[#1E2028]/45 px-3 py-4 sm:px-4 backdrop-blur-xs"
      onClick={() => {
        if (!generating && !extracting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generate-with-ai-title"
        className="glass-card my-auto flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--sc-border)] px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="generate-with-ai-title"
                className="text-base sm:text-lg font-bold sc-ink"
              >
                Generate with AI
              </h2>
              <p className="mt-0.5 text-xs sc-muted">
                {step === 'configure'
                  ? 'Create questions from a topic, pasted text, or an uploaded document.'
                  : 'Review, quick-edit, and choose which questions to add.'}
                {sectionTitle ? (
                  <span className="ml-1 font-semibold sc-ink">· {sectionTitle}</span>
                ) : null}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={generating || extracting}
            onClick={onClose}
            className="sc-icon-btn rounded-full p-2 disabled:opacity-40 cursor-pointer"
            aria-label="Close AI quiz generator"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[var(--sc-border-strong)] bg-[var(--sc-surface-tint)] px-4 py-3 text-xs font-medium text-[var(--sc-accent)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="break-words">{error}</span>
            </div>
          )}

          {step === 'configure' && (
            <div className="space-y-5">
              {/* Mode switcher */}
              <div className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-1.5">
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        key: 'copy',
                        label: 'Copy Prompt (Free — Recommended)',
                        hint: 'No API key · ChatGPT / Gemini / Claude',
                        icon: Copy,
                      },
                      {
                        key: 'server',
                        label: 'Auto-Generate (Server AI)',
                        hint: 'Uses the server Gemini key',
                        icon: Sparkles,
                      },
                    ] as {
                      key: GenerationMode;
                      label: string;
                      hint: string;
                      icon: typeof Copy;
                    }[]
                  ).map((option) => {
                    const Icon = option.icon;
                    const active = generationMode === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => {
                          setGenerationMode(option.key);
                          setError(null);
                        }}
                        aria-pressed={active}
                        className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left cursor-pointer ${
                          active
                            ? 'bg-brand-gradient text-white shadow-sm'
                            : 'text-[var(--sc-muted)] hover:bg-[var(--sc-surface)] hover:text-[var(--sc-ink)]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">
                            {option.label}
                          </span>
                          <span
                            className={`mt-0.5 block text-[11px] leading-tight ${
                              active ? 'text-white/80' : 'sc-muted'
                            }`}
                          >
                            {option.hint}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Source tabs */}
              <div className="space-y-3">
                <div className="inline-flex w-full rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-1 sm:w-auto">
                  {(
                    [
                      { key: 'prompt', label: 'Prompt', icon: Sparkles },
                      { key: 'text', label: 'Paste Text', icon: FileText },
                      { key: 'file', label: 'Upload File', icon: Upload },
                    ] as { key: AiSourceMode; label: string; icon: typeof Sparkles }[]
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = sourceTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => {
                          setSourceTab(tab.key);
                          setError(null);
                        }}
                        aria-pressed={active}
                        className={`inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-brand-gradient text-white shadow-sm'
                            : 'text-[var(--sc-muted)] hover:text-[var(--sc-ink)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {sourceTab === 'prompt' && (
                  <div>
                    <label
                      htmlFor="ai-quiz-prompt"
                      className="mb-1.5 block text-xs font-semibold sc-ink"
                    >
                      Topic or Instructions
                    </label>
                    <textarea
                      id="ai-quiz-prompt"
                      rows={4}
                      value={prompt}
                      onChange={(event) => setPrompt(event.target.value)}
                      placeholder="e.g. Grade 8 English quiz about a school trip to Bagan, focusing on past simple vs present perfect and travel vocabulary..."
                      className="field-control w-full rounded-2xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}

                {sourceTab === 'text' && (
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="ai-quiz-pasted-text"
                        className="mb-1.5 block text-xs font-semibold sc-ink"
                      >
                        Reading Passage or Source Text
                      </label>
                      <textarea
                        id="ai-quiz-pasted-text"
                        rows={7}
                        value={pastedText}
                        onChange={(event) => setPastedText(event.target.value)}
                        placeholder="Paste a reading passage, dialogue, article, or notes here..."
                        className="field-control w-full rounded-2xl px-3.5 py-2.5 text-sm"
                      />
                      <div className="mt-1 flex items-center justify-between text-[11px] sc-muted">
                        <span>
                          {pastedText.length.toLocaleString()} /{' '}
                          {MAX_EXTRACTED_CHARS.toLocaleString()} characters sent
                        </span>
                        {pastedText.length > MAX_EXTRACTED_CHARS && (
                          <span className="font-semibold text-[var(--sc-quiz-ink)]">
                            Extra text will be trimmed to keep requests small.
                          </span>
                        )}
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="ai-quiz-text-instructions"
                        className="mb-1.5 block text-xs font-semibold sc-ink"
                      >
                        Additional Instructions (optional)
                      </label>
                      <input
                        id="ai-quiz-text-instructions"
                        type="text"
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        placeholder="e.g. Focus on inference and vocabulary in context..."
                        className="field-control min-h-10 w-full rounded-xl px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                {sourceTab === 'file' && (
                  <div className="space-y-3">
                    <div
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={handleDrop}
                      className={`rounded-2xl border-2 border-dashed p-4 text-center ${
                        dragActive
                          ? 'border-[var(--sc-primary)] bg-[var(--sc-surface-tint)]'
                          : 'border-[var(--sc-border-strong)] bg-[var(--sc-surface-soft)]'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                        onChange={handleFileInput}
                        className="hidden"
                      />
                      {extracting ? (
                        <div className="flex flex-col items-center gap-2 py-2 text-sm sc-muted">
                          <Loader2 className="h-6 w-6 animate-spin text-[var(--sc-primary)]" />
                          Extracting text from your file...
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--sc-surface)] border border-[var(--sc-border)]">
                            <Upload className="h-5 w-5 text-[var(--sc-primary)]" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold sc-ink">
                              Choose a file or drag it here
                            </p>
                            <p className="mt-0.5 text-[11px] sc-muted">
                              PDF, DOCX, TXT, or MD · extracted in your browser (max{' '}
                              {MAX_EXTRACTED_CHARS.toLocaleString()} chars)
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="btn-secondary inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            {fileInfo ? 'Replace File' : 'Select File'}
                          </button>
                        </div>
                      )}
                    </div>

                    {extractError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-2xl border border-[var(--sc-border-strong)] bg-[var(--sc-quiz-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--sc-quiz-ink)]"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{extractError}</span>
                      </div>
                    )}

                    {fileInfo && !extracting && (
                      <div className="sc-panel-soft rounded-2xl p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-[var(--sc-primary)]" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold sc-ink">
                                {fileInfo.fileName}
                              </p>
                              <p className="text-[11px] sc-muted">
                                {fileText.length.toLocaleString()} characters extracted
                                {fileInfo.pageCount ? ` · ${fileInfo.pageCount} pages` : ''}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setFileText('');
                              setFileInfo(null);
                              setExtractError(null);
                            }}
                            className="sc-icon-btn sc-icon-btn-danger rounded-lg p-1.5"
                            aria-label="Remove extracted file"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {fileInfo.truncated && fileInfo.warning && (
                          <p className="rounded-xl border border-[var(--sc-border-strong)] bg-[var(--sc-quiz-soft)] px-3 py-2 text-[11px] text-[var(--sc-quiz-ink)]">
                            {fileInfo.warning}
                          </p>
                        )}
                        <p className="max-h-24 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] px-3 py-2 text-[11px] leading-relaxed sc-muted">
                          {fileText.slice(0, 600)}
                          {fileText.length > 600 ? '…' : ''}
                        </p>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="ai-quiz-file-instructions"
                        className="mb-1.5 block text-xs font-semibold sc-ink"
                      >
                        Additional Instructions (optional)
                      </label>
                      <input
                        id="ai-quiz-file-instructions"
                        type="text"
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        placeholder="e.g. Make comprehension questions for this chapter..."
                        className="field-control min-h-10 w-full rounded-xl px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* CEFR Level */}
              <div>
                <span className="mb-2 block text-xs font-semibold sc-ink">CEFR Level</span>
                <div className="flex flex-wrap gap-2">
                  {CEFR_LEVELS.map((level) => {
                    const active = cefrLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setCefrLevel(level)}
                        aria-pressed={active}
                        className={`min-h-9 rounded-full border px-4 py-1.5 text-xs font-bold cursor-pointer ${
                          active
                            ? 'border-transparent bg-brand-gradient text-white shadow-sm'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface)] sc-muted hover:sc-ink'
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Skill focus + count */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ai-skill-focus"
                    className="mb-1.5 block text-xs font-semibold sc-ink"
                  >
                    Skill Focus
                  </label>
                  <select
                    id="ai-skill-focus"
                    value={skillFocus}
                    onChange={(event) => setSkillFocus(event.target.value as AiSkillFocus)}
                    className="field-control field-select min-h-10 w-full rounded-xl px-3.5 py-2 text-sm"
                  >
                    {SKILL_FOCUS_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ai-question-count"
                    className="mb-1.5 block text-xs font-semibold sc-ink"
                  >
                    Question Count (1–20)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="ai-question-count"
                      type="number"
                      min={1}
                      max={20}
                      value={questionCount}
                      onChange={(event) =>
                        setQuestionCount(clampQuestionCount(Number(event.target.value)))
                      }
                      className="field-control min-h-10 w-20 rounded-xl px-3 py-2 text-sm font-semibold text-center"
                    />
                    {QUESTION_COUNT_PRESETS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setQuestionCount(count)}
                        className={`min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          questionCount === count
                            ? 'border-[var(--sc-complement)] bg-[var(--sc-complement-soft)] text-[var(--sc-complement-ink)]'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface)] sc-muted hover:sc-ink'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Question types */}
              <div>
                <span className="mb-2 block text-xs font-semibold sc-ink">Question Types</span>
                <div className="flex flex-wrap gap-2">
                  {TYPE_CHIPS.map((chip) => {
                    const active = selectedTypes.includes(chip.type);
                    return (
                      <button
                        key={chip.type}
                        type="button"
                        title={chip.hint}
                        onClick={() => toggleType(chip.type)}
                        aria-pressed={active}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          active
                            ? 'border-[var(--sc-complement)] bg-[var(--sc-complement-soft)] text-[var(--sc-complement-ink)]'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface)] sc-muted hover:sc-ink'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" strokeWidth={3} />}
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                {selectedTypes.length === 0 && (
                  <p className="mt-1.5 text-[11px] text-[var(--sc-accent)]">
                    Select at least one question type.
                  </p>
                )}
              </div>

              {/* Language */}
              <div>
                <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold sc-ink">
                  <Languages className="h-3.5 w-3.5" />
                  Language
                </span>
                <div className="inline-flex rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-1">
                  {LANGUAGE_OPTIONS.map((option) => {
                    const active = languageMode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        lang={option.value === 'my' ? 'my' : undefined}
                        onClick={() => setLanguageMode(option.value)}
                        aria-pressed={active}
                        className={`min-h-9 rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-brand-gradient text-white shadow-sm'
                            : 'sc-muted hover:sc-ink'
                        } ${option.value === 'my' ? 'font-my' : ''}`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reading passage */}
              <div className="sc-panel-soft rounded-2xl p-4 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePassage}
                    onChange={(event) => setIncludePassage(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-semibold sc-ink">
                      <BookOpen className="h-4 w-4" />
                      Include a Reading Passage
                    </span>
                    <span className="mt-0.5 block text-xs sc-muted">
                      Generates or cleans a reading passage and attaches it as its own section with
                      the questions.
                    </span>
                  </span>
                </label>
                {includePassage && (
                  <label className="ml-7 flex items-start gap-2.5 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sideBySideReading}
                      onChange={(event) => setSideBySideReading(event.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded"
                    />
                    <span>
                      <span className="flex items-center gap-1.5 text-xs font-semibold sc-ink">
                        <Columns2 className="h-3.5 w-3.5" />
                        Side-by-side reading view
                      </span>
                      <span className="mt-0.5 block text-[11px] sc-muted">
                        Place the passage beside its questions on large screens.
                      </span>
                    </span>
                  </label>
                )}
              </div>

              {generationMode === 'copy' && (
                <div className="space-y-3">
                  <div className="flex items-start gap-2 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)] px-4 py-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-[11px] font-bold text-white">
                      1
                    </span>
                    <div className="min-w-0 flex-1 space-y-3">
                      <div>
                        <h3 className="text-sm font-bold sc-ink">Copy AI Prompt</h3>
                        <p className="mt-0.5 text-xs sc-muted">
                          100% free — copies a ready-to-paste prompt with all the settings above.
                          Paste it into any free AI chat; no API key needed.
                        </p>
                      </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={parsingJson}
                        onClick={() => void copyAiPrompt()}
                        className="btn-brand inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                        Copy AI Prompt
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPromptPreview((prev) => !prev)}
                        aria-expanded={showPromptPreview}
                        className="btn-secondary inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        {showPromptPreview ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                        {showPromptPreview ? 'Hide' : 'Preview'} Prompt
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] sc-muted">
                      <span className="font-semibold">Open free chat:</span>
                      {AI_CHAT_LINKS.map((link) => (
                        <a
                          key={link.label}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)] px-3 py-1.5 font-semibold sc-ink hover:border-[var(--sc-primary)]"
                        >
                          {link.label}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                    {showPromptPreview && (
                      <textarea
                        readOnly
                        rows={9}
                        value={promptPreview}
                        aria-label="Generated AI prompt preview"
                        className="field-control w-full rounded-xl px-3 py-2.5 font-mono text-[11px] leading-relaxed"
                      />
                    )}
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)] px-4 py-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-[11px] font-bold text-white">
                      2
                    </span>
                    <div>
                      <h3 className="text-sm font-bold sc-ink">Ask the free AI chat</h3>
                      <p className="mt-0.5 text-xs sc-muted">
                        Paste the prompt into ChatGPT, Gemini, or Claude, send it, then copy the
                        full JSON reply it gives you.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)] px-4 py-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-[11px] font-bold text-white">
                      3
                    </span>
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div>
                        <h3 className="text-sm font-bold sc-ink">Paste AI JSON & Preview</h3>
                        <p className="mt-0.5 text-xs sc-muted">
                          Paste the AI reply below (or upload its .json / .txt file), then parse
                          it into editable questions.
                        </p>
                      </div>
                      <div>
                        <label
                          htmlFor="ai-paste-json"
                          className="mb-1 block text-[11px] font-semibold sc-ink"
                        >
                          Paste AI JSON
                        </label>
                        <textarea
                          id="ai-paste-json"
                          rows={6}
                          value={pastedJson}
                          onChange={(event) => setPastedJson(event.target.value)}
                          placeholder='Paste the AI reply here, e.g. {"questions": [ ... ]}'
                          className="field-control w-full rounded-xl px-3.5 py-2.5 font-mono text-xs leading-relaxed"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={parsingJson || !pastedJson.trim()}
                          onClick={parsePastedReply}
                          className="btn-brand inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {parsingJson ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          Parse & Preview
                        </button>
                        <input
                          ref={jsonFileInputRef}
                          type="file"
                          accept=".json,.txt,application/json,text/plain"
                          onChange={(event) => void handleJsonFileInput(event)}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={parsingJson}
                          onClick={() => jsonFileInputRef.current?.click()}
                          className="btn-secondary inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Upload .json / .txt
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {generationMode === 'server' && generating && (
                <div
                  role="status"
                  className="flex items-center gap-2.5 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-4 py-3 text-xs sc-muted"
                >
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--sc-primary)]" />
                  Generating {questionCount} question{questionCount === 1 ? '' : 's'} at CEFR{' '}
                  {cefrLevel}. This usually takes 10–30 seconds...
                </div>
              )}
            </div>
          )}

          {step === 'preview' && result && (
            <div className="space-y-4">
              {generating && (
                <div
                  role="status"
                  className="flex items-center gap-2.5 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-4 py-3 text-xs sc-muted"
                >
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--sc-primary)]" />
                  Regenerating your questions...
                </div>
              )}

              {/* Passage editor */}
              {includePassage && (
                <div className="sc-panel-soft rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider sc-muted">
                      <BookOpen className="h-3.5 w-3.5" />
                      Reading Passage Section
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold sc-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sideBySideReading}
                        onChange={(event) => setSideBySideReading(event.target.checked)}
                        className="h-3.5 w-3.5 rounded"
                      />
                      <Columns2 className="h-3.5 w-3.5" />
                      Side-by-side
                    </label>
                  </div>
                  <input
                    type="text"
                    value={result.passageTitle ?? ''}
                    onChange={(event) =>
                      setResult((prev) =>
                        prev ? { ...prev, passageTitle: event.target.value } : prev
                      )
                    }
                    placeholder="Passage title..."
                    className="field-control min-h-10 w-full rounded-xl px-3.5 py-2 text-sm font-semibold"
                  />
                  <textarea
                    rows={7}
                    value={result.passageText ?? ''}
                    onChange={(event) =>
                      setResult((prev) =>
                        prev ? { ...prev, passageText: event.target.value } : prev
                      )
                    }
                    placeholder="The generated reading passage will appear here..."
                    className="field-control w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
                  />
                  {!result.passageText?.trim() && (
                    <p className="text-[11px] text-[var(--sc-quiz-ink)]">
                      No passage was returned. Paste one above to attach a passage section, or turn
                      off “Include a Reading Passage” in settings.
                    </p>
                  )}
                </div>
              )}

              {/* Preview list */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sc-muted">
                    {result.questions.length} generated · {selectedCount} selected for insertion
                  </p>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() =>
                      setSelectedIds(
                        selectedCount === result.questions.length
                          ? new Set()
                          : new Set(result.questions.map((question) => question.id))
                      )
                    }
                    className="text-[11px] font-semibold text-[var(--sc-primary)] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {selectedCount === result.questions.length ? 'Deselect all' : 'Select all'}
                  </button>
                </div>

                {result.questions.map((question, index) => {
                  const selected = selectedIds.has(question.id);
                  return (
                    <div
                      key={question.id}
                      className={`sc-panel rounded-2xl p-4 space-y-3 ${
                        selected ? '' : 'opacity-70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold sc-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleSelected(question.id)}
                              className="h-4 w-4 rounded"
                            />
                            Q{index + 1}
                          </label>
                          <span className="rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)] px-2.5 py-1 text-[11px] font-semibold sc-muted">
                            {QUESTION_TYPE_LABELS[question.type]}
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-[11px] sc-muted">
                            Skill
                            <select
                              value={question.skill}
                              onChange={(event) =>
                                updateQuestion(question.id, (current) => ({
                                  ...current,
                                  skill: event.target.value as SkillTag,
                                }))
                              }
                              aria-label="Question skill"
                              className="field-control field-select min-h-8 rounded-lg px-2 py-1 text-[11px] font-semibold"
                            >
                              {ALL_SKILLS.map((skill) => (
                                <option key={skill} value={skill}>
                                  {SKILL_LABELS[skill]}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="inline-flex items-center gap-1 text-[11px] sc-muted">
                            Pts
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={question.points}
                              onChange={(event) =>
                                updateQuestion(question.id, (current) => ({
                                  ...current,
                                  points: Math.max(
                                    1,
                                    Math.min(100, Number(event.target.value) || 1)
                                  ),
                                }))
                              }
                              aria-label="Question points"
                              className="field-control w-14 rounded-lg px-2 py-1 text-center text-[11px] font-semibold"
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteQuestion(question.id)}
                          className="sc-icon-btn sc-icon-btn-danger rounded-lg p-2"
                          title="Delete question"
                          aria-label="Delete generated question"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        value={question.prompt}
                        onChange={(event) =>
                          updateQuestion(question.id, (current) => ({
                            ...current,
                            prompt: event.target.value,
                          }))
                        }
                        placeholder="Question prompt..."
                        className="field-control w-full rounded-xl px-3.5 py-2 text-sm"
                      />
                      {(languageMode !== 'en' || question.promptMy) && (
                        <textarea
                          rows={2}
                          lang="my"
                          value={question.promptMy ?? ''}
                          onChange={(event) =>
                            updateQuestion(question.id, (current) => ({
                              ...current,
                              promptMy: event.target.value,
                            }))
                          }
                          placeholder="မြန်မာဘာသာပြန် မေးခွန်း..."
                          className="font-my field-control w-full rounded-xl px-3.5 py-2 text-sm"
                        />
                      )}

                      <div className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3 py-2 text-[11px] sc-muted">
                        <span className="font-bold uppercase tracking-wider">Answer key: </span>
                        <span className="font-semibold sc-ink">
                          {getCorrectAnswerDisplay(question)}
                        </span>
                      </div>

                      {renderAnswerEditor(question)}

                      {(question.hint || question.explanation) && (
                        <div className="space-y-1 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3 py-2 text-[11px] sc-muted">
                          {question.hint && (
                            <p>
                              <span className="font-semibold sc-ink">Hint: </span>
                              {question.hint}
                            </p>
                          )}
                          {question.explanation && (
                            <p>
                              <span className="font-semibold sc-ink">Explanation: </span>
                              {question.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 border-t border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-5 py-4 sm:px-6">
          {step === 'configure' ? (
            generationMode === 'copy' ? (
              <>
                <button
                  type="button"
                  disabled={generating || extracting}
                  onClick={onClose}
                  className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={parsingJson}
                    onClick={() => void copyAiPrompt()}
                    className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                    Copy AI Prompt
                  </button>
                  <button
                    type="button"
                    disabled={parsingJson || !pastedJson.trim()}
                    onClick={parsePastedReply}
                    className="btn-brand inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {parsingJson ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Parse & Preview
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={generating || extracting}
                  onClick={onClose}
                  className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={generating || extracting}
                  onClick={() => void runGeneration('configure')}
                  className="btn-brand inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-semibold cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {generating ? 'Generating...' : 'Generate Quiz'}
                </button>
              </>
            )
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => {
                    setError(null);
                    setStep('configure');
                  }}
                  className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Settings
                </button>
                <button
                  type="button"
                  disabled={generating || extracting}
                  onClick={() => {
                    if (generationMode === 'copy') {
                      setError(null);
                      setStep('configure');
                      return;
                    }
                    void runGeneration('preview');
                  }}
                  className="btn-secondary inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {generationMode === 'copy' ? (
                    <ArrowLeft className="h-4 w-4" />
                  ) : generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  {generationMode === 'copy' ? 'Paste New Reply' : 'Regenerate'}
                </button>
              </div>
              <button
                type="button"
                disabled={generating || selectedCount === 0}
                onClick={handleInsert}
                className="btn-brand inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-6 py-2 text-sm font-semibold cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Insert into Test ({selectedCount})
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
