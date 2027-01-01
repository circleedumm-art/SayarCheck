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
  buildQuizGenerationPrompt,
  normalizeGeneratedQuiz,
  parsePastedQuizJson,
} from '../src/services/aiQuizGenerator.ts';
import {
  formatTeacherGreeting,
  getTeacherHonorific,
} from '../src/utils/honorific.ts';
import type { AnswerValue, Submission, Test } from '../src/types/sayarcheck.ts';
import {
  calculateLivePoints,
  computeAnswerDistribution,
  computeRealtimeLeaderboard,
  getAnsweredCountForQuestion,
  isLiveAnswerCorrect,
  type LivePlayerRecord,
} from '../src/utils/liveScoring.ts';
import {
  DEFAULT_SOUND_PREFERENCES,
  SOUND_PREFS_STORAGE_KEY,
  effectiveSoundPreferences,
  isSoundAllowedForTestMode,
  soundEngine,
} from '../src/utils/soundEngine.ts';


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

// 16. AI quiz output normalizes into strict Question objects with fresh IDs
const aiRawPayload = {
  passageTitle: 'A Trip to Bagan',
  passageText: 'Last summer, Aung travelled to Bagan with his family.',
  questions: [
    {
      id: 'q_1',
      type: 'multiple_choice',
      skill: 'reading',
      prompt: 'Where did Aung travel?',
      points: 2,
      options: [
        { id: 'opt_1', text: 'Bagan', textMy: 'ပုဂံ' },
        { id: 'opt_2', text: 'Yangon', textMy: 'ရန်ကုန်' },
        { id: 'opt_3', text: 'Mandalay', textMy: 'မန္တလေး' },
      ],
      correctAnswers: ['A'],
      hint: 'Look at the first sentence.',
      explanation: 'The passage says Aung travelled to Bagan.',
      hintMy: 'ပထမစာကြောင်းကို ကြည့်ပါ။',
      explanationMy: 'စာပိုဒ်တွင် အောင်သည် ပုဂံသို့ ခရီးသွားခဲ့သည်ဟု ဖော်ပြထားသည်။',
    },
    {
      id: 'q_2',
      type: 'tfng',
      skill: 'reading',
      prompt: 'Aung travelled alone.',
      points: 2,
      correct_answers: ['Not Given'],
    },
    {
      id: 'q_3',
      type: 'short_answer',
      skill: 'vocabulary',
      prompt: 'Which word means a short stay?',
      correctAnswers: ['stopover'],
      acceptedVariants: 'layover, stop over',
    },
    {
      id: 'q_4',
      type: 'matching',
      skill: 'vocabulary',
      prompt: 'Match the words with their meanings.',
      pairs: [
        { id: 'p1', left: 'ancient', right: 'very old' },
        { id: 'p2', left: 'journey', right: 'a trip' },
        { id: 'p3', left: 'temple', right: 'a place of worship' },
      ],
    },
    {
      id: 'q_5',
      type: 'word_bank',
      skill: 'grammar',
      prompt: 'Complete the sentence.',
      sentenceTemplate: 'Aung ___ to Bagan last summer.',
      wordBank: ['went', 'go', 'gone'],
      correctAnswers: ['went'],
    },
  ],
};

const normalizedAi = normalizeGeneratedQuiz(aiRawPayload, {
  languageMode: 'both',
  allowedTypes: ['mcq_single', 'true_false_ng', 'short_answer', 'matching', 'word_bank'],
});
assert.equal(normalizedAi.questions.length, 5);
assert.equal(normalizedAi.passageTitle, 'A Trip to Bagan');
assert.ok(normalizedAi.passageText?.includes('Aung'));

const aiMcq = normalizedAi.questions[0];
assert.equal(aiMcq.type, 'mcq_single');
assert.notEqual(aiMcq.id, 'q_1');
assert.match(aiMcq.id, /^q_/);
assert.equal(aiMcq.options?.length, 3);
assert.equal(aiMcq.correctAnswers?.length, 1);
assert.equal(aiMcq.options?.[0].text, 'Bagan');
assert.equal(aiMcq.options?.[0].textMy, 'ပုဂံ');
assert.equal(aiMcq.correctAnswers?.[0], aiMcq.options?.[0].id);
assert.ok(aiMcq.options?.every((option) => /^opt_/.test(option.id)));
assert.equal(aiMcq.points, 2);
assert.equal(aiMcq.skill, 'reading');
assert.equal(aiMcq.hint, 'Look at the first sentence.');
assert.equal(aiMcq.explanationMy, 'စာပိုဒ်တွင် အောင်သည် ပုဂံသို့ ခရီးသွားခဲ့သည်ဟု ဖော်ပြထားသည်။');

