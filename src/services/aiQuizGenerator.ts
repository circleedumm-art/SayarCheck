import type {
  MatchingPair,
  Question,
  QuestionOption,
  QuestionType,
  SequenceItem,
  SkillTag,
} from '../types/sayarcheck.ts';
import { QUESTION_TYPE_LABELS } from '../types/sayarcheck.ts';
import { generateId } from '../utils/grading.ts';
import { stripUndefinedProperties } from '../utils/examAssignments.ts';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type AiSkillFocus = 'mixed' | 'grammar' | 'vocabulary' | 'reading' | 'listening';
export type AiSourceMode = 'prompt' | 'text' | 'file';
export type AiLanguageMode = 'en' | 'my' | 'both';

export interface GenerateQuizRequest {
  sourceMode: AiSourceMode;
  prompt: string;
  sourceText?: string;
  cefrLevel: CefrLevel;
  skillFocus: AiSkillFocus;
  questionCount: number;
  questionTypes: QuestionType[];
  languageMode: AiLanguageMode;
  includePassage?: boolean;
}

export interface GeneratedQuiz {
  questions: Question[];
  passageTitle?: string;
  passageText?: string;
}

export interface NormalizeGeneratedQuizOptions {
  languageMode?: AiLanguageMode;
  allowedTypes?: QuestionType[];
  defaultSkill?: SkillTag;
}

export type AiQuizErrorCode =
  | 'BAD_REQUEST'
  | 'MISSING_API_KEY'
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'INVALID_TOKEN'
  | 'RATE_LIMITED'
  | 'GEMINI_ERROR'
  | 'INVALID_RESPONSE'
  | 'EMPTY_RESULT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export class AiQuizError extends Error {
  code: AiQuizErrorCode;
  status?: number;

  constructor(message: string, code: AiQuizErrorCode = 'UNKNOWN', status?: number) {
    super(message);
    this.name = 'AiQuizError';
    this.code = code;
    this.status = status;
  }
}

const VALID_QUESTION_TYPES: QuestionType[] = [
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

const VALID_SKILLS: SkillTag[] = [
  'reading',
  'listening',
  'grammar',
  'vocabulary',
  'speaking',
  'writing',
];

const TYPE_ALIASES: Record<string, QuestionType> = {
  mcq: 'mcq_single',
  mcq_single: 'mcq_single',
  multiple_choice: 'mcq_single',
  multiple_choice_single: 'mcq_single',
  single_choice: 'mcq_single',
  mcq_multi: 'mcq_multi',
  multiple_choice_multiple: 'mcq_multi',
  multiple_select: 'mcq_multi',
  multi_select: 'mcq_multi',
  short_answer: 'short_answer',
  short: 'short_answer',
  dropdown: 'dropdown',
  inline_select: 'dropdown',
  long_answer: 'long_answer',
  essay: 'long_answer',
  true_false_ng: 'true_false_ng',
  true_false: 'true_false_ng',
  tfng: 'true_false_ng',
  true_false_not_given: 'true_false_ng',
  matching: 'matching',
  matching_pairs: 'matching',
  match: 'matching',
  reordering: 'reordering',
  sequence: 'reordering',
  ordering: 'reordering',
  word_bank: 'word_bank',
  wordbank: 'word_bank',
  fill_blanks: 'word_bank',
  gap_fill: 'word_bank',
  audio_response: 'audio_response',
  speaking: 'audio_response',
};

type RawRecord = Record<string, unknown>;

function isRecord(value: unknown): value is RawRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return '';
}

