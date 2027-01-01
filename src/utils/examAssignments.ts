import type { ExamAssignment, Submission } from '../types/sayarcheck.ts';

export interface CreateExamAssignmentInput {
  id?: string;
  ownerId: string;
  studentId: string;
  studentCode?: string;
  sessionId?: string;
  testId: string;
  shareCode: string;
  title: string;
}

export interface ExamAssignmentGradeUpdate {
  score: number;
  maxScore: number;
  percentage: number;
  updatedAt: string;
}

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Removes undefined values recursively so Firestore never receives them. */
export function stripUndefinedProperties<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedProperties(item)) as T;
  }
  if (
    value &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const result: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, entry]) => {
      if (entry !== undefined) {
        result[key] = stripUndefinedProperties(entry);
      }
    });
    return result as T;
  }
  return value;
}

/** Formats a Firestore/UI error with its code so failures are actionable. */
export function formatIntegrationError(
  error: unknown,
  fallback: string = 'Something went wrong.'
): string {
  if (error && typeof error === 'object') {
    const record = error as { code?: unknown; message?: unknown };
    const code = trimmed(record.code);
    const message = trimmed(record.message);
    if (code && message) {
      return message.includes(code) ? message : `${code}: ${message}`;
    }
    if (message) return message;
    if (code) return code;
  }
  if (typeof error === 'string' && error.trim()) return error.trim();
  return fallback;
}

export function buildExamAssignmentPayload(
  input: CreateExamAssignmentInput & { id: string },
  now: string = new Date().toISOString()
): ExamAssignment {
  const studentId = trimmed(input.studentId);
  const assignment: ExamAssignment = {
    id: trimmed(input.id),
    ownerId: trimmed(input.ownerId),
    studentId,
    studentCode: trimmed(input.studentCode) || studentId,
    testId: trimmed(input.testId),
    shareCode: trimmed(input.shareCode).toUpperCase(),
    title: trimmed(input.title),
    firstAttemptId: null,
    score: null,
    maxScore: null,
    percentage: null,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  const sessionId = trimmed(input.sessionId);
  if (sessionId) {
    assignment.sessionId = sessionId;
  }
  return stripUndefinedProperties(assignment);
}

export function calculateAssignmentPercentage(score: number, maxScore: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) {
    return 0;
  }
  return Math.round((score / maxScore) * 100);
}

export function mapSubmissionToAssignmentGrade(
  submission: Pick<Submission, 'autoScore' | 'manualScore' | 'totalPossibleScore'>
): { score: number; maxScore: number; percentage: number } {
  const score = submission.autoScore + submission.manualScore;
  const maxScore = submission.totalPossibleScore;
  return {
    score,
    maxScore,
    percentage: calculateAssignmentPercentage(score, maxScore),
  };
}

export function isFirstAttemptAllowed(
  firstAttemptId: string | null | undefined
): boolean {
  return firstAttemptId == null;
}

export function isLinkedFirstAttempt(
  firstAttemptId: string | null | undefined,
  submissionId: string
): boolean {
  return Boolean(submissionId) && firstAttemptId === submissionId;
}

export function buildFirstAttemptUpdate(
  submission: Pick<Submission, 'autoScore' | 'manualScore' | 'totalPossibleScore'>,
  now: string = new Date().toISOString()
) {
  return {
    ...mapSubmissionToAssignmentGrade(submission),
    status: 'submitted' as const,
    updatedAt: now,
  };
}

export function buildCheckedGradeUpdate(
  submission: Pick<Submission, 'autoScore' | 'manualScore' | 'totalPossibleScore'>,
  now: string = new Date().toISOString()
): ExamAssignmentGradeUpdate & { status: 'checked' } {
  return {
    ...mapSubmissionToAssignmentGrade(submission),
    status: 'checked',
    updatedAt: now,
  };
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
}

/**
 * Accepts safe same-origin/relative paths, HTTPS URLs, and localhost dev URLs.
 * Rejects javascript:, data:, protocol-relative, credentialed, and malformed URLs.
 */
export function getSafeReturnTo(
  raw: string | null | undefined,
  currentOrigin: string =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://sayarcheck.local'
): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (/[\u0000-\u001F\u007F]/.test(value)) return null;

  const isProtocolRelative = value.startsWith('//') || value.startsWith('\\\\');
  if (isProtocolRelative) return null;

  let parsed: URL;
  let base: URL;
  try {
    base = new URL(currentOrigin);
    parsed = new URL(value, base);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password) return null;
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const sameOrigin = parsed.origin === base.origin;
  const isHttps = parsed.protocol === 'https:';
  const isLocalHttp = parsed.protocol === 'http:' && isLocalHostname(parsed.hostname);
  if (!sameOrigin && !isHttps && !isLocalHttp) return null;

  return value;
}