const aiTfng = normalizedAi.questions[1];
assert.equal(aiTfng.type, 'true_false_ng');
assert.deepEqual(aiTfng.correctAnswers, ['not_given']);

const aiShort = normalizedAi.questions[2];
assert.equal(aiShort.type, 'short_answer');
assert.deepEqual(aiShort.correctAnswers, ['stopover']);
assert.deepEqual(aiShort.acceptedVariants, ['layover', 'stop over']);

const aiMatching = normalizedAi.questions[3];
assert.equal(aiMatching.type, 'matching');
assert.equal(aiMatching.pairs?.length, 3);
assert.ok(aiMatching.pairs?.every((pair) => pair.id !== 'p1' && /^pair_/.test(pair.id)));
assert.equal(aiMatching.pairs?.[0].left, 'ancient');
assert.equal(aiMatching.pairs?.[0].right, 'very old');

const aiWordBank = normalizedAi.questions[4];
assert.equal(aiWordBank.type, 'word_bank');
assert.equal(aiWordBank.sentenceTemplate, 'Aung ___ to Bagan last summer.');
assert.deepEqual(aiWordBank.wordBank, ['went', 'go', 'gone']);
assert.deepEqual(aiWordBank.correctAnswers, ['went']);

// All generated ids must be unique across questions and nested items.
const aiIds = normalizedAi.questions.flatMap((question) => [
  question.id,
  ...(question.options ?? []).map((option) => option.id),
  ...(question.pairs ?? []).map((pair) => pair.id),
]);
assert.equal(new Set(aiIds).size, aiIds.length);

// Normalizing the same payload again must produce fresh, non-colliding IDs.
const normalizedAiAgain = normalizeGeneratedQuiz(aiRawPayload, { languageMode: 'en' });
assert.equal(normalizedAiAgain.questions.length, 5);
assert.notEqual(normalizedAiAgain.questions[0].id, normalizedAi.questions[0].id);
assert.notEqual(
  normalizedAiAgain.questions[0].options?.[0].id,
  normalizedAi.questions[0].options?.[0].id
);
assert.equal(normalizedAiAgain.questions[0].options?.[0].textMy, undefined);
assert.equal('textMy' in (normalizedAiAgain.questions[0].options?.[0] ?? {}), false);
assert.equal(normalizedAiAgain.questions[0].promptMy, undefined);

// Unsupported types are filtered out and malformed entries are skipped safely.
const filteredAi = normalizeGeneratedQuiz(
  {
    questions: [
      { id: 'x', type: 'multiple_choice', prompt: 'Valid', options: ['A', 'B'], answer: 'A' },
      { id: 'y', type: 'matching', prompt: 'Too few pairs', pairs: [{ left: 'a', right: 'b' }] },
      { id: 'z', type: 'short_answer', prompt: 'Missing answer' },
      { id: 'bad', type: 'unknown_type', prompt: 'Ignored' },
    ],
  },
  { allowedTypes: ['mcq_single', 'short_answer'] }
);
assert.equal(filteredAi.questions.length, 1);
assert.equal(filteredAi.questions[0].type, 'mcq_single');
assert.equal(filteredAi.questions[0].options?.length, 2);
assert.equal(filteredAi.questions[0].correctAnswers?.[0], filteredAi.questions[0].options?.[0].id);

// 17. Copy-Prompt Mode: prompt builder includes requested settings and schema
const copyPrompt = buildQuizGenerationPrompt({
  sourceMode: 'prompt',
  prompt: 'Grade 8 quiz about a school trip to Bagan and travel vocabulary.',
  cefrLevel: 'B2',
  skillFocus: 'grammar',
  questionCount: 7,
  questionTypes: ['mcq_single', 'short_answer', 'matching'],
  languageMode: 'both',
  includePassage: true,
});
assert.ok(copyPrompt.includes('B2'));
assert.ok(copyPrompt.includes('exactly 7'));
assert.ok(copyPrompt.includes('mcq_single'));
assert.ok(copyPrompt.includes('short_answer'));
assert.ok(copyPrompt.includes('matching'));
assert.ok(copyPrompt.includes('both'));
assert.ok(copyPrompt.includes('passageTitle'));
assert.ok(copyPrompt.includes('passageText'));
assert.ok(copyPrompt.includes('"questions"'));
assert.ok(copyPrompt.includes('"correctAnswers"'));
assert.ok(copyPrompt.includes('Grade 8 quiz about a school trip to Bagan'));
assert.ok(/raw JSON only/i.test(copyPrompt));
assert.ok(copyPrompt.trim().endsWith('Return raw JSON only — no commentary, no extra prose.'));