function normalizeForMatch(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeQuestionType(value: unknown): QuestionType | null {
  const raw = asString(value).toLowerCase().replace(/[\s-]+/g, '_');
  if (!raw) return null;
  if (VALID_QUESTION_TYPES.includes(raw as QuestionType)) return raw as QuestionType;
  return TYPE_ALIASES[raw] ?? null;
}

function inferQuestionType(raw: RawRecord): QuestionType | null {
  const explicit = normalizeQuestionType(raw.type ?? raw.questionType ?? raw.question_type);
  if (explicit) return explicit;
  if (Array.isArray(raw.pairs)) return 'matching';
  if (Array.isArray(raw.sequenceItems) || Array.isArray(raw.items)) return 'reordering';
  if (raw.sentenceTemplate || raw.sentence_template) return 'word_bank';
  if (Array.isArray(raw.options) || Array.isArray(raw.choices)) return 'mcq_single';
  if (raw.correctAnswers || raw.correctAnswer) return 'short_answer';
  return null;
}

function normalizeSkill(value: unknown, fallback: SkillTag): SkillTag {
  const raw = asString(value).toLowerCase();
  return VALID_SKILLS.includes(raw as SkillTag) ? (raw as SkillTag) : fallback;
}

function splitDelimitedList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(asString).filter(Boolean);
  const raw = asString(value);
  if (!raw) return [];
  return raw
    .split(/[,;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getRawAnswers(raw: RawRecord): unknown[] {
  const out: unknown[] = [];
  const candidates = [
    raw.correctAnswers,
    raw.correct_answers,
    raw.correctAnswer,
    raw.correct_answer,
    raw.answer,
    raw.answers,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      out.push(...candidate);
    } else if (candidate !== undefined && candidate !== null && candidate !== '') {
      out.push(candidate);
    }
  }
  return out;
}

function defaultPointsForType(type: QuestionType): number {
  switch (type) {
    case 'mcq_multi':
      return 3;
    case 'matching':
      return 4;
    case 'reordering':
      return 3;
    case 'word_bank':
      return 4;
    case 'long_answer':
      return 10;
    case 'audio_response':
      return 5;
    default:
      return 2;
  }
}

function normalizePoints(value: unknown, type: QuestionType): number {
  const num = typeof value === 'number' ? value : Number(asString(value));
  if (!Number.isFinite(num) || num <= 0) return defaultPointsForType(type);
  return Math.max(1, Math.min(100, Math.round(num)));
}

function normalizeTfngValue(value: string): 'true' | 'false' | 'not_given' {
  const cleaned = value.trim().toLowerCase().replace(/[\s-]+/g, '_').replace(/[^a-z_]/g, '');
  if (cleaned === 'true' || cleaned === 't' || cleaned === 'yes') return 'true';
  if (cleaned === 'false' || cleaned === 'f' || cleaned === 'no') return 'false';
  if (cleaned.includes('not') || cleaned === 'ng' || cleaned === 'n' || cleaned.includes('given')) {
    return 'not_given';
  }
  return 'true';
}

function normalizeTextMyFields(question: Question, languageMode?: AiLanguageMode): Question {
  if (!languageMode) return question;
  if (languageMode === 'en') {
    const copy: Question = { ...question };
    delete copy.promptMy;
    delete copy.placeholderMy;
    delete copy.hintMy;
    delete copy.explanationMy;
    delete copy.sentenceTemplateMy;
    if (copy.options) {
      copy.options = copy.options.map((option) => {
        const clean: QuestionOption = { id: option.id, text: option.text };
        return clean;
      });
    }
    if (copy.pairs) {
      copy.pairs = copy.pairs.map((pair) => ({
        id: pair.id,
        left: pair.left,
        right: pair.right,
      }));
    }
    if (copy.sequenceItems) {
      copy.sequenceItems = copy.sequenceItems.map((item) => ({
        id: item.id,
        text: item.text,
      }));
    }
    return copy;
  }

  // For Burmese mode ensure every bilingual mirror field is populated so
  // switching the portal language never reveals a blank prompt/option.
  const copy: Question = { ...question };
  if (!copy.promptMy && copy.prompt) copy.promptMy = copy.prompt;
  if (!copy.hintMy && copy.hint) copy.hintMy = copy.hint;
  if (!copy.explanationMy && copy.explanation) copy.explanationMy = copy.explanation;
  if (!copy.placeholderMy && copy.placeholder) copy.placeholderMy = copy.placeholder;
  if (!copy.sentenceTemplateMy && copy.sentenceTemplate) {
    copy.sentenceTemplateMy = copy.sentenceTemplate;
  }
  if (copy.options) {
    copy.options = copy.options.map((option) => ({
      ...option,
      ...(option.textMy ? {} : { textMy: option.text }),
    }));
  }
  if (copy.pairs) {
    copy.pairs = copy.pairs.map((pair) => ({
      ...pair,
      ...(pair.leftMy ? {} : { leftMy: pair.left }),
      ...(pair.rightMy ? {} : { rightMy: pair.right }),
    }));
  }
  if (copy.sequenceItems) {
    copy.sequenceItems = copy.sequenceItems.map((item) => ({
      ...item,
      ...(item.textMy ? {} : { textMy: item.text }),
    }));
  }
  return copy;
}

function normalizeChoiceQuestion(
  raw: RawRecord,
  type: 'mcq_single' | 'mcq_multi' | 'dropdown',
  base: Question
): Question | null {
  const rawOptions = Array.isArray(raw.options)
    ? raw.options
    : Array.isArray(raw.choices)
    ? raw.choices
    : [];

  const entries = rawOptions
    .map((item, index) => {
      if (typeof item === 'string') {
        return { rawId: `option_${index + 1}`, text: item.trim(), textMy: '', index };
      }
      if (!isRecord(item)) return null;
      const text = asString(item.text ?? item.label ?? item.value ?? item.content);
      const textMy = asString(item.textMy ?? item.text_my);
      const rawId = asString(item.id ?? item.key ?? item.value);
      return { rawId, text, textMy, index };
    })
    .filter((entry): entry is { rawId: string; text: string; textMy: string; index: number } =>
      Boolean(entry && entry.text)
    );

  const options: QuestionOption[] = entries.map((entry) =>
    stripUndefinedProperties<QuestionOption>({
      id: generateId('opt'),
      text: entry.text,
      ...(entry.textMy ? { textMy: entry.textMy } : {}),
    })
  );

  const rawAnswerTexts = getRawAnswers(raw).map(asString).filter(Boolean);

  // Ensure a usable set of choices even if the model returned too few.
  if (options.length < 2) {
    for (const text of rawAnswerTexts) {
      if (options.some((option) => normalizeForMatch(option.text) === normalizeForMatch(text))) {
        continue;
      }
      options.push({ id: generateId('opt'), text });
      if (options.length >= 2) break;
    }
  }
  if (options.length < 2) {
    options.push({ id: generateId('opt'), text: 'None of the above' });
  }
  if (options.length < 2) {
    options.push({ id: generateId('opt'), text: 'All of the above' });
  }

  const lookup = new Map<string, string>();
  entries.forEach((entry, index) => {
    const option = options[index];
    if (!option) return;
    if (entry.rawId) {
      lookup.set(entry.rawId, option.id);
      lookup.set(entry.rawId.toLowerCase(), option.id);
    }
    lookup.set(normalizeForMatch(entry.text), option.id);
  });
  options.forEach((option) => {
    lookup.set(normalizeForMatch(option.text), option.id);
  });

  const resolveToken = (token: string): string | null => {
    const trimmed = token.trim();
    if (!trimmed) return null;
    const direct = lookup.get(trimmed) ?? lookup.get(trimmed.toLowerCase());
    if (direct) return direct;

    const normalized = normalizeForMatch(trimmed);
    const normalizedMatch = lookup.get(normalized);
    if (normalizedMatch) return normalizedMatch;

    const leadingLetter = /^([A-Ha-h])[.)\s:-]/.exec(trimmed);
    const letter = /^[A-Ha-h]$/.test(trimmed)
      ? trimmed.toUpperCase()
      : leadingLetter
      ? leadingLetter[1].toUpperCase()
      : '';
    if (letter) {
      const index = letter.charCodeAt(0) - 65;
      if (index >= 0 && index < options.length) return options[index].id;
    }

    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (num >= 1 && num <= options.length) return options[num - 1].id;
      if (num >= 0 && num < options.length) return options[num].id;
    }

    const fuzzy = options.find((option) => {
      const optionNorm = normalizeForMatch(option.text);
      return optionNorm.includes(normalized) || normalized.includes(optionNorm);
    });
    if (fuzzy) return fuzzy.id;

    // If the answer is free text that isn't among the options, keep it valid
    // by appending it as an option instead of silently dropping the answer key.
    if (trimmed.length <= 180 && !/^\d+$/.test(trimmed)) {
      const added: QuestionOption = { id: generateId('opt'), text: trimmed };
      options.push(added);
      lookup.set(normalized, added.id);
      return added.id;
    }
    return null;
  };

  const answerTokens: string[] = [];
  for (const rawAnswer of getRawAnswers(raw)) {
    const text = asString(rawAnswer);
    if (!text) continue;
    if (type === 'mcq_multi' && /[,;]/.test(text)) {
      answerTokens.push(
        ...text
          .split(/[,;]/)
          .map((part) => part.trim())
          .filter(Boolean)
      );
    } else {
      answerTokens.push(text);
    }
  }

  const resolvedIds = Array.from(
    new Set(answerTokens.map(resolveToken).filter((id): id is string => Boolean(id)))
  );

  let correctAnswers: string[];
  if (type === 'mcq_multi') {
    correctAnswers = resolvedIds.length > 0 ? resolvedIds : [options[0].id];
  } else {
    correctAnswers = [resolvedIds[0] ?? options[0].id];
  }

  return stripUndefinedProperties<Question>({
    ...base,
    type,
    options,
    correctAnswers,
  });
}

