import {
  ALL_SKILLS,
  type AnswerValue,
  type AudioAnswer,
  type ManualQuestionGrade,
  type Question,
  type QuestionType,
  type SkillBreakdown,
  type Submission,
  type SubmissionStatus,
  type Test,
} from '../types/sayarcheck.ts';

export interface QuestionGradeResult {
  questionId: string;
  type: QuestionType;
  isAutoGraded: boolean;
  isCorrect: boolean;
  earned: number;
  total: number;
  requiresManualReview: boolean;
  partialDetail?: { correctCount: number; totalCount: number };
}

export interface GradingSummary {
  autoScore: number;
  manualScore: number;
  totalPossibleScore: number;
  percentage: number;
  skillBreakdown: SkillBreakdown;
  status: SubmissionStatus;
  questionResults: Record<string, QuestionGradeResult>;
}

export function isAudioAnswer(val: AnswerValue | undefined): val is AudioAnswer {
  return Boolean(
    val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      'audioDataUrl' in val &&
      typeof (val as AudioAnswer).audioDataUrl === 'string'
  );
}

export function isMatchingAnswer(
  val: AnswerValue | undefined
): val is Record<string, string> {
  return Boolean(
    val && typeof val === 'object' && !Array.isArray(val) && !('audioDataUrl' in val)
  );
}

export function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function isManualReviewQuestion(type: QuestionType): boolean {
  return type === 'long_answer' || type === 'audio_response';
}

export function isAutoGradableQuestion(type: QuestionType): boolean {
  return !isManualReviewQuestion(type);
}

export function createEmptySkillBreakdown(): SkillBreakdown {
  const breakdown = {} as SkillBreakdown;
  for (const skill of ALL_SKILLS) {
    breakdown[skill] = { earned: 0, total: 0 };
  }
  return breakdown;
}

export function flattenQuestions(test: Test): Question[] {
  return test.sections.flatMap((section) => section.questions);
}

export function testRequiresManualReview(test: Test): boolean {
  return flattenQuestions(test).some((q) => isManualReviewQuestion(q.type));
}

export function computeTotalPossibleScore(test: Test): number {
  return flattenQuestions(test).reduce((sum, q) => sum + (Number(q.points) || 0), 0);
}

function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

