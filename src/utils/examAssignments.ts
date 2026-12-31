import type { ExamAssignment, Submission } from '../types/sayarcheck.ts';

export interface CreateExamAssignmentInput {
  id?: string;
  ownerId: string;
  studentId: string;
  studentCode: string;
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

export function buildExamAssignmentPayload(
  input: CreateExamAssignmentInput & { id: string },
  now: string = new Date().toISOString()
): ExamAssignment {
  const assignment: ExamAssignment = {
    id: input.id,
    ownerId: input.ownerId,
    studentId: input.studentId,
    studentCode: input.studentCode.trim(),
    testId: input.testId,
    shareCode: input.shareCode.trim().toUpperCase(),
    title: input.title,
    firstAttemptId: null,
    score: null,
    maxScore: null,
    percentage: null,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  const sessionId = input.sessionId?.trim();
  if (sessionId) {
    assignment.sessionId = sessionId;
  }
  return assignment;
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