function normalizeMatchingQuestion(
  raw: RawRecord,
  base: Question,
  languageMode?: AiLanguageMode
): Question | null {
  const rawPairs = Array.isArray(raw.pairs)
    ? raw.pairs
    : Array.isArray(raw.matches)
    ? raw.matches
    : [];

  const pairs: MatchingPair[] = [];
  for (const item of rawPairs) {
    if (Array.isArray(item) && item.length >= 2) {
      const left = asString(item[0]);
      const right = asString(item[1]);
      if (left && right) pairs.push({ id: generateId('pair'), left, right });
      continue;
    }
    if (!isRecord(item)) continue;
    const left = asString(item.left ?? item.leftItem ?? item.term ?? item.prompt ?? item.a);
    const right = asString(
      item.right ?? item.rightItem ?? item.match ?? item.definition ?? item.answer ?? item.b
    );
    if (!left || !right) continue;
    const leftMy = asString(item.leftMy ?? item.left_my);
    const rightMy = asString(item.rightMy ?? item.right_my);
    pairs.push(
      stripUndefinedProperties<MatchingPair>({
        id: generateId('pair'),
        left,
        right,
        ...(leftMy ? { leftMy } : {}),
        ...(rightMy ? { rightMy } : {}),
      })
    );
  }

  if (pairs.length < 2) return null;
  return stripUndefinedProperties<Question>({
    ...base,
    ...(languageMode === 'my'
      ? {
          pairs: pairs.map((pair) => ({
            ...pair,
            ...(pair.leftMy ? {} : { leftMy: pair.left }),
            ...(pair.rightMy ? {} : { rightMy: pair.right }),
          })),
        }
      : { pairs }),
  });
}

