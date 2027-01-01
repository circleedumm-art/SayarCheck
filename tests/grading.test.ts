import assert from 'node:assert/strict';
import {
  applyManualGrades,
  cloneQuestion,
  countWords,
  gradeQuestion,
  gradeSubmission,
} from '../src/utils/grading.ts';
import { stripUndefinedProperties } from '../src/utils/examAssignments.ts';
import {
  buildSayarLogExportPayload,
  generateSyncKey,
} from '../src/services/sayarlogSync.ts';
import { toMyanmarDigits } from '../src/utils/myanmarDigits.ts';
import {
  formatTeacherGreeting,
  getTeacherHonorific,
} from '../src/utils/honorific.ts';
import type { AnswerValue, Submission, Test } from '../src/types/sayarcheck.ts';

const sampleTest: Test = {
  id: 't1',
  ownerId: 'u1',
  title: 'Unit Test Sample',
  description: 'Checks all 10 question types (Phase 1 + Phase 2)',
  mode: 'exam',
  status: 'published',
  shareCode: 'TST001',
  settings: {
    timeLimitMinutes: 30,
    passScorePercent: 60,
    shuffleQuestions: false,
    showInstantFeedback: false,
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  sections: [
    {
      id: 's1',
      title: 'Auto Section',
      skill: 'vocabulary',
      questions: [
        {
          id: 'q1',
          type: 'mcq_single',
          skill: 'vocabulary',
          prompt: 'Pick A',
          points: 2,
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
          correctAnswers: ['a'],
        },
        {
          id: 'q2',
          type: 'mcq_multi',
          skill: 'vocabulary',
          prompt: 'Pick A and C',
          points: 3,
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
            { id: 'c', text: 'C' },
          ],
          correctAnswers: ['a', 'c'],
        },
        {
          id: 'q3',
          type: 'short_answer',
          skill: 'reading',
          prompt: 'Synonym for stopover',
          points: 2,
          correctAnswers: ['layover'],
          acceptedVariants: ['a layover', 'stop over'],
        },
        {
          id: 'q4',
          type: 'dropdown',
          skill: 'grammar',
          prompt: 'They ___ ready.',
          points: 3,
          options: [
            { id: 'x', text: 'were' },
            { id: 'y', text: 'was' },
          ],
          correctAnswers: ['x'],
        },
        {
          id: 'q_tfng',
          type: 'true_false_ng',
          skill: 'reading',
          prompt: 'The author mentions train prices.',
          points: 2,
          correctAnswers: ['not_given'],
        },
        {
          id: 'q_match',
          type: 'matching',
          skill: 'vocabulary',
          prompt: 'Match synonyms',
          points: 4,
          pairs: [
            { id: 'p1', left: 'fast', right: 'quick' },
            { id: 'p2', left: 'happy', right: 'glad' },
            { id: 'p3', left: 'begin', right: 'start' },
            { id: 'p4', left: 'tiny', right: 'small' },
          ],
        },
        {
          id: 'q_order',
          type: 'reordering',
          skill: 'grammar',
          prompt: 'Order the sentence',
          points: 3,
          sequenceItems: [
            { id: 'w1', text: 'She' },
            { id: 'w2', text: 'drinks' },
            { id: 'w3', text: 'tea' },
          ],
        },
        {
          id: 'q_wb',
          type: 'word_bank',
          skill: 'grammar',
          prompt: 'Fill in the blanks',
          points: 4,
          sentenceTemplate: 'She ___ to school every ___.',
          wordBank: ['goes', 'morning', 'went', 'yesterday'],
          correctAnswers: ['goes', 'morning'],
        },
      ],
    },
    {
      id: 's2',
      title: 'Manual Section',
      skill: 'writing',
      questions: [
        {
          id: 'q5',
          type: 'long_answer',
          skill: 'writing',
          prompt: 'Write a paragraph.',
          points: 10,
        },
        {
          id: 'q_speak',
          type: 'audio_response',
          skill: 'speaking',
          prompt: 'Describe your morning routine.',
          points: 5,
          maxRecordSeconds: 60,
        },
      ],
    },
  ],
};

// 1. Word counting
assert.equal(countWords(''), 0);
assert.equal(countWords('   hello   world  again '), 3);

// 2. Phase 1 auto-grading
assert.equal(gradeQuestion(sampleTest.sections[0].questions[0], 'a').earned, 2);
assert.equal(gradeQuestion(sampleTest.sections[0].questions[1], ['c', 'a']).earned, 3);
assert.equal(gradeQuestion(sampleTest.sections[0].questions[1], ['a']).earned, 0);
assert.equal(gradeQuestion(sampleTest.sections[0].questions[2], '  LAYOVER ').earned, 2);
assert.equal(gradeQuestion(sampleTest.sections[0].questions[2], 'A  Layover').earned, 2);
assert.equal(gradeQuestion(sampleTest.sections[0].questions[3], 'x').earned, 3);

