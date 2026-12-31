import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import type {
  ExamAssignment,
  SayarLogStudent,
  Submission,
} from '../types/sayarcheck';
import { generateId } from '../utils/grading';
import {
  buildCheckedGradeUpdate,
  buildExamAssignmentPayload,
  buildFirstAttemptUpdate,
  isFirstAttemptAllowed,
  isLinkedFirstAttempt,
  stripUndefinedProperties,
  type CreateExamAssignmentInput,
} from '../utils/examAssignments';

const ASSIGNMENTS_KEY = 'sayarcheck_demo_exam_assignments_v1';
const STUDENTS_KEY = 'sayarcheck_demo_sayarlog_students_v1';

function useFirestore(useDemo: boolean): boolean {
  return isFirebaseConfigured && Boolean(db) && !useDemo;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }
}

export async function listSayarLogStudents(
  ownerId: string,
  useDemo: boolean
): Promise<SayarLogStudent[]> {
  if (useFirestore(useDemo) && db) {
    const q = query(collection(db, 'students'), where('ownerId', '==', ownerId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as SayarLogStudent)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }
  return readJson<SayarLogStudent[]>(STUDENTS_KEY, [])
    .filter((student) => student.ownerId === ownerId)
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function createExamAssignment(
  input: CreateExamAssignmentInput,
  useDemo: boolean
): Promise<ExamAssignment> {
  const id = input.id?.trim() || generateId('assign');
  const studentId = (input.studentId || '').trim();
  const studentCode = (input.studentCode || '').trim() || studentId;
  const assignment = stripUndefinedProperties(
    buildExamAssignmentPayload({ ...input, id, studentId, studentCode })
  );

  if (useFirestore(useDemo) && db) {
    try {
      await setDoc(doc(db, 'examAssignments', assignment.id), assignment);
      return assignment;
    } catch (error) {
      console.error(
        `SayarCheck: failed to create exam assignment "${assignment.id}" in Firestore.`,
        error
      );
      throw error;
    }
  }

  const assignments = readJson<ExamAssignment[]>(ASSIGNMENTS_KEY, []);
  const idx = assignments.findIndex((item) => item.id === assignment.id);
  if (idx >= 0) {
    assignments[idx] = assignment;
  } else {
    assignments.unshift(assignment);
  }
  writeJson(ASSIGNMENTS_KEY, assignments);
  return assignment;
}

export async function recordFirstAttemptOnAssignment(
  assignmentId: string,
  submission: Submission,
  useDemo: boolean
): Promise<boolean> {
  if (!assignmentId) return false;

  if (useFirestore(useDemo) && db) {
    const ref = doc(db, 'examAssignments', assignmentId);
    let didUpdate = false;
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) return;
      const current = snap.data() as Partial<ExamAssignment>;
      if (!isFirstAttemptAllowed(current.firstAttemptId)) return;
      transaction.update(ref, {
        firstAttemptId: submission.id,
        ...buildFirstAttemptUpdate(submission),
      });
      didUpdate = true;
    });
    return didUpdate;
  }

  const assignments = readJson<ExamAssignment[]>(ASSIGNMENTS_KEY, []);
  const idx = assignments.findIndex((item) => item.id === assignmentId);
  if (idx < 0) return false;
  const current = assignments[idx];
  if (!isFirstAttemptAllowed(current.firstAttemptId)) return false;
  assignments[idx] = {
    ...current,
    firstAttemptId: submission.id,
    ...buildFirstAttemptUpdate(submission),
  };
  writeJson(ASSIGNMENTS_KEY, assignments);
  return true;
}

export async function updateCheckedGradeOnAssignment(
  assignmentId: string,
  submission: Submission,
  useDemo: boolean
): Promise<boolean> {
  if (!assignmentId) return false;

  if (useFirestore(useDemo) && db) {
    const ref = doc(db, 'examAssignments', assignmentId);
    let didUpdate = false;
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) return;
      const current = snap.data() as Partial<ExamAssignment>;
      if (!isLinkedFirstAttempt(current.firstAttemptId, submission.id)) return;
      transaction.update(ref, { ...buildCheckedGradeUpdate(submission) });
      didUpdate = true;
    });
    return didUpdate;
  }

  const assignments = readJson<ExamAssignment[]>(ASSIGNMENTS_KEY, []);
  const idx = assignments.findIndex((item) => item.id === assignmentId);
  if (idx < 0) return false;
  const current = assignments[idx];
  if (!isLinkedFirstAttempt(current.firstAttemptId, submission.id)) return false;
  assignments[idx] = {
    ...current,
    ...buildCheckedGradeUpdate(submission),
  };
  writeJson(ASSIGNMENTS_KEY, assignments);
  return true;
}

export async function listAssignmentsByFirstAttempt(
  submissionId: string,
  useDemo: boolean,
  ownerId?: string
): Promise<ExamAssignment[]> {
  if (!submissionId) return [];

  if (useFirestore(useDemo) && db) {
    const q = ownerId
      ? query(
          collection(db, 'examAssignments'),
          where('firstAttemptId', '==', submissionId),
          where('ownerId', '==', ownerId)
        )
      : query(
          collection(db, 'examAssignments'),
          where('firstAttemptId', '==', submissionId)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ExamAssignment)
      .filter((item) => !ownerId || item.ownerId === ownerId);
  }

  return readJson<ExamAssignment[]>(ASSIGNMENTS_KEY, []).filter(
    (item) =>
      item.firstAttemptId === submissionId && (!ownerId || item.ownerId === ownerId)
  );
}
