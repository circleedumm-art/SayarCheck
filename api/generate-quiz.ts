import type {
  MatchingPair,
  Question,
  QuestionOption,
  QuestionType,
  SequenceItem,
  SkillTag,
} from '../src/types/sayarcheck';

type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
type SkillFocus = 'mixed' | 'grammar' | 'vocabulary' | 'reading' | 'listening';
type LanguageMode = 'en' | 'my' | 'both';
type SourceMode = 'prompt' | 'text' | 'file';

type ApiRequest = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type ApiResponse = {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
};

const DEFAULT_MODEL = 'gemini-2.5-flash';
const MAX_SOURCE_CHARS = 30_000;
const MAX_PROMPT_CHARS = 4_000;

const VALID_CEFR: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const VALID_SKILLS: SkillTag[] = [
  'reading',
  'listening',
  'grammar',
  'vocabulary',
  'speaking',
  'writing',
];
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
    if (Array.isArray(candidate)) out.push(...candidate);
    else if (candidate !== undefined && candidate !== null && candidate !== '') out.push(candidate);
  }
  return out;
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

function cleanUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map((item) => cleanUndefined(item)) as T;
  }
  if (isRecord(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry !== undefined) result[key] = cleanUndefined(entry);
    }
    return result as T;
  }
  return value;
}

function applyLanguageMode(question: Question, languageMode: LanguageMode): Question {
  const copy: Question = { ...question };
  if (languageMode === 'en') {
    delete copy.promptMy;
    delete copy.placeholderMy;
    delete copy.hintMy;
    delete copy.explanationMy;
    delete copy.sentenceTemplateMy;
    if (copy.options) {
      copy.options = copy.options.map((option) => ({ id: option.id, text: option.text }));
    }
    if (copy.pairs) {
      copy.pairs = copy.pairs.map((pair) => ({
        id: pair.id,
        left: pair.left,
        right: pair.right,
      }));
    }
    if (copy.sequenceItems) {
      copy.sequenceItems = copy.sequenceItems.map((item) => ({ id: item.id, text: item.text }));
    }
    return copy;
  }
  if (languageMode === 'my') {
    if (!copy.promptMy) copy.promptMy = copy.prompt;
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
  }
  return copy;
}