export function gradeQuestion(
  question: Question,
  answer: AnswerValue | undefined,
  manualGrade?: ManualQuestionGrade
): QuestionGradeResult {
  const total = Math.max(0, Number(question.points) || 0);

  if (isManualReviewQuestion(question.type)) {
    const hasManual = manualGrade !== undefined && Number.isFinite(manualGrade.score);
    const earned = hasManual
      ? Math.min(total, Math.max(0, Number(manualGrade.score)))
      : 0;
    return {
      questionId: question.id,
      type: question.type,
      isAutoGraded: false,
      isCorrect: hasManual && total > 0 ? earned >= total : false,
      earned,
      total,
      requiresManualReview: true,
    };
  }

  const correctRaw = question.correctAnswers ?? [];
  let isCorrect = false;
  let earned = 0;
  let partialDetail: { correctCount: number; totalCount: number } | undefined;

  if (
    question.type === 'mcq_single' ||
    question.type === 'dropdown' ||
    question.type === 'true_false_ng'
  ) {
    const studentValue = typeof answer === 'string' ? normalizeText(answer) : '';
    if (studentValue && correctRaw.length > 0) {
      isCorrect = correctRaw.some((c) => normalizeText(c) === studentValue);
    }
    earned = isCorrect ? total : 0;
  } else if (question.type === 'mcq_multi') {
    const studentArr = Array.isArray(answer)
      ? answer.map(normalizeText).filter(Boolean)
      : typeof answer === 'string' && answer.trim()
      ? [normalizeText(answer)]
      : [];
    const uniqueStudent = new Set(studentArr);
    const uniqueCorrect = new Set(correctRaw.map(normalizeText).filter(Boolean));
    if (uniqueCorrect.size > 0 && uniqueStudent.size === uniqueCorrect.size) {
      isCorrect = [...uniqueCorrect].every((item) => uniqueStudent.has(item));
    }
    earned = isCorrect ? total : 0;
  } else if (question.type === 'short_answer') {
    const studentValue = typeof answer === 'string' ? normalizeText(answer) : '';
    if (studentValue) {
      const accepted = [...correctRaw, ...(question.acceptedVariants ?? [])]
        .map(normalizeText)
        .filter(Boolean);
      isCorrect = accepted.includes(studentValue);
    }
    earned = isCorrect ? total : 0;
  } else if (question.type === 'matching') {
    const pairs = question.pairs ?? [];
    const totalCount = pairs.length;
    const map = isMatchingAnswer(answer) ? answer : {};
    let correctCount = 0;
    for (const pair of pairs) {
      if (map[pair.id] === pair.id) {
        correctCount += 1;
      }
    }
    partialDetail = { correctCount, totalCount };
    isCorrect = totalCount > 0 && correctCount === totalCount;
    earned =
      totalCount > 0 ? roundScore((correctCount / totalCount) * total) : 0;
  } else if (question.type === 'reordering') {
    const expected = (question.sequenceItems ?? []).map((item) => item.id);
    const studentOrder = Array.isArray(answer) ? answer : [];
    if (expected.length > 0 && studentOrder.length === expected.length) {
      isCorrect = expected.every((id, idx) => studentOrder[idx] === id);
    }
    earned = isCorrect ? total : 0;
  } else if (question.type === 'word_bank') {
    const totalCount = correctRaw.length;
    const studentArr = Array.isArray(answer) ? answer : [];
    let correctCount = 0;
    for (let i = 0; i < totalCount; i++) {
      const given = studentArr[i] ? normalizeText(studentArr[i]) : '';
      const expected = normalizeText(correctRaw[i] ?? '');
      if (given && expected && given === expected) {
        correctCount += 1;
      }
    }
    partialDetail = { correctCount, totalCount };
    isCorrect = totalCount > 0 && correctCount === totalCount;
    earned =
      totalCount > 0 ? roundScore((correctCount / totalCount) * total) : 0;
  }

  return {
    questionId: question.id,
    type: question.type,
    isAutoGraded: true,
    isCorrect,
    earned,
    total,
    requiresManualReview: false,
    partialDetail,
  };
}

export function gradeSubmission(
  test: Test,
  answers: Record<string, AnswerValue>,
  manualGrades?: Record<string, ManualQuestionGrade>
): GradingSummary {
  const skillBreakdown = createEmptySkillBreakdown();
  const questionResults: Record<string, QuestionGradeResult> = {};

  let autoScore = 0;
  let manualScore = 0;
  let totalPossibleScore = 0;
  let hasManualQuestion = false;
  let allManualGraded = true;

  for (const section of test.sections) {
    for (const question of section.questions) {
      const skill = question.skill || section.skill;
      const result = gradeQuestion(
        question,
        answers[question.id],
        manualGrades?.[question.id]
      );
      questionResults[question.id] = result;
      totalPossibleScore += result.total;
      skillBreakdown[skill].total = roundScore(
        skillBreakdown[skill].total + result.total
      );
      skillBreakdown[skill].earned = roundScore(
        skillBreakdown[skill].earned + result.earned
      );

      if (result.requiresManualReview) {
        hasManualQuestion = true;
        manualScore = roundScore(manualScore + result.earned);
        const mg = manualGrades?.[question.id];
        if (mg === undefined || !Number.isFinite(mg.score)) {
          allManualGraded = false;
        }
      } else {
        autoScore = roundScore(autoScore + result.earned);
      }
    }
  }

  const earnedTotal = roundScore(autoScore + manualScore);
  const percentage =
    totalPossibleScore > 0
      ? Math.round((earnedTotal / totalPossibleScore) * 100)
      : 0;

  let status: SubmissionStatus = 'auto_graded';
  if (hasManualQuestion) {
    status = allManualGraded ? 'graded' : 'pending_review';
  }

  return {
    autoScore,
    manualScore,
    totalPossibleScore,
    percentage,
    skillBreakdown,
    status,
    questionResults,
  };
}