// 3. Phase 2 True/False/Not Given
const tfngQ = sampleTest.sections[0].questions[4];
assert.equal(gradeQuestion(tfngQ, 'not_given').earned, 2);
assert.equal(gradeQuestion(tfngQ, 'NOT_GIVEN').isCorrect, true);
assert.equal(gradeQuestion(tfngQ, 'true').earned, 0);

// 4. Phase 2 Matching (supports partial credit)
const matchQ = sampleTest.sections[0].questions[5];
const matchPartial = gradeQuestion(matchQ, {
  p1: 'p1',
  p2: 'p2',
  p3: 'p4',
  p4: 'p3',
});
assert.equal(matchPartial.earned, 2);
assert.equal(matchPartial.isCorrect, false);
assert.deepEqual(matchPartial.partialDetail, { correctCount: 2, totalCount: 4 });
assert.equal(
  gradeQuestion(matchQ, { p1: 'p1', p2: 'p2', p3: 'p3', p4: 'p4' }).isCorrect,
  true
);

// 5. Phase 2 Reordering (exact sequence)
const orderQ = sampleTest.sections[0].questions[6];
assert.equal(gradeQuestion(orderQ, ['w1', 'w2', 'w3']).earned, 3);
assert.equal(gradeQuestion(orderQ, ['w1', 'w3', 'w2']).earned, 0);

// 6. Phase 2 Word Bank (per-blank case-insensitive partial credit)
const wbQ = sampleTest.sections[0].questions[7];
const wbPartial = gradeQuestion(wbQ, ['GOES', 'yesterday']);
assert.equal(wbPartial.earned, 2);
assert.equal(wbPartial.isCorrect, false);
assert.equal(gradeQuestion(wbQ, [' goes ', 'Morning']).earned, 4);

// 7. Full submission flags pending_review with audio_response + long_answer
const answers: Record<string, AnswerValue> = {
  q1: 'a',
  q2: ['c', 'a'],
  q3: 'a layover',
  q4: 'x',
  q_tfng: 'not_given',
  q_match: { p1: 'p1', p2: 'p2', p3: 'p3', p4: 'p4' },
  q_order: ['w1', 'w2', 'w3'],
  q_wb: ['goes', 'morning'],
  q5: 'This is my thoughtful essay response.',
  q_speak: { audioDataUrl: 'data:audio/webm;base64,AAA=', durationSeconds: 18 },
};
const pending = gradeSubmission(sampleTest, answers);
assert.equal(pending.autoScore, 23);
assert.equal(pending.manualScore, 0);
assert.equal(pending.totalPossibleScore, 38);
assert.equal(pending.status, 'pending_review');
assert.equal(pending.skillBreakdown.speaking.total, 5);
assert.equal(pending.skillBreakdown.speaking.earned, 0);

// 8. Partial manual grade keeps pending_review until both essay & speaking are graded
const submission: Submission = {
  id: 'sub1',
  testId: sampleTest.id,
  ownerId: 'u1',
  studentName: 'Test Student',
  answers,
  ...pending,
  startedAt: new Date().toISOString(),
  submittedAt: new Date().toISOString(),
};
const halfGraded = applyManualGrades(sampleTest, submission, {
  q5: { score: 8, feedback: 'Well structured!' },
});
assert.equal(halfGraded.status, 'pending_review');
assert.equal(halfGraded.manualScore, 8);

// 9. Grading both essay + audio_response transitions to 'graded'
const fullyGraded = applyManualGrades(sampleTest, submission, {
  q5: { score: 8, feedback: 'Well structured!' },
  q_speak: { score: 4, feedback: 'Clear pronunciation!' },
});
assert.equal(fullyGraded.status, 'graded');
assert.equal(fullyGraded.manualScore, 12);
assert.equal(fullyGraded.skillBreakdown.speaking.earned, 4);
assert.equal(fullyGraded.skillBreakdown.writing.earned, 8);
assert.equal(fullyGraded.percentage, Math.round((35 / 38) * 100));

// 10. Phase 4 SayarLog sync key generation
const keyA = generateSyncKey();
const keyB = generateSyncKey();
assert.match(keyA, /^sck_live_[a-f0-9]{32}$/);
assert.match(keyB, /^sck_live_[a-f0-9]{32}$/);
assert.notEqual(keyA, keyB);

// 11. Phase 4 SayarLog export payload schema
const gradedSubmission: Submission = {
  ...fullyGraded,
  studentRef: 'stu_123',
};
const payload = buildSayarLogExportPayload(sampleTest, [gradedSubmission]);
assert.equal(payload.examId, 't1');
assert.equal(payload.shareCode, 'TST001');
assert.match(payload.shareUrl, /\/t\/TST001$/);
assert.equal(payload.title, 'Unit Test Sample');
assert.equal(payload.mode, 'exam');
assert.equal(payload.results.length, 1);
assert.deepEqual(payload.results[0], {
  studentRef: 'stu_123',
  studentName: 'Test Student',
  score: 35,
  totalPossibleScore: 38,
  percentage: Math.round((35 / 38) * 100),
  skillBreakdown: fullyGraded.skillBreakdown,
  status: 'graded',
  submittedAt: fullyGraded.submittedAt,
});