function normalizeServerQuestion(
  raw: RawRecord,
  index: number,
  allowedTypes: QuestionType[],
  skillFocus: SkillFocus
): Question | null {
  const type = inferQuestionType(raw);
  if (!type) return null;
  if (allowedTypes.length > 0 && !allowedTypes.includes(type)) return null;

  let prompt = asString(raw.prompt ?? raw.question ?? raw.stem ?? raw.text);
  if (!prompt) prompt = asString(raw.promptMy ?? raw.prompt_my);
  const promptMy = asString(raw.promptMy ?? raw.prompt_my);

  const templateForWordBank =
    asString(raw.sentenceTemplate ?? raw.sentence_template ?? raw.template) ||
    (prompt.includes('___') ? prompt : '');
  if (!prompt && type === 'word_bank') prompt = templateForWordBank;
  if (!prompt && type === 'matching') prompt = 'Match each item on the left with the correct match.';
  if (!prompt && type === 'reordering') prompt = 'Put the items in the correct order.';
  if (!prompt) return null;

  const fallbackSkill: SkillTag =
    skillFocus !== 'mixed'
      ? skillFocus
      : type === 'true_false_ng'
      ? 'reading'
      : type === 'word_bank' || type === 'reordering'
      ? 'grammar'
      : type === 'matching'
      ? 'vocabulary'
      : 'reading';

  const base: Question = {
    id: `q_${index + 1}`,
    type,
    skill: normalizeSkill(raw.skill ?? raw.skillTag ?? raw.skill_tag, fallbackSkill),
    prompt,
    ...(promptMy ? { promptMy } : {}),
    points: normalizePoints(raw.points ?? raw.score, type),
  };
  const hint = asString(raw.hint ?? raw.hintText ?? raw.hint_text);
  const hintMy = asString(raw.hintMy ?? raw.hint_my);
  const explanation = asString(raw.explanation ?? raw.rationale ?? raw.reason);
  const explanationMy = asString(raw.explanationMy ?? raw.explanation_my);
  if (hint) base.hint = hint;
  if (hintMy) base.hintMy = hintMy;
  if (explanation) base.explanation = explanation;
  if (explanationMy) base.explanationMy = explanationMy;

  let question: Question | null = null;

  if (type === 'mcq_single' || type === 'mcq_multi' || type === 'dropdown') {
    const rawOptions = Array.isArray(raw.options)
      ? raw.options
      : Array.isArray(raw.choices)
      ? raw.choices
      : [];
    const entries = rawOptions
      .map((item, optIndex) => {
        if (typeof item === 'string') {
          return { rawId: `option_${optIndex + 1}`, text: item.trim(), textMy: '' };
        }
        if (!isRecord(item)) return null;
        return {
          rawId: asString(item.id ?? item.key ?? item.value),
          text: asString(item.text ?? item.label ?? item.value ?? item.content),
          textMy: asString(item.textMy ?? item.text_my),
        };
      })
      .filter((entry): entry is { rawId: string; text: string; textMy: string } =>
        Boolean(entry && entry.text)
      );

    const options: QuestionOption[] = entries.map((entry, optIndex) => ({
      id: `opt_${index + 1}_${optIndex + 1}`,
      text: entry.text,
      ...(entry.textMy ? { textMy: entry.textMy } : {}),
    }));
    const rawAnswerTexts = getRawAnswers(raw).map(asString).filter(Boolean);
    if (options.length < 2) {
      for (const text of rawAnswerTexts) {
        if (options.some((option) => normalizeForMatch(option.text) === normalizeForMatch(text))) {
          continue;
        }
        options.push({ id: `opt_${index + 1}_${options.length + 1}`, text });
        if (options.length >= 2) break;
      }
    }
    while (options.length < 2) {
      options.push({
        id: `opt_${index + 1}_${options.length + 1}`,
        text: options.length === 0 ? 'None of the above' : 'All of the above',
      });
    }

    const lookup = new Map<string, string>();
    entries.forEach((entry, optIndex) => {
      const option = options[optIndex];
      if (!option) return;
      if (entry.rawId) {
        lookup.set(entry.rawId, option.id);
        lookup.set(entry.rawId.toLowerCase(), option.id);
      }
      lookup.set(normalizeForMatch(entry.text), option.id);
    });
    options.forEach((option) => lookup.set(normalizeForMatch(option.text), option.id));

    const resolveToken = (token: string): string | null => {
      const trimmed = token.trim();
      if (!trimmed) return null;
      const direct = lookup.get(trimmed) ?? lookup.get(trimmed.toLowerCase());
      if (direct) return direct;
      const normalized = normalizeForMatch(trimmed);
      const normMatch = lookup.get(normalized);
      if (normMatch) return normMatch;

      const leadingLetter = /^([A-Ha-h])[.)\s:-]/.exec(trimmed);
      const letter = /^[A-Ha-h]$/.test(trimmed)
        ? trimmed.toUpperCase()
        : leadingLetter
        ? leadingLetter[1].toUpperCase()
        : '';
      if (letter) {
        const letterIndex = letter.charCodeAt(0) - 65;
        if (letterIndex >= 0 && letterIndex < options.length) return options[letterIndex].id;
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

      if (trimmed.length <= 180 && !/^\d+$/.test(trimmed)) {
        const added: QuestionOption = {
          id: `opt_${index + 1}_${options.length + 1}`,
          text: trimmed,
        };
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
    const resolved = Array.from(
      new Set(answerTokens.map(resolveToken).filter((id): id is string => Boolean(id)))
    );
    const correctAnswers =
      type === 'mcq_multi'
        ? resolved.length > 0
          ? resolved
          : [options[0].id]
        : [resolved[0] ?? options[0].id];

    question = { ...base, type, options, correctAnswers };
  } else if (type === 'true_false_ng') {
    const rawAnswer = getRawAnswers(raw)[0];
    question = {
      ...base,
      type: 'true_false_ng',
      correctAnswers: [normalizeTfngValue(asString(rawAnswer))],
    };
  } else if (type === 'short_answer') {
    const answers = getRawAnswers(raw).map(asString).filter(Boolean);
    if (answers.length === 0) return null;
    const primary = answers[0];
    const variantSource =
      raw.acceptedVariants ??
      raw.accepted_variants ??
      raw.alternatives ??
      raw.acceptedAnswers;
    const variants = splitDelimitedList(variantSource).filter(
      (variant) => normalizeForMatch(variant) !== normalizeForMatch(primary)
    );
    const uniqueVariants = Array.from(
      new Map(variants.map((variant) => [normalizeForMatch(variant), variant])).values()
    );
    const placeholder = asString(raw.placeholder);
    const placeholderMy = asString(raw.placeholderMy ?? raw.placeholder_my);
    question = {
      ...base,
      type: 'short_answer',
      correctAnswers: [primary],
      ...(uniqueVariants.length > 0 ? { acceptedVariants: uniqueVariants } : {}),
      ...(placeholder ? { placeholder } : {}),
      ...(placeholderMy ? { placeholderMy } : {}),
    };
  } else if (type === 'long_answer') {
    const minWords = Number(raw.minWords ?? raw.min_words);
    const maxWords = Number(raw.maxWords ?? raw.max_words);
    const placeholder = asString(raw.placeholder);
    const placeholderMy = asString(raw.placeholderMy ?? raw.placeholder_my);
    question = {
      ...base,
      type: 'long_answer',
      minWords: Number.isFinite(minWords) && minWords > 0 ? Math.round(minWords) : 50,
      maxWords: Number.isFinite(maxWords) && maxWords > 0 ? Math.round(maxWords) : 200,
      ...(placeholder ? { placeholder } : { placeholder: 'Write your detailed response here...' }),
      ...(placeholderMy ? { placeholderMy } : {}),
    };
  } else if (type === 'matching') {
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
        if (left && right) {
          pairs.push({ id: `pair_${index + 1}_${pairs.length + 1}`, left, right });
        }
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
      pairs.push({
        id: `pair_${index + 1}_${pairs.length + 1}`,
        left,
        right,
        ...(leftMy ? { leftMy } : {}),
        ...(rightMy ? { rightMy } : {}),
      });
    }
    if (pairs.length < 2) return null;
    question = { ...base, type: 'matching', pairs };
  } else if (type === 'reordering') {
    const rawItems = Array.isArray(raw.sequenceItems)
      ? raw.sequenceItems
      : Array.isArray(raw.items)
      ? raw.items
      : Array.isArray(raw.sequence)
      ? raw.sequence
      : [];
    const sequenceItems: SequenceItem[] = [];
    for (const item of rawItems) {
      if (typeof item === 'string') {
        const text = item.trim();
        if (text) {
          sequenceItems.push({
            id: `seq_${index + 1}_${sequenceItems.length + 1}`,
            text,
          });
        }
        continue;
      }
      if (!isRecord(item)) continue;
      const text = asString(item.text ?? item.content ?? item.value);
      if (!text) continue;
      const textMy = asString(item.textMy ?? item.text_my);
      sequenceItems.push({
        id: `seq_${index + 1}_${sequenceItems.length + 1}`,
        text,
        ...(textMy ? { textMy } : {}),
      });
    }
    if (sequenceItems.length < 2) return null;
    question = { ...base, type: 'reordering', sequenceItems };
  } else if (type === 'word_bank') {
    const template = templateForWordBank;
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
    const seen = new Set(wordBank.map(normalizeForMatch));
    for (const answer of correctAnswers) {
      const key = normalizeForMatch(answer);
      if (!seen.has(key)) {
        seen.add(key);
        wordBank.push(answer);
      }
    }
    const sentenceTemplateMy = asString(raw.sentenceTemplateMy ?? raw.sentence_template_my);
    question = {
      ...base,
      prompt,
      type: 'word_bank',
      sentenceTemplate: template,
      ...(sentenceTemplateMy ? { sentenceTemplateMy } : {}),
      wordBank,
      correctAnswers,
    };
  } else if (type === 'audio_response') {
    const prep = Number(raw.prepSeconds ?? raw.prep_seconds);
    const maxRecord = Number(raw.maxRecordSeconds ?? raw.max_record_seconds);
    question = {
      ...base,
      type: 'audio_response',
      prepSeconds: Number.isFinite(prep) && prep >= 0 ? Math.round(prep) : 10,
      maxRecordSeconds:
        Number.isFinite(maxRecord) && maxRecord >= 10 ? Math.round(maxRecord) : 60,
      allowReRecord:
        typeof raw.allowReRecord === 'boolean' ? raw.allowReRecord : true,
    };
  }

  if (!question) return null;
  return cleanUndefined(question);
}

function normalizeServerResponse(
  rawPayload: unknown,
  allowedTypes: QuestionType[],
  skillFocus: SkillFocus,
  languageMode: LanguageMode,
  includePassage: boolean,
  fallbackPassage: string
): { questions: Question[]; passageTitle?: string; passageText?: string } {
  let raw: unknown = rawPayload;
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
  }

  const questions: Question[] = [];
  for (const item of rawQuestions) {
    if (!isRecord(item)) continue;
    const normalized = normalizeServerQuestion(item, questions.length, allowedTypes, skillFocus);
    if (!normalized) continue;
    const withLanguage = cleanUndefined(applyLanguageMode(normalized, languageMode));
    questions.push(withLanguage);
  }

  if (includePassage && !passageText && fallbackPassage) {
    passageText = fallbackPassage;
    if (!passageTitle) passageTitle = 'Reading Passage';
  }

  return cleanUndefined({
    questions,
    ...(includePassage && passageTitle ? { passageTitle } : {}),
    ...(includePassage && passageText ? { passageText } : {}),
  });
}