/**
 * Deep-clones a question for the builder's Duplicate action while assigning
 * fresh unique ids to the question and every nested option / pair / item.
 * Option-keyed answer keys are remapped so the clone stays correct.
 */
export function cloneQuestion(question: Question): Question {
  const cloned: Question = {
    ...question,
    id: generateId('q'),
  };

  if (question.options) {
    const optionIdMap = new Map<string, string>();
    cloned.options = question.options.map((option) => {
      const id = generateId('opt');
      optionIdMap.set(option.id, id);
      return { ...option, id };
    });
    if (
      question.correctAnswers &&
      (question.type === 'mcq_single' ||
        question.type === 'mcq_multi' ||
        question.type === 'dropdown')
    ) {
      cloned.correctAnswers = question.correctAnswers.map(
        (answer) => optionIdMap.get(answer) ?? answer
      );
    }
  }

  if (question.pairs) {
    cloned.pairs = question.pairs.map((pair) => ({
      ...pair,
      id: generateId('pair'),
    }));
  }

  if (question.sequenceItems) {
    cloned.sequenceItems = question.sequenceItems.map((item) => ({
      ...item,
      id: generateId('seq'),
    }));
  }

  if (question.correctAnswers) {
    cloned.correctAnswers = [...(cloned.correctAnswers ?? question.correctAnswers)];
  }
  if (question.acceptedVariants) {
    cloned.acceptedVariants = [...question.acceptedVariants];
  }
  if (question.wordBank) {
    cloned.wordBank = [...question.wordBank];
  }

  return cloned;
}

export function applyManualGrades(
  test: Test,
  submission: Submission,
  manualGrades: Record<string, ManualQuestionGrade>
): Submission {
  const summary = gradeSubmission(test, submission.answers, manualGrades);
  return {
    ...submission,
    manualGrades,
    autoScore: summary.autoScore,
    manualScore: summary.manualScore,
    totalPossibleScore: summary.totalPossibleScore,
    percentage: summary.percentage,
    skillBreakdown: summary.skillBreakdown,
    status: summary.status,
  };
}