function normalizeReorderingQuestion(
  raw: RawRecord,
  base: Question,
  languageMode?: AiLanguageMode
): Question | null {
  const rawItems = Array.isArray(raw.sequenceItems)
    ? raw.sequenceItems
    : Array.isArray(raw.items)
    ? raw.items
    : Array.isArray(raw.sequence)
    ? raw.sequence
    : [];

  const items: SequenceItem[] = [];
  for (const item of rawItems) {
    if (typeof item === 'string') {
      const text = item.trim();
      if (text) items.push({ id: generateId('seq'), text });
      continue;
    }
    if (!isRecord(item)) continue;
    const text = asString(item.text ?? item.content ?? item.value);
    if (!text) continue;
    const textMy = asString(item.textMy ?? item.text_my);
    items.push(
      stripUndefinedProperties<SequenceItem>({
        id: generateId('seq'),
        text,
        ...(textMy ? { textMy } : {}),
      })
    );
  }

  if (items.length < 2) return null;
  return stripUndefinedProperties<Question>({
    ...base,
    ...(languageMode === 'my'
      ? {
          sequenceItems: items.map((item) => ({
            ...item,
            ...(item.textMy ? {} : { textMy: item.text }),
          })),
        }
      : { sequenceItems: items }),
  });
}

function normalizeWordBankQuestion(raw: RawRecord, base: Question): Question | null {
  const template =
    asString(raw.sentenceTemplate ?? raw.sentence_template ?? raw.template) ||
    (base.prompt.includes('___') ? base.prompt : '');
  if (!template || !/___+/.test(template)) return null;

  const correctAnswers = getRawAnswers(raw).map(asString).filter(Boolean);
  if (correctAnswers.length === 0) return null;

  const rawBank = Array.isArray(raw.wordBank)
    ? raw.wordBank
    : Array.isArray(raw.word_bank)
    ? raw.word_bank
    : Array.isArray(raw.bank)
    ? raw.bank
    : [];
  const wordBank = rawBank.map(asString).filter(Boolean);
  if (wordBank.length === 0) wordBank.push(...correctAnswers);

  // Guarantee every correct answer appears in the bank at least once.
  const seen = new Set(wordBank.map(normalizeForMatch));
  for (const answer of correctAnswers) {
    const key = normalizeForMatch(answer);
    if (!seen.has(key)) {
      seen.add(key);
      wordBank.push(answer);
    }
  }

  const sentenceTemplateMy = asString(raw.sentenceTemplateMy ?? raw.sentence_template_my);
  return stripUndefinedProperties<Question>({
    ...base,
    type: 'word_bank',
    sentenceTemplate: template,
    ...(sentenceTemplateMy ? { sentenceTemplateMy } : {}),
    wordBank,
    correctAnswers,
  });
}