function buildResponseSchema() {
  const stringArray = { type: 'ARRAY', items: { type: 'STRING' } };
  const questionSchema = {
    type: 'OBJECT',
    properties: {
      id: { type: 'STRING' },
      type: {
        type: 'STRING',
        enum: VALID_QUESTION_TYPES,
      },
      skill: { type: 'STRING', enum: VALID_SKILLS },
      prompt: { type: 'STRING' },
      promptMy: { type: 'STRING' },
      points: { type: 'NUMBER' },
      options: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            text: { type: 'STRING' },
            textMy: { type: 'STRING' },
          },
          required: ['id', 'text'],
        },
      },
      correctAnswers: stringArray,
      acceptedVariants: stringArray,
      placeholder: { type: 'STRING' },
      placeholderMy: { type: 'STRING' },
      minWords: { type: 'NUMBER' },
      maxWords: { type: 'NUMBER' },
      pairs: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            left: { type: 'STRING' },
            leftMy: { type: 'STRING' },
            right: { type: 'STRING' },
            rightMy: { type: 'STRING' },
          },
          required: ['id', 'left', 'right'],
        },
      },
      sequenceItems: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            text: { type: 'STRING' },
            textMy: { type: 'STRING' },
          },
          required: ['id', 'text'],
        },
      },
      wordBank: stringArray,
      sentenceTemplate: { type: 'STRING' },
      sentenceTemplateMy: { type: 'STRING' },
      prepSeconds: { type: 'NUMBER' },
      maxRecordSeconds: { type: 'NUMBER' },
      allowReRecord: { type: 'BOOLEAN' },
      hint: { type: 'STRING' },
      hintMy: { type: 'STRING' },
      explanation: { type: 'STRING' },
      explanationMy: { type: 'STRING' },
    },
    required: ['id', 'type', 'skill', 'prompt', 'points', 'hint', 'explanation'],
  };

  return {
    type: 'OBJECT',
    properties: {
      passageTitle: { type: 'STRING' },
      passageText: { type: 'STRING' },
      questions: { type: 'ARRAY', items: questionSchema },
    },
    required: ['questions'],
  };
}

