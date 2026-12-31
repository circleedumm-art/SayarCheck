import assert from 'node:assert/strict';
import {
  buildCheckedGradeUpdate,
  buildExamAssignmentPayload,
  buildFirstAttemptUpdate,
  calculateAssignmentPercentage,
  formatIntegrationError,
  getSafeReturnTo,
  isFirstAttemptAllowed,
  isLinkedFirstAttempt,
  mapSubmissionToAssignmentGrade,
  stripUndefinedProperties,
} from '../src/utils/examAssignments.ts';

// 1. Assignment payload matches the shared SayarLog contract with initial nulls.
const now = '2026-12-31T10:00:00.000Z';
const payload = buildExamAssignmentPayload(
  {
    id: 'assign_1',
    ownerId: 'teacher_1',
    studentId: 'student_1',
    studentCode: 'STU-001',
    sessionId: 'session_9',
    testId: 'test_1',
    shareCode: ' exm509 ',
    title: 'Midterm English Exam',
  },
  now
);
assert.deepEqual(payload, {
  id: 'assign_1',
  ownerId: 'teacher_1',
  studentId: 'student_1',
  studentCode: 'STU-001',
  sessionId: 'session_9',
  testId: 'test_1',
  shareCode: 'EXM509',
  title: 'Midterm English Exam',
  firstAttemptId: null,
  score: null,
  maxScore: null,
  percentage: null,
  status: 'pending',
  createdAt: now,
  updatedAt: now,
});

// Optional sessionId is omitted rather than stored as undefined.
const withoutSession = buildExamAssignmentPayload(
  {
    id: 'assign_2',
    ownerId: 'teacher_1',
    studentId: 'student_2',
    studentCode: '',
    testId: 'test_1',
    shareCode: 'EXM510',
    title: 'Quiz',
  },
  now
);
assert.equal('sessionId' in withoutSession, false);
assert.equal(withoutSession.studentCode, 'student_2');
assert.equal(
  Object.values(withoutSession).some((value) => value === undefined),
  false
);

// Empty/whitespace sessionId and studentCode values are sanitized safely.
const withBlankFields = buildExamAssignmentPayload(
  {
    id: 'assign_3',
    ownerId: 'teacher_1',
    studentId: 'student_3',
    studentCode: '   ',
    sessionId: '   ',
    testId: 'test_1',
    shareCode: 'exm511',
    title: 'Quiz',
  },
  now
);
assert.equal('sessionId' in withBlankFields, false);
assert.equal(withBlankFields.studentCode, 'student_3');
assert.equal(withBlankFields.shareCode, 'EXM511');

// Undefined properties are stripped recursively before Firestore writes.
const stripped = stripUndefinedProperties({
  id: 'assign_4',
  sessionId: undefined,
  nested: { keep: 'yes', drop: undefined },
});
assert.deepEqual(stripped, { id: 'assign_4', nested: { keep: 'yes' } });
assert.equal('sessionId' in stripped, false);

// Error formatting includes both the code and message when available.
assert.equal(
  formatIntegrationError({
    code: 'permission-denied',
    message: 'Missing or insufficient permissions.',
  }),
  'permission-denied: Missing or insufficient permissions.'
);
assert.equal(
  formatIntegrationError({ message: 'Only a message.' }),
  'Only a message.'
);
assert.equal(formatIntegrationError(null, 'Fallback message.'), 'Fallback message.');

// 2. First-attempt guard: only null allows the first write.
assert.equal(isFirstAttemptAllowed(null), true);
assert.equal(isFirstAttemptAllowed(undefined), true);
assert.equal(isFirstAttemptAllowed('sub_1'), false);

const submission = {
  id: 'sub_1',
  autoScore: 24,
  manualScore: 0,
  totalPossibleScore: 40,
};
assert.deepEqual(mapSubmissionToAssignmentGrade(submission), {
  score: 24,
  maxScore: 40,
  percentage: 60,
});
assert.equal(calculateAssignmentPercentage(0, 0), 0);
assert.equal(calculateAssignmentPercentage(35, 38), 92);

assert.deepEqual(buildFirstAttemptUpdate(submission, now), {
  score: 24,
  maxScore: 40,
  percentage: 60,
  status: 'submitted',
  updatedAt: now,
});
assert.deepEqual(
  buildCheckedGradeUpdate(
    { autoScore: 24, manualScore: 11, totalPossibleScore: 40 },
    now
  ),
  {
    score: 35,
    maxScore: 40,
    percentage: 88,
    status: 'checked',
    updatedAt: now,
  }
);

// Checked grade updates are limited to the recorded first attempt.
assert.equal(isLinkedFirstAttempt('sub_1', 'sub_1'), true);
assert.equal(isLinkedFirstAttempt('sub_2', 'sub_1'), false);
assert.equal(isLinkedFirstAttempt(null, 'sub_1'), false);

// 3. Safe returnTo validation.
assert.equal(
  getSafeReturnTo('/results/test_1?submission=sub_1', 'https://sayarcheck.app'),
  '/results/test_1?submission=sub_1'
);
assert.equal(
  getSafeReturnTo('https://sayarlog.app/exams/1', 'https://sayarcheck.app'),
  'https://sayarlog.app/exams/1'
);
assert.equal(
  getSafeReturnTo('http://localhost:5173/exams/1', 'http://localhost:5173'),
  'http://localhost:5173/exams/1'
);
assert.equal(
  getSafeReturnTo('http://127.0.0.1:3000/return', 'http://localhost:5173'),
  'http://127.0.0.1:3000/return'
);
assert.equal(
  getSafeReturnTo('https://sayarcheck.app/builder/new', 'https://sayarcheck.app'),
  'https://sayarcheck.app/builder/new'
);
assert.equal(getSafeReturnTo('javascript:alert(1)'), null);
assert.equal(getSafeReturnTo('data:text/html,<h1>x</h1>'), null);
assert.equal(getSafeReturnTo('//evil.example/path'), null);
assert.equal(getSafeReturnTo('http://example.com/path', 'https://sayarcheck.app'), null);
assert.equal(getSafeReturnTo('https://user:pass@example.com/path'), null);
assert.equal(getSafeReturnTo(''), null);
assert.equal(getSafeReturnTo(null), null);

console.log('✅ All exam assignment integration tests passed!');