function normalizeGeneratedQuestion(
  rawValue: unknown,
  options: NormalizeGeneratedQuizOptions
): Question | null {
  if (!isRecord(rawValue)) return null;

  const type = inferQuestionType(rawValue);
  if (!type) return null;

  if (options.allowedTypes && options.allowedTypes.length > 0) {
    const allowed = new Set(
      options.allowedTypes
        .map((item) => normalizeQuestionType(item))
        .filter((item): item is QuestionType => Boolean(item))
    );
    if (allowed.size > 0 && !allowed.has(type)) return null;
  }

  let prompt = asString(
    rawValue.prompt ?? rawValue.question ?? rawValue.stem ?? rawValue.text
  );
  if (!prompt) prompt = asString(rawValue.promptMy ?? rawValue.prompt_my);

  const promptMy = asString(rawValue.promptMy ?? rawValue.prompt_my);
  const hint = asString(rawValue.hint ?? rawValue.hintText ?? rawValue.hint_text);
  const hintMy = asString(rawValue.hintMy ?? rawValue.hint_my);
  const explanation = asString(
    rawValue.explanation ?? rawValue.rationale ?? rawValue.reason
  );
  const explanationMy = asString(rawValue.explanationMy ?? rawValue.explanation_my);
  const skillFallback: SkillTag =
    options.defaultSkill ??
    (type === 'true_false_ng'
      ? 'reading'
      : type === 'word_bank' || type === 'reordering'
      ? 'grammar'
      : type === 'matching'
      ? 'vocabulary'
      : 'reading');

  const base: Question = stripUndefinedProperties<Question>({
    id: generateId('q'),
    type,
    skill: normalizeSkill(rawValue.skill ?? rawValue.skillTag ?? rawValue.skill_tag, skillFallback),
    prompt,
    ...(promptMy ? { promptMy } : {}),
    points: normalizePoints(rawValue.points ?? rawValue.score, type),
    ...(hint ? { hint } : {}),
    ...(hintMy ? { hintMy } : {}),
    ...(explanation ? { explanation } : {}),
    ...(explanationMy ? { explanationMy } : {}),
  });

  let normalized: Question | null = null;

  if (type === 'mcq_single' || type === 'mcq_multi' || type === 'dropdown') {
    if (!base.prompt) return null;
    normalized = normalizeChoiceQuestion(rawValue, type, base);
  } else if (type === 'true_false_ng') {
    if (!base.prompt) return null;
    const rawAnswer = getRawAnswers(rawValue)[0];
    const correct = normalizeTfngValue(asString(rawAnswer));
    normalized = stripUndefinedProperties<Question>({
      ...base,
      type: 'true_false_ng',
      correctAnswers: [correct],
    });
  } else if (type === 'short_answer') {
    if (!base.prompt) return null;
    const answers = getRawAnswers(rawValue).map(asString).filter(Boolean);
    if (answers.length === 0) return null;
    const primary = answers[0];
    const variantSource =
      rawValue.acceptedVariants ??
      rawValue.accepted_variants ??
      rawValue.alternatives ??
      rawValue.acceptedAnswers;
    const variants = splitDelimitedList(variantSource).filter((variant) => {
      const key = normalizeForMatch(variant);
      return key && key !== normalizeForMatch(primary);
    });
    const uniqueVariants = Array.from(
      new Map(variants.map((variant) => [normalizeForMatch(variant), variant])).values()
    );
    const placeholder = asString(rawValue.placeholder);
    const placeholderMy = asString(rawValue.placeholderMy ?? rawValue.placeholder_my);
    normalized = stripUndefinedProperties<Question>({
      ...base,
      type: 'short_answer',
      correctAnswers: [primary],
      ...(uniqueVariants.length > 0 ? { acceptedVariants: uniqueVariants } : {}),
      ...(placeholder ? { placeholder } : {}),
      ...(placeholderMy ? { placeholderMy } : {}),
    });
  } else if (type === 'long_answer') {
    if (!base.prompt) return null;
    const minWordsRaw = Number(rawValue.minWords ?? rawValue.min_words);
    const maxWordsRaw = Number(rawValue.maxWords ?? rawValue.max_words);
    const placeholder = asString(rawValue.placeholder);
    const placeholderMy = asString(rawValue.placeholderMy ?? rawValue.placeholder_my);
    normalized = stripUndefinedProperties<Question>({
      ...base,
      type: 'long_answer',
      ...(Number.isFinite(minWordsRaw) && minWordsRaw > 0
        ? { minWords: Math.round(minWordsRaw) }
        : { minWords: 50 }),
      ...(Number.isFinite(maxWordsRaw) && maxWordsRaw > 0
        ? { maxWords: Math.round(maxWordsRaw) }
        : { maxWords: 200 }),
      ...(placeholder ? { placeholder } : { placeholder: 'Write your detailed response here...' }),
      ...(placeholderMy ? { placeholderMy } : {}),
    });
  } else if (type === 'matching') {
    if (!base.prompt) base.prompt = 'Match each item on the left with the correct match on the right.';
    normalized = normalizeMatchingQuestion(rawValue, { ...base, prompt: base.prompt }, options.languageMode);
  } else if (type === 'reordering') {
    if (!base.prompt) base.prompt = 'Put the items in the correct order.';
    normalized = normalizeReorderingQuestion(rawValue, { ...base, prompt: base.prompt }, options.languageMode);
  } else if (type === 'word_bank') {
    const template =
      asString(rawValue.sentenceTemplate ?? rawValue.sentence_template) ||
      (base.prompt.includes('___') ? base.prompt : '');
    if (!base.prompt) base.prompt = template;
    if (!base.prompt) return null;
    normalized = normalizeWordBankQuestion(rawValue, base);
  } else if (type === 'audio_response') {
    if (!base.prompt) return null;
    const prep = Number(rawValue.prepSeconds ?? rawValue.prep_seconds);
    const maxRecord = Number(rawValue.maxRecordSeconds ?? rawValue.max_record_seconds);
    normalized = stripUndefinedProperties<Question>({
      ...base,
      type: 'audio_response',
      prepSeconds: Number.isFinite(prep) && prep >= 0 ? Math.round(prep) : 10,
      maxRecordSeconds: Number.isFinite(maxRecord) && maxRecord >= 10 ? Math.round(maxRecord) : 60,
      allowReRecord:
        typeof rawValue.allowReRecord === 'boolean' ? rawValue.allowReRecord : true,
    });
  }

  if (!normalized) return null;
  return stripUndefinedProperties(normalizeTextMyFields(normalized, options.languageMode));
}

const PROMPT_TYPE_RULES: Record<QuestionType, string> = {
  mcq_single:
    'mcq_single: 3-4 options with unique ids (opt_1, opt_2, ...); correctAnswers contains exactly one option id. Provide plausible distractors.',
  mcq_multi:
    'mcq_multi: 4-5 options with unique ids; correctAnswers contains all correct option ids (2 or more when possible).',
  dropdown:
    'dropdown: prompt uses "___" where the select appears; 3-4 options and one correct option id.',
  true_false_ng:
    'true_false_ng: correctAnswers is exactly ["true"], ["false"], or ["not_given"]; no options.',
  short_answer:
    'short_answer: correctAnswers has one concise canonical answer; acceptedVariants lists valid alternate spellings or phrasings.',
  long_answer:
    'long_answer: include minWords, maxWords, and placeholder; no correctAnswers.',
  matching:
    'matching: pairs has 3-5 objects with unique ids (pair_1, ...), each with left and right; no correctAnswers.',
  reordering:
    'reordering: sequenceItems lists items in the correct order with unique ids (seq_1, ...), each with text.',
  word_bank:
    'word_bank: sentenceTemplate uses "___" for every blank; correctAnswers lists answers in blank order; wordBank includes every correct answer plus 1-3 distractors.',
  audio_response:
    'audio_response: include prepSeconds, maxRecordSeconds, and allowReRecord; no correctAnswers.',
};

const LANGUAGE_INSTRUCTIONS: Record<AiLanguageMode, string> = {
  en: 'Write all student-facing content in clear English. Omit all *My fields.',
  my: 'Write all student-facing content (prompt, options, pairs, template, hints, explanations) in natural Burmese and mirror it into the *My fields.',
  both: 'Write English in the main fields AND accurate, natural Burmese translations in promptMy, options[].textMy, pairs[].leftMy/rightMy, sequenceItems[].textMy, sentenceTemplateMy, hintMy, and explanationMy.',
};