const sourcePrompt = buildQuizGenerationPrompt({
  sourceMode: 'text',
  prompt: 'Focus on inference.',
  sourceText: 'Aung travelled to Bagan last summer.',
  cefrLevel: 'A1',
  skillFocus: 'reading',
  questionCount: 3,
  questionTypes: ['true_false_ng'],
  languageMode: 'my',
  includePassage: false,
});
assert.ok(sourcePrompt.includes('Aung travelled to Bagan last summer.'));
assert.ok(sourcePrompt.includes('Focus on inference.'));
assert.ok(sourcePrompt.includes('A1'));
assert.ok(sourcePrompt.includes('true_false_ng'));

// 18. Copy-Prompt Mode: defensive pasted-JSON parsing
const rawJsonReply = JSON.stringify(aiRawPayload);
const parsedRaw = parsePastedQuizJson(rawJsonReply, { languageMode: 'both' });
assert.equal(parsedRaw.questions.length, 5);
assert.notEqual(parsedRaw.questions[0].id, 'q_1');
assert.match(parsedRaw.questions[0].id, /^q_/);
assert.equal(parsedRaw.questions[0].correctAnswers?.[0], parsedRaw.questions[0].options?.[0].id);

const fencedJsonReply = '```json\n' + JSON.stringify(aiRawPayload, null, 2) + '\n```';
const parsedFenced = parsePastedQuizJson(fencedJsonReply, { languageMode: 'en' });
assert.equal(parsedFenced.questions.length, 5);
assert.equal('textMy' in (parsedFenced.questions[0].options?.[0] ?? {}), false);

const commentaryReply =
  'Sure! Here is your quiz JSON:\n\n' +
  JSON.stringify({ questions: aiRawPayload.questions.slice(0, 2) }) +
  '\n\nHope this helps — good luck with class!';
const parsedCommentary = parsePastedQuizJson(commentaryReply, { languageMode: 'en' });
assert.equal(parsedCommentary.questions.length, 2);
assert.equal(parsedCommentary.questions[0].type, 'mcq_single');

const arrayReply = 'Here you go: ' + JSON.stringify([aiRawPayload.questions[0]]) + ' Done.';
const parsedArray = parsePastedQuizJson(arrayReply);
assert.equal(parsedArray.questions.length, 1);

assert.throws(
  () => parsePastedQuizJson('Sorry, I cannot help with that.'),
  /Couldn't find valid JSON — make sure you copied the full reply\./
);
assert.throws(
  () => parsePastedQuizJson('{"questions": [ { "type": "mcq_single", '),
  /Couldn't parse the pasted JSON/
);
assert.throws(() => parsePastedQuizJson('   '), /Paste the AI JSON reply/);
assert.throws(
  () => parsePastedQuizJson('{"questions": []}'),
  /didn't contain any usable SayarCheck questions/
);


// 19. Live Group Play — speed-based scoring, leaderboard & distributions
assert.equal(calculateLivePoints(true, 0, 20_000), 1000);
assert.equal(calculateLivePoints(true, 10_000, 20_000), 750);
assert.equal(calculateLivePoints(true, 20_000, 20_000), 500);
assert.equal(calculateLivePoints(true, 35_000, 20_000), 500, 'elapsed time clamps to duration');
assert.equal(calculateLivePoints(true, -500, 20_000), 1000, 'negative elapsed clamps to 0');
assert.equal(calculateLivePoints(false, 0, 20_000), 0, 'wrong answers earn nothing');
assert.equal(calculateLivePoints(false, 10_000, 20_000), 0);
assert.ok(calculateLivePoints(true, 4_000, 20_000) > calculateLivePoints(true, 12_000, 20_000));