function buildSystemInstruction(): string {
  return [
    'You are an expert ESL/EFL assessment writer for SayarCheck, a Myanmar-friendly exam builder.',
    'Return ONLY valid JSON matching the provided schema. Never wrap JSON in Markdown or add commentary.',
    'Every question must match the SayarCheck Question schema exactly.',
    'Question type rules:',
    '- mcq_single / dropdown: provide 3-4 options with unique ids opt_1, opt_2, ...; correctAnswers must contain exactly one matching option id. dropdown prompts use "___" where the select appears. Provide plausible, level-appropriate distractors.',
    '- mcq_multi: provide 4-5 options with unique ids; correctAnswers contains all correct option ids (2 or more unless impossible).',
    '- true_false_ng: correctAnswers must be exactly one of "true", "false", or "not_given". Do not include options.',
    '- short_answer: correctAnswers has one concise canonical answer; acceptedVariants lists valid alternate spellings/phrasings.',
    '- matching: pairs has 3-5 objects with unique ids pair_1..., left, right (and Burmese mirrors when needed). Do not include correctAnswers.',
    '- reordering: sequenceItems lists the items in the correct order with unique ids seq_1..., text.',
    '- word_bank: sentenceTemplate uses "___" for every blank; correctAnswers lists the answers in blank order; wordBank includes every correct answer plus 1-3 distractors. Keep the number of blanks equal to correctAnswers length.',
    '- long_answer: provide minWords, maxWords, placeholder; no correctAnswers.',
    '- audio_response: provide prepSeconds, maxRecordSeconds, allowReRecord; no correctAnswers.',
    'Every question must include a helpful hint and explanation (and Burmese mirrors when required), a clean skill tag, and sensible integer points (e.g. MCQ/TFNG 2, short answer 2, matching 4, word bank 4, essay 10).',
    'Use fresh unique ids q_1, q_2, ... for questions. Do not repeat questions or answer keys.',
    'Language rules:',
    '- "en": write all student-facing text in clear English; omit *My fields.',
    '- "my": write all student-facing content (prompt, options, pairs, template, hints, explanations) in natural Burmese, and mirror the same Burmese into *My fields.',
    '- "both": write English in prompt/options/left/right/wordBank/sequenceItems/hint/explanation AND accurate natural Burmese translations in promptMy/options.textMy/leftMy/rightMy/sequenceItems.textMy/sentenceTemplateMy/hintMy/explanationMy.',
  ].join('\n');
}