const QUIZ_JSON_SCHEMA = {
  passageTitle: 'string (include only when a reading passage is requested)',
  passageText: 'string (include only when a reading passage is requested)',
  questions: [
    {
      type: VALID_QUESTION_TYPES.join(' | '),
      skill: VALID_SKILLS.join(' | '),
      prompt: 'string',
      promptMy: 'string (Burmese mirror when language mode is my/both)',
      points: 2,
      hint: 'string',
      explanation: 'string',
      options: [{ id: 'opt_1', text: 'string', textMy: 'string (optional Burmese mirror)' }],
      correctAnswers: ['opt_1'],
      acceptedVariants: ['string (short_answer only)'],
      placeholder: 'string (short_answer / long_answer)',
      minWords: 50,
      maxWords: 200,
      pairs: [
        {
          id: 'pair_1',
          left: 'string',
          right: 'string',
          leftMy: 'string (optional Burmese mirror)',
          rightMy: 'string (optional Burmese mirror)',
        },
      ],
      sequenceItems: [{ id: 'seq_1', text: 'string', textMy: 'string (optional Burmese mirror)' }],
      sentenceTemplate: 'string with ___ for each blank (word_bank only)',
      wordBank: ['string (word_bank only)'],
      prepSeconds: 10,
      maxRecordSeconds: 60,
      allowReRecord: true,
    },
  ],
};

const QUIZ_JSON_EXAMPLE = {
  questions: [
    {
      type: 'mcq_single',
      skill: 'vocabulary',
      prompt: 'Which word means a short stay in a place during a journey?',
      promptMy: 'ခရီးစဉ်အတွင်း နေရာတစ်ခုတွင် ခဏရပ်နားခြင်းကို မည်သည့်စကားလုံးက ဆိုလိုသနည်း။',
      points: 2,
      hint: 'It begins with "stop".',
      explanation: 'A stopover is a short stay in a place during a journey.',
      options: [
        { id: 'opt_1', text: 'stopover', textMy: 'ကြားရပ်နားခြင်း' },
        { id: 'opt_2', text: 'departure', textMy: 'ထွက်ခွာခြင်း' },
        { id: 'opt_3', text: 'luggage', textMy: 'ခရီးဆောင်အိတ်' },
      ],
      correctAnswers: ['opt_1'],
    },
  ],
};

/**
 * Builds a self-contained, ready-to-paste quiz-generation prompt for free web
 * chats such as ChatGPT, Gemini, and Claude. The prompt embeds the exact
 * SayarCheck schema so the reply can be pasted straight back into the app.
 */
export function buildQuizGenerationPrompt(config: GenerateQuizRequest): string {
  const sourceText = (config.sourceText ?? '').trim();
  const promptText = config.prompt.trim();
  const types = config.questionTypes.length > 0 ? config.questionTypes : (['mcq_single'] as QuestionType[]);
  const typeLabels = types.map((type) => QUESTION_TYPE_LABELS[type] ?? type);

  const lines: string[] = [
    'You are an expert ESL/EFL assessment writer creating a quiz for SayarCheck, a teacher exam builder.',
    'Create original, accurate, level-appropriate questions from the instructions and settings below.',
    '',
    'QUIZ SETTINGS',
    `- CEFR level: ${config.cefrLevel}`,
    `- Skill focus: ${config.skillFocus}`,
    `- Question count: exactly ${config.questionCount}`,
    `- Allowed question types (use only these exact type values): ${types.join(', ')}`,
    `- Question type names: ${typeLabels.join(', ')}`,
    `- Language mode: ${config.languageMode}`,
    `- Include reading passage: ${config.includePassage ? 'yes' : 'no'}`,
    '',
    'LANGUAGE RULES',
    `- ${LANGUAGE_INSTRUCTIONS[config.languageMode]}`,
    '',
    'QUESTION TYPE RULES',
    ...types.map((type) => `- ${PROMPT_TYPE_RULES[type]}`),
    '',
  ];

  if (config.sourceMode === 'prompt') {
    lines.push('TEACHER PROMPT / INSTRUCTIONS', promptText || '(none provided)', '');
    if (config.includePassage) {
      lines.push(
        'READING PASSAGE INSTRUCTIONS',
        '- Write an original, engaging reading passage at the requested CEFR level.',
        '- Put the passage title in passageTitle and the full passage in passageText.',
        '- Base the questions on this passage and make sure every answer key is clearly supported by it.',
        ''
      );
    } else {
      lines.push(
        'READING PASSAGE INSTRUCTIONS',
        '- Do not include a reading passage; omit passageTitle and passageText.',
        ''
      );
    }
  } else {
    lines.push(
      `SOURCE MATERIAL (${config.sourceMode === 'file' ? 'extracted from uploaded file' : 'pasted text'})`,
      sourceText || '(no source text provided)',
      ''
    );
    if (promptText) {
      lines.push('ADDITIONAL TEACHER INSTRUCTIONS', promptText, '');
    }
    if (config.includePassage) {
      lines.push(
        'READING PASSAGE INSTRUCTIONS',
        '- Clean and lightly format the source material into passageTitle and passageText.',
        '- Make sure the questions are answerable directly from the passage.',
        ''
      );
    } else {
      lines.push(
        'READING PASSAGE INSTRUCTIONS',
        '- Do not include a reading passage; omit passageTitle and passageText.',
        ''
      );
    }
  }

  lines.push(
    'GENERAL REQUIREMENTS',
    `- Generate exactly ${config.questionCount} question${config.questionCount === 1 ? '' : 's'} using only the allowed question types.`,
    '- Distribute the allowed types evenly and include every listed type at least once when the question count allows.',
    config.skillFocus === 'mixed'
      ? '- Tag each question with the most accurate skill from: reading, listening, grammar, vocabulary, speaking, writing.'
      : `- Tag every question with skill "${config.skillFocus}".`,
    '- Every question must include a helpful hint and explanation, sensible integer points (e.g. MCQ/TFNG 2, matching 4, word bank 4, essay 10), and unique ids (q_1, q_2, ...).',
    '- Do not duplicate questions or answer keys.',
    '',
    'EXPECTED JSON SCHEMA (exact field names; omit fields that do not apply to a question type):',
    JSON.stringify(QUIZ_JSON_SCHEMA, null, 2),
    '',
    'ONE-ITEM EXAMPLE (structure only — do not reuse this content):',
    JSON.stringify(QUIZ_JSON_EXAMPLE, null, 2),
    '',
    'STRICT OUTPUT INSTRUCTIONS:',
    '- Return ONLY the raw JSON object, starting with { and ending with }.',
    '- Do NOT use markdown code fences and do NOT add commentary, explanations, or extra prose.',
    '- The entire reply must parse directly as JSON back into SayarCheck.',
    'Return raw JSON only — no commentary, no extra prose.'
  );

  return lines.join('\n');
}