export function isQuestionAnswered(
  question: Question,
  answer: AnswerValue | undefined
): boolean {
  if (answer === undefined) return false;
  if (question.type === 'audio_response') {
    return isAudioAnswer(answer) && answer.audioDataUrl.length > 0;
  }
  if (question.type === 'matching') {
    if (!isMatchingAnswer(answer)) return false;
    const total = question.pairs?.length ?? 0;
    const filled = Object.values(answer).filter(Boolean).length;
    return total > 0 ? filled > 0 : false;
  }
  if (question.type === 'word_bank') {
    return Array.isArray(answer) && answer.some((w) => w.trim().length > 0);
  }
  if (Array.isArray(answer)) return answer.length > 0;
  if (typeof answer === 'string') {
    if (question.type === 'long_answer' || question.type === 'short_answer') {
      return answer.trim().length > 0;
    }
    return answer.length > 0;
  }
  return false;
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateShareCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function estimateMinutes(test: Test): number {
  if (test.settings.timeLimitMinutes && test.settings.timeLimitMinutes > 0) {
    return test.settings.timeLimitMinutes;
  }
  const questions = flattenQuestions(test);
  let mins = 0;
  for (const q of questions) {
    if (q.type === 'long_answer') mins += 12;
    else if (q.type === 'audio_response') mins += 3;
    else if (q.type === 'short_answer' || q.type === 'matching' || q.type === 'reordering')
      mins += 2;
    else mins += 1;
  }
  return Math.max(3, Math.ceil(mins));
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffleArraySeeded<T>(items: T[], seed: string): T[] {
  const copy = [...items];
  let state = hashSeed(seed) || 1;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export type IntegrityLevel = 'clean' | 'caution' | 'flagged';

export function getIntegrityLevel(
  log?: { tabSwitchCount: number; fullscreenExitCount: number }
): IntegrityLevel {
  if (!log) return 'clean';
  const switches = log.tabSwitchCount ?? 0;
  const exits = log.fullscreenExitCount ?? 0;
  if (switches >= 3 || exits >= 1) return 'flagged';
  if (switches >= 1) return 'caution';
  return 'clean';
}

export type CefrReadinessBand = 'Developing' | 'Approaching' | 'Proficient' | 'Strong';

export function getCefrReadinessBand(
  percentage: number,
  passThreshold = 60
): CefrReadinessBand {
  const safeThreshold = Math.max(20, Math.min(95, passThreshold));
  if (percentage >= Math.min(95, safeThreshold + 20)) return 'Strong';
  if (percentage >= safeThreshold) return 'Proficient';
  if (percentage >= Math.max(0, safeThreshold - 15)) return 'Approaching';
  return 'Developing';
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const TFNG_LABELS: Record<string, string> = {
  true: 'True',
  false: 'False',
  not_given: 'Not Given',
};

export function getAnswerDisplay(
  question: Question,
  answer: AnswerValue | undefined
): string {
  if (answer === undefined) return 'No answer';
  if (isAudioAnswer(answer)) {
    return `Audio recording (${formatDuration(answer.durationSeconds)})`;
  }
  if (question.type === 'true_false_ng' && typeof answer === 'string') {
    return TFNG_LABELS[normalizeText(answer)] ?? (answer || 'No answer');
  }
  if (question.type === 'matching' && isMatchingAnswer(answer)) {
    const pairs = question.pairs ?? [];
    const entries = pairs
      .filter((p) => answer[p.id])
      .map((p) => {
        const chosen = pairs.find((r) => r.id === answer[p.id]);
        return `${p.left} → ${chosen?.right ?? '?'}`;
      });
    return entries.length > 0 ? entries.join('; ') : 'No answer';
  }
  if (question.type === 'reordering' && Array.isArray(answer)) {
    if (answer.length === 0) return 'No answer';
    return answer
      .map((id) => question.sequenceItems?.find((i) => i.id === id)?.text ?? id)
      .join(' → ');
  }
  if (question.type === 'word_bank' && Array.isArray(answer)) {
    if (answer.every((w) => !w.trim())) return 'No answer';
    return answer.map((w) => w || '___').join(', ');
  }
  if (Array.isArray(answer)) {
    if (answer.length === 0) return 'No answer';
    if (question.options) {
      return answer
        .map((id) => question.options?.find((o) => o.id === id)?.text ?? id)
        .join(', ');
    }
    return answer.join(', ');
  }
  if (typeof answer === 'string') {
    if (!answer.trim()) return 'No answer';
    if (
      question.options &&
      (question.type === 'mcq_single' || question.type === 'dropdown')
    ) {
      return question.options.find((o) => o.id === answer)?.text ?? answer;
    }
    return answer;
  }
  return 'No answer';
}

export function getCorrectAnswerDisplay(question: Question): string {
  if (question.type === 'long_answer' || question.type === 'audio_response') {
    return 'Manual grading';
  }
  if (question.type === 'matching') {
    const pairs = question.pairs ?? [];
    return pairs.map((p) => `${p.left} → ${p.right}`).join('; ');
  }
  if (question.type === 'reordering') {
    const items = question.sequenceItems ?? [];
    return items.map((i) => i.text).join(' → ');
  }
  if (question.type === 'true_false_ng') {
    const key = normalizeText(question.correctAnswers?.[0] ?? '');
    return TFNG_LABELS[key] ?? question.correctAnswers?.[0] ?? '—';
  }
  const correct = question.correctAnswers ?? [];
  if (correct.length === 0) return 'Manual grading';
  if (question.options) {
    return correct
      .map((id) => question.options?.find((o) => o.id === id)?.text ?? id)
      .join(', ');
  }
  if (question.type === 'word_bank') {
    return correct.join(', ');
  }
  const variants = question.acceptedVariants ?? [];
  if (variants.length > 0) {
    return `${correct.join(' / ')} (also accepts: ${variants.join(', ')})`;
  }
  return correct.join(' / ');
}

export function countTemplateBlanks(template: string): number {
  const matches = template.match(/___+/g);
  return matches ? matches.length : 0;
}