assert.equal(isLiveAnswerCorrect('opt-a', ['OPT-A']), true);
assert.equal(isLiveAnswerCorrect('opt-b', ['opt-a', 'opt-c']), false);
assert.equal(isLiveAnswerCorrect('', ['opt-a']), false);
assert.equal(isLiveAnswerCorrect('opt-a', undefined), false);

const livePlayers: LivePlayerRecord[] = [
  {
    id: 'p1',
    nickname: 'Aung',
    joinedAt: 100,
    score: 1500,
    streak: 2,
    correctCount: 2,
    answers: {
      q1: { answerId: 'a', isCorrect: true, points: 800, elapsedMs: 4000, answeredAt: 1 },
      q2: { answerId: 'b', isCorrect: true, points: 700, elapsedMs: 6000, answeredAt: 2 },
    },
  },
  {
    id: 'p2',
    nickname: 'Mya',
    joinedAt: 200,
    score: 1500,
    streak: 2,
    correctCount: 2,
    answers: {
      q1: { answerId: 'b', isCorrect: false, points: 0, elapsedMs: 2000, answeredAt: 1 },
      q2: { answerId: 'b', isCorrect: true, points: 750, elapsedMs: 5000, answeredAt: 2 },
    },
  },
  {
    id: 'p3',
    nickname: 'Zaw',
    joinedAt: 50,
    score: 1500,
    streak: 1,
    correctCount: 2,
    answers: {
      q1: { answerId: 'a', isCorrect: true, points: 800, elapsedMs: 4000, answeredAt: 1 },
    },
  },
  {
    id: 'p4',
    nickname: 'Su',
    joinedAt: 10,
    score: 900,
    streak: 0,
    correctCount: 1,
    answers: {},
  },
];

const liveBoard = computeRealtimeLeaderboard(livePlayers);
assert.equal(liveBoard[0].id, 'p1', 'tie on score/correct/streak breaks by earliest joinedAt');
assert.equal(liveBoard[1].id, 'p2');
assert.equal(liveBoard[2].id, 'p3');
assert.equal(liveBoard[3].id, 'p4');
assert.deepEqual(liveBoard.map((entry) => entry.rank), [1, 2, 3, 4]);

const distribution = computeAnswerDistribution(livePlayers, 'q1', ['a', 'b', 'c']);
assert.deepEqual(distribution, { a: 2, b: 1, c: 0 });
assert.equal(getAnsweredCountForQuestion(livePlayers, 'q1'), 3);
assert.equal(getAnsweredCountForQuestion(livePlayers, 'q2'), 2);
assert.equal(getAnsweredCountForQuestion(livePlayers, 'missing'), 0);

// 20. Sound preferences & strict Exam Mode blocking
assert.deepEqual(DEFAULT_SOUND_PREFERENCES, { sfxEnabled: true, musicEnabled: false });
assert.equal(SOUND_PREFS_STORAGE_KEY, 'sayarcheck_sound_prefs_v1');
assert.equal(isSoundAllowedForTestMode('exam'), false);
assert.equal(isSoundAllowedForTestMode('quiz'), true);
assert.equal(isSoundAllowedForTestMode('assessment'), true);
assert.equal(isSoundAllowedForTestMode(null), true);
assert.equal(isSoundAllowedForTestMode(undefined), true);

assert.deepEqual(
  effectiveSoundPreferences({ sfxEnabled: true, musicEnabled: true }, 'exam'),
  { sfxEnabled: false, musicEnabled: false },
  'Exam Mode forces SFX and music off even when preferences are enabled'
);
assert.deepEqual(
  effectiveSoundPreferences({ sfxEnabled: true, musicEnabled: true }, 'quiz'),
  { sfxEnabled: true, musicEnabled: true }
);
assert.deepEqual(
  effectiveSoundPreferences({ sfxEnabled: false, musicEnabled: false }, 'assessment'),
  { sfxEnabled: false, musicEnabled: false }
);

soundEngine.setMode('exam');
assert.equal(soundEngine.isAllowed(), false);
soundEngine.setMode('quiz');
assert.equal(soundEngine.isAllowed(), true);
soundEngine.setMode(null);
assert.equal(soundEngine.isAllowed(), true);

console.log('✅ All SayarCheck Phase 1 + Phase 2 + Phase 4 + Phase 5 + Profile integration tests passed!');