function buildUserPrompt(input: {
  sourceMode: SourceMode;
  prompt: string;
  sourceText: string;
  cefrLevel: CefrLevel;
  skillFocus: SkillFocus;
  questionCount: number;
  questionTypes: QuestionType[];
  languageMode: LanguageMode;
  includePassage: boolean;
}): string {
  const lines: string[] = [
    `CEFR level: ${input.cefrLevel}`,
    `Skill focus: ${input.skillFocus}`,
    `Number of questions: ${input.questionCount}`,
    `Question types to use: ${input.questionTypes.join(', ')}`,
    `Language mode: ${input.languageMode}`,
    `Include reading passage: ${input.includePassage ? 'yes' : 'no'}`,
  ];

  if (input.sourceMode === 'prompt') {
    lines.push('', 'Teacher topic / instructions:', input.prompt);
    if (input.includePassage) {
      lines.push(
        '',
        'Create an original, engaging reading passage at the requested CEFR level and base the questions on it. Populate passageTitle and passageText.'
      );
    } else {
      lines.push('', 'Omit passageTitle and passageText.');
    }
  } else {
    lines.push('', 'Source material (use this as the basis for the questions):', input.sourceText);
    if (input.prompt) {
      lines.push('', 'Additional teacher instructions:', input.prompt);
    }
    if (input.includePassage) {
      lines.push(
        '',
        'Clean and lightly format the source material into passageTitle and passageText, and make sure questions are answerable from it.'
      );
    } else {
      lines.push('', 'Omit passageTitle and passageText.');
    }
  }

  if (input.questionCount === 1) {
    lines.push('', 'Generate exactly 1 question using one of the listed question types.');
  } else if (input.questionTypes.length > 1) {
    lines.push(
      '',
      `Generate exactly ${input.questionCount} questions. Use only the listed types, distributing them evenly. Include every listed type at least once when the question count allows.`
    );
  } else {
    lines.push('', `Generate exactly ${input.questionCount} questions of the listed type.`);
  }

  if (input.skillFocus === 'mixed') {
    lines.push(
      'Assign each question the most accurate skill tag from reading, listening, grammar, vocabulary, speaking, writing.'
    );
  } else {
    lines.push(`Tag every question with skill "${input.skillFocus}".`);
  }

  if (input.includePassage) {
    lines.push(
      'When a passage is included, ensure most questions require reading comprehension of the passage and that answer keys are unambiguously supported by it.'
    );
  }

  return lines.join('\n');
}