function extractJsonCandidates(text: string): string[] {
  const candidates: string[] = [];
  const addCandidate = (value: string) => {
    const trimmed = value.trim();
    if (trimmed && !candidates.includes(trimmed)) candidates.push(trimmed);
  };

  // 1. Markdown code fences (```json ... ``` or ``` ... ```).
  const fencePattern = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null;
  while ((fenceMatch = fencePattern.exec(text)) !== null) {
    const inside = fenceMatch[1].trim();
    addCandidate(inside);
    addBraceSlices(inside, addCandidate);
  }

  // 2. The raw text as-is.
  addCandidate(text);

  // 3. Extracted object/array slices to survive leading/trailing prose.
  addBraceSlices(text, addCandidate);

  return candidates;
}

function addBraceSlices(value: string, add: (candidate: string) => void): void {
  for (const [open, close] of [
    ['{', '}'],
    ['[', ']'],
  ] as const) {
    const start = value.indexOf(open);
    const end = value.lastIndexOf(close);
    if (start >= 0 && end > start) {
      add(value.slice(start, end + 1));
    }
  }
}

/**
 * Defensively parses a JSON reply copied from a free AI chat, strips fences or
 * surrounding prose, and normalizes it through `normalizeGeneratedQuiz`.
 */
export function parsePastedQuizJson(
  rawText: string,
  options: NormalizeGeneratedQuizOptions = {}
): GeneratedQuiz {
  const text = typeof rawText === 'string' ? rawText.replace(/^\uFEFF/, '').trim() : '';
  if (!text) {
    throw new AiQuizError(
      'Paste the AI JSON reply into the box first.',
      'INVALID_RESPONSE'
    );
  }

  const candidates = extractJsonCandidates(text);
  let parsed: unknown = null;
  let foundQuizJson = false;
  let parsedAnyJson = false;

  const looksLikeQuizPayload = (value: unknown): boolean => {
    if (Array.isArray(value)) return true;
    if (isRecord(value)) {
      if (Array.isArray(value.questions) || Array.isArray(value.items)) return true;
      if (isRecord(value.quiz) && Array.isArray(value.quiz.questions)) return true;
    }
    return false;
  };

  for (const candidate of candidates) {
    try {
      const attempt = JSON.parse(candidate);
      parsedAnyJson = true;
      if (looksLikeQuizPayload(attempt)) {
        parsed = attempt;
        foundQuizJson = true;
        break;
      }
      if (parsed === null) parsed = attempt;
    } catch {
      // Try the next candidate.
    }
  }

  if (!foundQuizJson && !parsedAnyJson) {
    const hasJsonShape = /[{[\]}]/.test(text);
    throw new AiQuizError(
      hasJsonShape
        ? "Couldn't parse the pasted JSON — it looks incomplete or malformed. Copy the full reply and try again."
        : "Couldn't find valid JSON — make sure you copied the full reply.",
      'INVALID_RESPONSE'
    );
  }

  const normalized = normalizeGeneratedQuiz(parsed, options);
  if (normalized.questions.length === 0) {
    throw new AiQuizError(
      "The JSON was valid, but it didn't contain any usable SayarCheck questions. Ask the AI to reply using the exact schema and try again.",
      'EMPTY_RESULT'
    );
  }
  return normalized;
}

/**
 * Normalizes raw Gemini/AI output into strict SayarCheck `Question` objects
 * with fresh unique IDs for every question, option, pair, and sequence item.
 */