// Missing student ref is exported as null for clean SayarLog matching
const noRefPayload = buildSayarLogExportPayload(sampleTest, [submission]);
assert.equal(noRefPayload.results[0].studentRef, null);

// 12. Phase 5 Myanmar numerals utility
assert.equal(toMyanmarDigits(0), '၀');
assert.equal(toMyanmarDigits(1234567890), '၁၂၃၄၅၆၇၈၉၀');
assert.equal(toMyanmarDigits('Score 87% · 3/10'), 'Score ၈၇% · ၃/၁၀');
assert.equal(toMyanmarDigits('No digits here'), 'No digits here');

// 13. Teacher honorifics & profile greetings
assert.deepEqual(getTeacherHonorific('male'), { en: 'Sayar', my: 'ဆရာ' });
assert.deepEqual(getTeacherHonorific(), { en: 'Sayar', my: 'ဆရာ' });
assert.deepEqual(getTeacherHonorific('female'), { en: 'Sayarma', my: 'ဆရာမ' });

assert.equal(
  formatTeacherGreeting({ displayName: 'Peter', gender: 'male' }, 'en'),
  'Mingalabar, Sayar Peter!'
);
assert.equal(
  formatTeacherGreeting({ displayName: '', gender: 'female' }, 'en'),
  'Mingalabar, Sayarma!'
);
assert.equal(
  formatTeacherGreeting({ displayName: 'Peter', gender: 'male' }, 'my'),
  'မင်္ဂလာပါ ဆရာ Peter!'
);
assert.equal(
  formatTeacherGreeting({ displayName: '', gender: 'female' }, 'my'),
  'မင်္ဂလာပါ ဆရာမ!'
);
assert.equal(
  formatTeacherGreeting({ displayName: 'Sayar Demo Teacher', gender: 'male' }, 'en'),
  'Mingalabar, Sayar Demo!'
);


// 14. Question duplication creates a deep clone with fresh nested ids
const originalQ = sampleTest.sections[0].questions[0];
const clonedQ = cloneQuestion(originalQ);
assert.notEqual(clonedQ, originalQ);
assert.notEqual(clonedQ.id, originalQ.id);
assert.equal(clonedQ.prompt, originalQ.prompt);
assert.equal(clonedQ.type, originalQ.type);
assert.equal(clonedQ.points, originalQ.points);
assert.notEqual(clonedQ.options?.[0], originalQ.options?.[0]);
assert.notEqual(clonedQ.options?.[0].id, originalQ.options?.[0].id);
assert.notEqual(clonedQ.options?.[1].id, originalQ.options?.[1].id);
assert.deepEqual(clonedQ.correctAnswers, [clonedQ.options?.[0].id]);
assert.deepEqual(originalQ.correctAnswers, ['a']);
if (clonedQ.options?.[0]) clonedQ.options[0].text = 'Changed clone';
assert.equal(originalQ.options?.[0].text, 'A');

const clonedMatching = cloneQuestion(sampleTest.sections[0].questions[5]);
assert.equal(clonedMatching.pairs?.length, 4);
assert.ok(
  clonedMatching.pairs?.every(
    (pair, idx) => pair.id !== sampleTest.sections[0].questions[5].pairs?.[idx].id
  )
);
const clonedReordering = cloneQuestion(sampleTest.sections[0].questions[6]);
assert.equal(clonedReordering.sequenceItems?.length, 3);
assert.ok(
  clonedReordering.sequenceItems?.every(
    (item, idx) =>
      item.id !== sampleTest.sections[0].questions[6].sequenceItems?.[idx].id
  )
);

// 15. Firestore sanitizer strips undefined recursively (objects + arrays)
const dirtySubmission = {
  id: 'sub_clean',
  testId: 't1',
  ownerId: 'u1',
  studentName: 'Student',
  studentRef: undefined,
  answers: {
    q1: 'a',
    q2: undefined,
    q_speak: {
      audioDataUrl: 'data:audio/webm;base64,AAA=',
      durationSeconds: 4,
      mimeType: undefined,
    },
    q_multi: ['a', undefined, 'b'],
  },
};
const cleanedSubmission = stripUndefinedProperties(dirtySubmission);
assert.equal('studentRef' in cleanedSubmission, false);
assert.equal('q2' in cleanedSubmission.answers, false);
assert.deepEqual(cleanedSubmission.answers.q_speak, {
  audioDataUrl: 'data:audio/webm;base64,AAA=',
  durationSeconds: 4,
});
assert.deepEqual(cleanedSubmission.answers.q_multi, ['a', 'b']);

console.log('✅ All SayarCheck Phase 1 + Phase 2 + Phase 4 + Phase 5 + Profile integration tests passed!');