function parseEnvList(value: string | undefined, lowercase = false): string[] {
  return (value || '')
    .split(',')
    .map((item) => {
      const trimmed = item.trim();
      return lowercase ? trimmed.toLowerCase() : trimmed;
    })
    .filter(Boolean);
}

async function verifyFirebaseToken(req: ApiRequest): Promise<
  | { ok: true; uid?: string; email?: string }
  | { ok: false; status: number; error: string; code: string }
> {
  let projectId = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (!projectId && process.env.FIREBASE_CONFIG) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_CONFIG) as { projectId?: unknown };
      if (typeof parsed.projectId === 'string') projectId = parsed.projectId.trim();
    } catch {
      // ignore malformed FIREBASE_CONFIG
    }
  }

  // No Firebase project configured (e.g. local demo mode): skip token check.
  if (!projectId) return { ok: true };

  const rawHeader = req.headers?.authorization ?? req.headers?.Authorization;
  const header = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  const match = typeof header === 'string' ? /^Bearer\s+(.+)$/i.exec(header.trim()) : null;
  if (!match) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Please sign in with your teacher account to generate quizzes with AI.',
    };
  }

  try {
    const [{ getApps, initializeApp }, { getAuth }] = await Promise.all([
      import('firebase-admin/app'),
      import('firebase-admin/auth'),
    ]);
    const app = getApps()[0] ?? initializeApp({ projectId });
    const decoded = await getAuth(app).verifyIdToken(match[1].trim());
    return {
      ok: true,
      ...(typeof decoded.uid === 'string' && decoded.uid ? { uid: decoded.uid } : {}),
      ...(typeof decoded.email === 'string' && decoded.email ? { email: decoded.email } : {}),
    };
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_TOKEN',
      error: 'Your sign-in session is invalid or expired. Please sign in again and retry.',
    };
  }
}

function extractGeminiText(data: unknown): string {
  if (!isRecord(data)) return '';
  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  const first = candidates[0];
  if (isRecord(first) && isRecord(first.content) && Array.isArray(first.content.parts)) {
    return first.content.parts
      .map((part) => (isRecord(part) ? asString(part.text) : ''))
      .filter(Boolean)
      .join('');
  }
  return '';
}