export function normalizeGeneratedQuiz(
  rawInput: unknown,
  options: NormalizeGeneratedQuizOptions = {}
): GeneratedQuiz {
  let raw: unknown = rawInput;
  if (typeof raw === 'string') {
    try {
      const cleaned = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      raw = JSON.parse(cleaned);
    } catch {
      raw = null;
    }
  }

  let rawQuestions: unknown[] = [];
  let passageTitle = '';
  let passageText = '';

  if (Array.isArray(raw)) {
    rawQuestions = raw;
  } else if (isRecord(raw)) {
    if (Array.isArray(raw.questions)) rawQuestions = raw.questions;
    else if (Array.isArray(raw.items)) rawQuestions = raw.items;

    passageTitle = asString(raw.passageTitle ?? raw.passage_title ?? raw.title);
    passageText = asString(
      raw.passageText ?? raw.passage_text ?? raw.passage ?? raw.readingPassage
    );
    if (isRecord(raw.quiz)) {
      if (rawQuestions.length === 0 && Array.isArray(raw.quiz.questions)) {
        rawQuestions = raw.quiz.questions;
      }
      if (!passageTitle) {
        passageTitle = asString(raw.quiz.passageTitle ?? raw.quiz.passage_title);
      }
      if (!passageText) {
        passageText = asString(
          raw.quiz.passageText ?? raw.quiz.passage_text ?? raw.quiz.passage
        );
      }
    }
  }

  const questions = rawQuestions
    .map((item) => normalizeGeneratedQuestion(item, options))
    .filter((question): question is Question => Boolean(question))
    .map((question) => stripUndefinedProperties(question));

  const result: GeneratedQuiz = { questions };
  if (passageTitle) result.passageTitle = passageTitle;
  if (passageText) result.passageText = passageText;
  return stripUndefinedProperties(result);
}

async function getFirebaseIdToken(): Promise<string | null> {
  try {
    const firebase = await import('../lib/firebase');
    const auth = firebase.auth;
    if (!firebase.isFirebaseConfigured || !auth) return null;
    const current = auth.currentUser;
    if (!current) return null;
    return await current.getIdToken();
  } catch {
    return null;
  }
}

function messageForStatus(status: number): string {
  if (status === 400) return 'Some quiz settings were invalid. Please review and try again.';
  if (status === 401) {
    return 'Please sign in with your teacher account to generate quizzes with AI.';
  }
  if (status === 403) {
    return 'This server AI generator is limited to approved teacher accounts. Please use Copy Prompt (Free) instead.';
  }
  if (status === 429) {
    return 'The AI service is busy or your quota is temporarily exhausted. Please wait a moment and try again.';
  }
  if (status === 503) return 'The AI service is temporarily unavailable. Please try again shortly.';
  if (status >= 500) return 'The AI service could not finish generating your quiz. Please try again.';
  return 'AI quiz generation failed. Please try again.';
}

/**
 * Thin typed client wrapper around the `/api/generate-quiz` serverless endpoint.
 * The Gemini API key stays server-side; only normalized, freshly-keyed questions
 * are returned to the Test Builder.
 */
export async function generateQuizWithAi(
  request: GenerateQuizRequest
): Promise<GeneratedQuiz> {
  const token = await getFirebaseIdToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120_000);

  let response: Response;
  try {
    response = await fetch('/api/generate-quiz', {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeoutId);
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new AiQuizError(
      aborted
        ? 'The AI request timed out. Please check your connection and try again.'
        : 'Network error: could not reach the AI quiz service. Check your connection and try again.',
      'NETWORK_ERROR'
    );
  }
  clearTimeout(timeoutId);

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const record = isRecord(payload) ? payload : null;
    const message =
      record && typeof record.error === 'string' && record.error.trim()
        ? record.error.trim()
        : messageForStatus(response.status);
    const rawCode = record && typeof record.code === 'string' ? record.code : '';
    const code = (
      [
        'BAD_REQUEST',
        'MISSING_API_KEY',
        'AUTH_REQUIRED',
        'FORBIDDEN',
        'INVALID_TOKEN',
        'RATE_LIMITED',
        'GEMINI_ERROR',
        'INVALID_RESPONSE',
        'EMPTY_RESULT',
        'NETWORK_ERROR',
        'SERVER_ERROR',
      ] as AiQuizErrorCode[]
    ).includes(rawCode as AiQuizErrorCode)
      ? (rawCode as AiQuizErrorCode)
      : response.status === 429
      ? 'RATE_LIMITED'
      : response.status === 403
      ? 'FORBIDDEN'
      : response.status === 401
      ? 'AUTH_REQUIRED'
      : response.status >= 500
      ? 'SERVER_ERROR'
      : 'UNKNOWN';
    throw new AiQuizError(message, code, response.status);
  }

  const normalized = normalizeGeneratedQuiz(payload, {
    languageMode: request.languageMode,
    allowedTypes: request.questionTypes,
    defaultSkill:
      request.skillFocus === 'mixed' ? undefined : (request.skillFocus as SkillTag),
  });

  if (normalized.questions.length === 0) {
    throw new AiQuizError(
      'The AI response did not include any usable questions. Try regenerating with different settings.',
      'EMPTY_RESULT'
    );
  }

  return normalized;
}
