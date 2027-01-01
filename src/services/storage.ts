import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import {
  createSeedSubmissions,
  createSeedTests,
  DEMO_OWNER_ID,
} from '../data/seedData';
import type {
  AnswerValue,
  IntegrationConfig,
  Submission,
  TeacherProfile,
  Test,
} from '../types/sayarcheck';
import { stripUndefinedProperties } from '../utils/examAssignments';

const TESTS_KEY = 'sayarcheck_demo_tests_v1';
const SUBMISSIONS_KEY = 'sayarcheck_demo_submissions_v1';
const SEEDED_KEY = 'sayarcheck_demo_seeded_v1';
const INTEGRATION_KEY_PREFIX = 'sayarcheck_demo_integration_';
const PROFILE_KEY_PREFIX = 'sayarcheck_demo_profile_';

function getIntegrationStorageKey(ownerId: string): string {
  return `${INTEGRATION_KEY_PREFIX}${ownerId || 'demo'}_v1`;
}

function getProfileStorageKey(uid: string): string {
  return `${PROFILE_KEY_PREFIX}${uid || 'demo'}_v1`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }
}

export function ensureDemoSeeded(): void {
  if (typeof window === 'undefined') return;
  const alreadySeeded = localStorage.getItem(SEEDED_KEY) === 'true';
  const existingTests = readJson<Test[]>(TESTS_KEY, []);
  if (!alreadySeeded || existingTests.length === 0) {
    const tests = createSeedTests(DEMO_OWNER_ID);
    const submissions = createSeedSubmissions(tests, DEMO_OWNER_ID);
    writeJson(TESTS_KEY, tests);
    writeJson(SUBMISSIONS_KEY, submissions);
    localStorage.setItem(SEEDED_KEY, 'true');
    return;
  }

  // Backfill Burmese translations & Phase 3 Exam integrity settings on untouched starter tests
  const seedTests = createSeedTests(DEMO_OWNER_ID);
  let changed = false;
  const upgraded = existingTests.map((t) => {
    const seed = seedTests.find((s) => s.id === t.id);
    if (!seed) return t;
    let next = t;
    if (
      t.id === 'test-midterm-exam' &&
      t.settings.requireFullscreen === undefined
    ) {
      changed = true;
      next = {
        ...next,
        settings: {
          ...seed.settings,
          ...next.settings,
          requireFullscreen: seed.settings.requireFullscreen,
          detectTabSwitches: seed.settings.detectTabSwitches,
          maxTabSwitches: seed.settings.maxTabSwitches,
          blockCopyPaste: seed.settings.blockCopyPaste,
          shuffleOptions: seed.settings.shuffleOptions,
          autoSubmitOnLimit: seed.settings.autoSubmitOnLimit,
        },
      };
    }
    if (seed.titleMy && !next.titleMy) {
      changed = true;
      next = {
        ...next,
        titleMy: seed.titleMy,
        descriptionMy: seed.descriptionMy,
        sections: next.sections.map((sec) => {
          const seedSec = seed.sections.find((ss) => ss.id === sec.id);
          if (!seedSec) return sec;
          return {
            ...sec,
            titleMy: sec.titleMy ?? seedSec.titleMy,
            passageMy: sec.passageMy ?? seedSec.passageMy,
            questions: sec.questions.map((q) => {
              const seedQ = seedSec.questions.find((sq) => sq.id === q.id);
              if (!seedQ) return q;
              return {
                ...q,
                promptMy: q.promptMy ?? seedQ.promptMy,
                placeholderMy: q.placeholderMy ?? seedQ.placeholderMy,
                options: q.options?.map((opt) => {
                  const seedOpt = seedQ.options?.find((so) => so.id === opt.id);
                  return seedOpt ? { ...opt, textMy: opt.textMy ?? seedOpt.textMy } : opt;
                }),
              };
            }),
          };
        }),
      };
    }
    return next;
  });

  // Backfill sample integrityLog on sub-005 for returning demo sessions
  const currentSubsForBackfill = readJson<Submission[]>(SUBMISSIONS_KEY, []);
  const sub5Idx = currentSubsForBackfill.findIndex(
    (s) => s.id === 'sub-005' && !s.integrityLog
  );
  if (sub5Idx >= 0) {
    const seedSubsAll = createSeedSubmissions(seedTests, DEMO_OWNER_ID);
    const seedSub5 = seedSubsAll.find((s) => s.id === 'sub-005');
    if (seedSub5?.integrityLog) {
      const copySubs = [...currentSubsForBackfill];
      copySubs[sub5Idx] = {
        ...copySubs[sub5Idx],
        integrityLog: seedSub5.integrityLog,
      };
      writeJson(SUBMISSIONS_KEY, copySubs);
    }
  }
  // Ensure SKL305 (Phase 2 Full Skills demo test) is present in returning demo sessions
  const existingIds = new Set(upgraded.map((t) => t.id));
  const missingSeeds = seedTests.filter((s) => !existingIds.has(s.id));
  if (missingSeeds.length > 0) {
    const combined = [...missingSeeds, ...upgraded];
    writeJson(TESTS_KEY, combined);
    const seedSubs = createSeedSubmissions(combined, DEMO_OWNER_ID);
    const currentSubs = readJson<Submission[]>(SUBMISSIONS_KEY, []);
    const subIds = new Set(currentSubs.map((s) => s.id));
    const missingSubs = seedSubs.filter((s) => !subIds.has(s.id));
    if (missingSubs.length > 0) {
      writeJson(SUBMISSIONS_KEY, [...missingSubs, ...currentSubs]);
    }
    return;
  }

  if (changed) {
    writeJson(TESTS_KEY, upgraded);
  }
}