function geminiErrorMessage(data: unknown): string {
  if (isRecord(data) && isRecord(data.error)) {
    const message = asString(data.error.message);
    if (message) return message;
  }
  return '';
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method && req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST.', code: 'BAD_REQUEST' });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    res.status(500).json({
      error:
        'AI quiz generation is not configured on the server yet. Add the GEMINI_API_KEY environment variable and redeploy.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  const auth = await verifyFirebaseToken(req);
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error, code: auth.code });
    return;
  }

  // Optional allowlist so a server GEMINI_API_KEY is only spendable by approved teachers.
  const allowedEmails = parseEnvList(process.env.ALLOWED_AI_EMAILS, true);
  const allowedUids = parseEnvList(process.env.ALLOWED_AI_UIDS);
  if (allowedEmails.length > 0 || allowedUids.length > 0) {
    const userEmail = (auth.email || '').trim().toLowerCase();
    const userUid = (auth.uid || '').trim();
    const emailAllowed = Boolean(userEmail && allowedEmails.includes(userEmail));
    const uidAllowed = Boolean(userUid && allowedUids.includes(userUid));
    if (!emailAllowed && !uidAllowed) {
      res.status(403).json({
        error:
          'This server AI generator is limited to approved teacher accounts. Please use Copy Prompt (Free) instead — it works with ChatGPT, Gemini, or Claude and needs no API key.',
        code: 'FORBIDDEN',
      });
      return;
    }
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  if (!isRecord(body)) {
    res.status(400).json({ error: 'Request body must be a JSON object.', code: 'BAD_REQUEST' });
    return;
  }

  const sourceModeRaw = asString(body.sourceMode);
  if (sourceModeRaw !== 'prompt' && sourceModeRaw !== 'text' && sourceModeRaw !== 'file') {
    res.status(400).json({
      error: 'sourceMode must be "prompt", "text", or "file".',
      code: 'BAD_REQUEST',
    });
    return;
  }
  const sourceMode = sourceModeRaw as SourceMode;

  const prompt = asString(body.prompt).slice(0, MAX_PROMPT_CHARS);
  const sourceText = asString(body.sourceText).slice(0, MAX_SOURCE_CHARS);
  if (sourceMode === 'prompt' && !prompt) {
    res.status(400).json({
      error: 'Please enter a topic or instructions for the quiz.',
      code: 'BAD_REQUEST',
    });
    return;
  }
  if (sourceMode !== 'prompt' && !sourceText) {
    res.status(400).json({
      error: 'No source text was provided. Paste a passage or upload a readable file first.',
      code: 'BAD_REQUEST',
    });
    return;
  }

  const cefrRaw = asString(body.cefrLevel).toUpperCase();
  const cefrLevel = VALID_CEFR.includes(cefrRaw as CefrLevel) ? (cefrRaw as CefrLevel) : 'B1';

  const skillRaw = asString(body.skillFocus).toLowerCase();
  const skillFocus: SkillFocus = [
    'mixed',
    'grammar',
    'vocabulary',
    'reading',
    'listening',
  ].includes(skillRaw)
    ? (skillRaw as SkillFocus)
    : 'mixed';

  const countRaw = Number(body.questionCount);
  if (!Number.isFinite(countRaw) || countRaw < 1 || countRaw > 20) {
    res.status(400).json({
      error: 'questionCount must be a number between 1 and 20.',
      code: 'BAD_REQUEST',
    });
    return;
  }
  const questionCount = Math.round(countRaw);

  const requestedTypesRaw = Array.isArray(body.questionTypes) ? body.questionTypes : [];
  const questionTypes = Array.from(
    new Set(
      requestedTypesRaw
        .map((item) => normalizeQuestionType(item))
        .filter((item): item is QuestionType => Boolean(item))
    )
  );
  if (questionTypes.length === 0) {
    questionTypes.push('mcq_single', 'true_false_ng', 'short_answer');
  }

  const languageRaw = asString(body.languageMode).toLowerCase();
  const languageMode: LanguageMode =
    languageRaw === 'my' || languageRaw === 'both' ? languageRaw : 'en';
  const includePassage = Boolean(body.includePassage);

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;

  const requestPayload = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction() }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: buildUserPrompt({
              sourceMode,
              prompt,
              sourceText,
              cefrLevel,
              skillFocus,
              questionCount,
              questionTypes,
              languageMode,
              includePassage,
            }),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.7,
      responseMimeType: 'application/json',
      responseSchema: buildResponseSchema(),
    },
  };

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestPayload),
      }
    );
  } catch {
    res.status(502).json({
      error: 'Could not reach the Gemini API. Please check the server network and try again.',
      code: 'NETWORK_ERROR',
    });
    return;
  }

  let geminiData: unknown = null;
  try {
    geminiData = await geminiResponse.json();
  } catch {
    geminiData = null;
  }

  if (!geminiResponse.ok) {
    if (geminiResponse.status === 429) {
      res.status(429).json({
        error:
          'The AI service rate limit or quota was reached. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }
    const detail = geminiErrorMessage(geminiData);
    res.status(502).json({
      error: detail
        ? `Gemini could not generate the quiz: ${detail}`
        : `Gemini could not generate the quiz (HTTP ${geminiResponse.status}). Please try again.`,
      code: 'GEMINI_ERROR',
    });
    return;
  }

  const text = extractGeminiText(geminiData);
  if (!text) {
    res.status(502).json({
      error:
        'Gemini returned an empty response (the prompt may have been blocked). Please try a different prompt or source text.',
      code: 'INVALID_RESPONSE',
    });
    return;
  }

  const normalized = normalizeServerResponse(
    text,
    questionTypes,
    skillFocus,
    languageMode,
    includePassage,
    sourceMode === 'prompt' ? '' : sourceText
  );

  if (normalized.questions.length === 0) {
    res.status(502).json({
      error:
        'The AI response did not contain usable questions in the requested format. Please try regenerating.',
      code: 'INVALID_RESPONSE',
    });
    return;
  }

  res.status(200).json(normalized);
}
