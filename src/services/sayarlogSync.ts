import type {
  SkillBreakdown,
  Submission,
  SubmissionStatus,
  Test,
  TestMode,
} from '../types/sayarcheck.ts';

export interface SayarLogScoreResult {
  studentRef: string | null;
  studentName: string;
  score: number;
  totalPossibleScore: number;
  percentage: number;
  skillBreakdown: SkillBreakdown;
  status: SubmissionStatus;
  submittedAt: string;
}

export interface SayarLogExportPayload {
  examId: string;
  shareCode: string;
  shareUrl: string;
  title: string;
  mode: TestMode;
  results: SayarLogScoreResult[];
}

const SYNC_KEY_PREFIX = 'sck_live_';
const FALLBACK_ORIGIN = 'https://sayarcheck.app';

/**
 * Generates a unique, opaque integration key for SayarLog.
 * Example: sck_live_4f9c2a7d8e1b3a6c5f0d9e8b7a6c5d4e
 */
export function generateSyncKey(): string {
  const bytes = new Uint8Array(16);
  const cryptoObj = globalThis.crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${SYNC_KEY_PREFIX}${token}`;
}

function getShareOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return FALLBACK_ORIGIN;
}

/**
 * Builds a clean, SayarLog-compatible export snapshot containing exam metadata
 * and one score record per student submission.
 */
export function buildSayarLogExportPayload(
  test: Test,
  submissions: Submission[]
): SayarLogExportPayload {
  const shareCode = (test.shareCode || '').trim().toUpperCase();
  const shareUrl = `${getShareOrigin()}/t/${shareCode}`;

  return {
    examId: test.id,
    shareCode,
    shareUrl,
    title: test.title,
    mode: test.mode,
    results: submissions.map((submission) => ({
      studentRef: submission.studentRef?.trim() || null,
      studentName: submission.studentName,
      score: submission.autoScore + submission.manualScore,
      totalPossibleScore: submission.totalPossibleScore,
      percentage: submission.percentage,
      skillBreakdown: submission.skillBreakdown,
      status: submission.status,
      submittedAt: submission.submittedAt,
    })),
  };
}

export function downloadJsonFile(filename: string, data: unknown): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;

  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Downloads a JSON snapshot of all results for a test. Works in Demo Mode and
 * when connected to Firestore.
 */
export function exportResultsAsJson(
  test: Test,
  submissions: Submission[]
): SayarLogExportPayload {
  const payload = buildSayarLogExportPayload(test, submissions);
  const safeCode = (test.shareCode || test.id || 'results')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-');
  downloadJsonFile(`sayarcheck-${safeCode}-results.json`, payload);
  return payload;
}