export function resetDemoData(): void {
  const tests = createSeedTests(DEMO_OWNER_ID);
  const submissions = createSeedSubmissions(tests, DEMO_OWNER_ID);
  writeJson(TESTS_KEY, tests);
  writeJson(SUBMISSIONS_KEY, submissions);
  localStorage.setItem(SEEDED_KEY, 'true');
}

function shouldUseFirestore(useDemo: boolean): boolean {
  return isFirebaseConfigured && Boolean(db) && !useDemo;
}

export async function listTests(ownerId: string, useDemo: boolean): Promise<Test[]> {
  if (shouldUseFirestore(useDemo) && db) {
    const q = query(collection(db, 'tests'), where('ownerId', '==', ownerId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Test)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  ensureDemoSeeded();
  const tests = readJson<Test[]>(TESTS_KEY, []);
  return tests
    .filter((t) => !ownerId || t.ownerId === ownerId || ownerId === DEMO_OWNER_ID)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getTestById(testId: string, useDemo: boolean): Promise<Test | null> {
  if (shouldUseFirestore(useDemo) && db) {
    const snap = await getDoc(doc(db, 'tests', testId));
    return snap.exists() ? (snap.data() as Test) : null;
  }
  ensureDemoSeeded();
  const tests = readJson<Test[]>(TESTS_KEY, []);
  return tests.find((t) => t.id === testId) ?? null;
}

export async function getTestByShareCode(shareCode: string, useDemo: boolean): Promise<Test | null> {
  const normalized = shareCode.trim().toUpperCase();
  if (!normalized) return null;

  if (shouldUseFirestore(useDemo) && db) {
    const testsRef = collection(db, 'tests');
    const publishedQuery = query(
      testsRef,
      where('shareCode', '==', normalized),
      where('status', '==', 'published'),
      limit(1)
    );
    const signedInUid = auth?.currentUser?.uid?.trim() ?? '';

    if (signedInUid) {
      const ownerQuery = query(
        testsRef,
        where('shareCode', '==', normalized),
        where('ownerId', '==', signedInUid),
        limit(1)
      );
      try {
        const ownerSnap = await getDocs(ownerQuery);
        if (!ownerSnap.empty) {
          return ownerSnap.docs[0].data() as Test;
        }
      } catch (error) {
        // The signed-in query can still be rejected by security rules; fall
        // through to the public published-only query below.
        console.warn(
          'SayarCheck: owner share-code query failed; retrying published-only query.',
          error
        );
      }
    }

    // Unauthenticated students (and fallback for signed-in non-owners) must
    // constrain status so Firestore's static query check allows the read.
    const publishedSnap = await getDocs(publishedQuery);
    if (!publishedSnap.empty) {
      return publishedSnap.docs[0].data() as Test;
    }
  }

  ensureDemoSeeded();
  const tests = readJson<Test[]>(TESTS_KEY, []);
  return tests.find((t) => t.shareCode.toUpperCase() === normalized) ?? null;
}

export async function saveTest(test: Test, useDemo: boolean): Promise<Test> {
  const updated: Test = stripUndefinedProperties({
    ...test,
    shareCode: test.shareCode.trim().toUpperCase(),
    updatedAt: new Date().toISOString(),
  });

  if (shouldUseFirestore(useDemo) && db) {
    const id = (updated.id || '').trim();
    const ownerId = (updated.ownerId || '').trim();
    if (!id) throw new Error('Cannot save test: missing test id.');
    if (!ownerId) throw new Error('Cannot save test: missing ownerId.');
    const payload = stripUndefinedProperties({
      ...updated,
      id,
      ownerId,
      title: (updated.title || '').trim() || 'Untitled Test',
      description: updated.description ?? '',
    });
    try {
      await setDoc(doc(db, 'tests', payload.id), payload);
    } catch (error) {
      console.error(
        `SayarCheck: Firestore rejected test "${payload.id}":`,
        error
      );
      throw error;
    }
    return payload;
  }

  ensureDemoSeeded();
  const tests = readJson<Test[]>(TESTS_KEY, []);
  const idx = tests.findIndex((t) => t.id === updated.id);
  if (idx >= 0) {
    tests[idx] = updated;
  } else {
    tests.unshift(updated);
  }
  writeJson(TESTS_KEY, tests);
  return updated;
}

export async function deleteTest(testId: string, useDemo: boolean): Promise<void> {
  if (shouldUseFirestore(useDemo) && db) {
    await deleteDoc(doc(db, 'tests', testId));
    return;
  }
  ensureDemoSeeded();
  const tests = readJson<Test[]>(TESTS_KEY, []).filter((t) => t.id !== testId);
  const submissions = readJson<Submission[]>(SUBMISSIONS_KEY, []).filter(
    (s) => s.testId !== testId
  );
  writeJson(TESTS_KEY, tests);
  writeJson(SUBMISSIONS_KEY, submissions);
}

export async function listSubmissionsForOwner(
  ownerId: string,
  useDemo: boolean
): Promise<Submission[]> {
  if (shouldUseFirestore(useDemo) && db) {
    const q = query(collection(db, 'submissions'), where('ownerId', '==', ownerId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Submission)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }
  ensureDemoSeeded();
  const submissions = readJson<Submission[]>(SUBMISSIONS_KEY, []);
  return submissions
    .filter((s) => !ownerId || s.ownerId === ownerId || ownerId === DEMO_OWNER_ID)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function listSubmissionsForTest(
  testId: string,
  useDemo: boolean,
  ownerId?: string
): Promise<Submission[]> {
  if (shouldUseFirestore(useDemo) && db) {
    const q = ownerId
      ? query(
          collection(db, 'submissions'),
          where('testId', '==', testId),
          where('ownerId', '==', ownerId)
        )
      : query(collection(db, 'submissions'), where('testId', '==', testId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Submission)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }
  ensureDemoSeeded();
  const submissions = readJson<Submission[]>(SUBMISSIONS_KEY, []);
  return submissions
    .filter((s) => s.testId === testId && (!ownerId || s.ownerId === ownerId))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function getSubmissionById(
  submissionId: string,
  useDemo: boolean
): Promise<Submission | null> {
  const normalized = submissionId.trim();
  if (!normalized) return null;
  if (shouldUseFirestore(useDemo) && db) {
    const snap = await getDoc(doc(db, 'submissions', normalized));
    return snap.exists() ? (snap.data() as Submission) : null;
  }
  ensureDemoSeeded();
  const submissions = readJson<Submission[]>(SUBMISSIONS_KEY, []);
  return submissions.find((s) => s.id === normalized) ?? null;
}

function normalizeSubmissionForWrite(submission: Submission): Submission {
  const id = (submission.id || '').trim();
  const testId = (submission.testId || '').trim();
  const ownerId = (submission.ownerId || '').trim();
  const studentName = (submission.studentName || '').trim() || 'Student';

  if (!id) throw new Error('Cannot save submission: missing submission id.');
  if (!testId) throw new Error('Cannot save submission: missing testId.');
  if (!ownerId) throw new Error('Cannot save submission: missing ownerId.');

  const normalized: Submission = {
    ...submission,
    id,
    testId,
    ownerId,
    studentName,
    answers: matchAnswers(submission.answers),
  };

  const studentRef =
    typeof submission.studentRef === 'string' ? submission.studentRef.trim() : '';
  if (studentRef) normalized.studentRef = studentRef;
  else delete normalized.studentRef;

  const studentCode =
    typeof submission.studentCode === 'string' ? submission.studentCode.trim() : '';
  if (studentCode) normalized.studentCode = studentCode;
  else delete normalized.studentCode;

  if (submission.integrityLog === undefined) {
    delete normalized.integrityLog;
  }
  if (submission.manualGrades === undefined) {
    delete normalized.manualGrades;
  }

  return stripUndefinedProperties(normalized);
}

function matchAnswers(
  answers: Record<string, AnswerValue> | undefined
): Record<string, AnswerValue> {
  if (!answers) return {};
  const cleaned = stripUndefinedProperties(answers);
  // Drop answer entries that were undefined so Firestore never sees them.
  const result: Record<string, AnswerValue> = {};
  for (const [questionId, value] of Object.entries(cleaned)) {
    if (value !== undefined) result[questionId] = value;
  }
  return result;
}

export async function saveSubmission(
  submission: Submission,
  useDemo: boolean
): Promise<Submission> {
  const normalized = normalizeSubmissionForWrite(submission);

  if (shouldUseFirestore(useDemo) && db) {
    try {
      await setDoc(doc(db, 'submissions', normalized.id), normalized);
    } catch (error) {
      console.error(
        `SayarCheck: Firestore rejected submission "${normalized.id}" for test "${normalized.testId}":`,
        error
      );
      throw error;
    }
    return normalized;
  }
  ensureDemoSeeded();
  const submissions = readJson<Submission[]>(SUBMISSIONS_KEY, []);
  const idx = submissions.findIndex((s) => s.id === normalized.id);
  if (idx >= 0) {
    submissions[idx] = normalized;
  } else {
    submissions.unshift(normalized);
  }
  writeJson(SUBMISSIONS_KEY, submissions);
  return normalized;
}

export function getStudentDraftKey(shareCode: string): string {
  return `sayarcheck_draft_${shareCode.trim().toUpperCase()}`;
}

export interface StudentDraft {
  studentName: string;
  studentRef?: string;
  assign?: string;
  answers: Record<string, AnswerValue>;
  flaggedIds?: string[];
  attemptSeed?: string;
  startedAt: string;
  savedAt: string;
}

export function loadStudentDraft(shareCode: string): StudentDraft | null {
  return readJson<StudentDraft | null>(getStudentDraftKey(shareCode), null);
}

export function saveStudentDraft(shareCode: string, draft: StudentDraft): void {
  writeJson(getStudentDraftKey(shareCode), draft);
}

export function clearStudentDraft(shareCode: string): void {
  try {
    localStorage.removeItem(getStudentDraftKey(shareCode));
  } catch {
    // ignore
  }
}

export async function getTeacherProfile(
  uid: string,
  useDemo: boolean
): Promise<Partial<TeacherProfile> | null> {
  if (shouldUseFirestore(useDemo) && db) {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as Partial<TeacherProfile>) : null;
  }
  if (typeof window === 'undefined') return null;
  return readJson<Partial<TeacherProfile> | null>(getProfileStorageKey(uid), null);
}

export async function saveTeacherProfile(
  profile: TeacherProfile,
  useDemo: boolean
): Promise<TeacherProfile> {
  // Keep the unified displayName/name fields in sync for backward compatibility,
  // and omit undefined optional fields so Firestore accepts the document.
  const displayName = (profile.displayName || profile.name || '').trim();
  const normalized: TeacherProfile = {
    uid: profile.uid,
    email: profile.email,
    displayName,
    name: displayName,
    isDemo: profile.isDemo,
  };
  if (profile.photoURL) normalized.photoURL = profile.photoURL;
  if (typeof profile.age === 'number' && Number.isFinite(profile.age)) {
    normalized.age = profile.age;
  }
  if (profile.gender === 'male' || profile.gender === 'female') {
    normalized.gender = profile.gender;
  }

  if (shouldUseFirestore(useDemo) && db) {
    await setDoc(doc(db, 'users', normalized.uid), normalized, { merge: true });
    return normalized;
  }
  writeJson(getProfileStorageKey(normalized.uid), normalized);
  return normalized;
}

export async function getIntegrationConfig(
  ownerId: string,
  useDemo: boolean
): Promise<IntegrationConfig | null> {
  if (shouldUseFirestore(useDemo) && db) {
    const snap = await getDoc(doc(db, 'integrations', ownerId));
    return snap.exists() ? (snap.data() as IntegrationConfig) : null;
  }
  return readJson<IntegrationConfig | null>(getIntegrationStorageKey(ownerId), null);
}

export async function saveIntegrationConfig(
  ownerId: string,
  config: IntegrationConfig,
  useDemo: boolean
): Promise<IntegrationConfig> {
  const sanitized = stripUndefinedProperties(config);
  if (shouldUseFirestore(useDemo) && db) {
    await setDoc(doc(db, 'integrations', ownerId), sanitized);
    return sanitized;
  }
  writeJson(getIntegrationStorageKey(ownerId), sanitized);
  return sanitized;
}
