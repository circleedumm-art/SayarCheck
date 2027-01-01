export type TestMode = 'quiz' | 'assessment' | 'exam';

export type SkillTag =
  | 'reading'
  | 'listening'
  | 'grammar'
  | 'vocabulary'
  | 'speaking'
  | 'writing';

export type QuestionType =
  | 'mcq_single'
  | 'mcq_multi'
  | 'short_answer'
  | 'dropdown'
  | 'long_answer'
  | 'true_false_ng'
  | 'matching'
  | 'reordering'
  | 'word_bank'
  | 'audio_response';

export type TestStatus = 'draft' | 'published' | 'closed';

export type SubmissionStatus = 'auto_graded' | 'pending_review' | 'graded';

export interface QuestionOption {
  id: string;
  text: string;
  textMy?: string;
}

export interface MatchingPair {
  id: string;
  left: string;
  leftMy?: string;
  right: string;
  rightMy?: string;
}

export interface SequenceItem {
  id: string;
  text: string;
  textMy?: string;
}

export interface AudioAnswer {
  audioDataUrl: string;
  durationSeconds: number;
  mimeType?: string;
}

export type AnswerValue =
  | string
  | string[]
  | Record<string, string>
  | AudioAnswer;

export interface Question {
  id: string;
  type: QuestionType;
  skill: SkillTag;
  prompt: string;
  promptMy?: string;
  points: number;
  options?: QuestionOption[];
  correctAnswers?: string[];
  acceptedVariants?: string[];
  placeholder?: string;
  placeholderMy?: string;
  minWords?: number;
  maxWords?: number;
  // Phase 2 media & interactive fields
  audioUrl?: string;
  maxAudioPlays?: number;
  prepSeconds?: number;
  maxRecordSeconds?: number;
  allowReRecord?: boolean;
  pairs?: MatchingPair[];
  sequenceItems?: SequenceItem[];
  wordBank?: string[];
  sentenceTemplate?: string;
  sentenceTemplateMy?: string;
  // Optional media & teacher notes
  imageUrl?: string;
  hint?: string;
  hintMy?: string;
  explanation?: string;
  explanationMy?: string;
}

export interface TestSection {
  id: string;
  title: string;
  titleMy?: string;
  skill: SkillTag;
  passage?: string;
  passageMy?: string;
  audioUrl?: string;
  maxAudioPlays?: number;
  /** Optional side-by-side reading layout for this section. Unset = use test setting / stacked. */
  sideBySideReading?: boolean;
  questions: Question[];
}

export interface TestSettings {
  timeLimitMinutes?: number;
  passScorePercent?: number;
  shuffleQuestions: boolean;
  showInstantFeedback: boolean;
  // Phase 3 Exam Mode integrity settings (all optional for backward compatibility)
  requireFullscreen?: boolean;
  detectTabSwitches?: boolean;
  maxTabSwitches?: number;
  blockCopyPaste?: boolean;
  shuffleOptions?: boolean;
  autoSubmitOnLimit?: boolean;
  /** Default side-by-side reading layout for reading sections with a passage. */
  sideBySideReading?: boolean;
}

export type IntegrityEventType =
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'copy_blocked';

export interface IntegrityEvent {
  type: IntegrityEventType;
  at: string;
}

export interface IntegrityLog {
  tabSwitchCount: number;
  fullscreenExitCount: number;
  events: IntegrityEvent[];
}

export interface Test {
  id: string;
  ownerId: string;
  title: string;
  titleMy?: string;
  description: string;
  descriptionMy?: string;
  mode: TestMode;
  status: TestStatus;
  settings: TestSettings;
  sections: TestSection[];
  shareCode: string;
  createdAt: string;
  updatedAt: string;
}

export type SkillBreakdown = Record<SkillTag, { earned: number; total: number }>;

export interface ManualQuestionGrade {
  score: number;
  feedback?: string;
}

export interface Submission {
  id: string;
  testId: string;
  ownerId: string;
  studentName: string;
  studentRef?: string;
  studentCode?: string;
  answers: Record<string, AnswerValue>;
  manualGrades?: Record<string, ManualQuestionGrade>;
  autoScore: number;
  manualScore: number;
  totalPossibleScore: number;
  percentage: number;
  skillBreakdown: SkillBreakdown;
  status: SubmissionStatus;
  integrityLog?: IntegrityLog;
  startedAt: string;
  submittedAt: string;
}

export type TeacherGender = 'male' | 'female';

export interface TeacherProfile {
  uid: string;
  email: string;
  /** Teacher's display name; also exposed as `name` for compatibility. */
  displayName: string;
  name?: string;
  age?: number;
  gender?: TeacherGender;
  photoURL?: string;
  isDemo: boolean;
}

export type ExamAssignmentStatus = 'pending' | 'submitted' | 'checked';

export interface ExamAssignment {
  id: string;
  ownerId: string;
  studentId: string;
  studentCode: string;
  sessionId?: string;
  testId: string;
  shareCode: string;
  title: string;
  firstAttemptId: string | null;
  score: number | null;
  maxScore: number | null;
  percentage: number | null;
  status: ExamAssignmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SayarLogStudent {
  id: string;
  studentCode?: string;
  name: string;
  nameMy?: string;
  ownerId: string;
}

export interface IntegrationConfig {
  enabled: boolean;
  syncKey: string;
  syncKeyCreatedAt: string;
  lastSyncedAt?: string;
  webhookUrl?: string;
  autoSyncScores: boolean;
}

export const ALL_SKILLS: SkillTag[] = [
  'reading',
  'listening',
  'grammar',
  'vocabulary',
  'speaking',
  'writing',
];

export const SKILL_LABELS: Record<SkillTag, string> = {
  reading: 'Reading',
  listening: 'Listening',
  grammar: 'Grammar',
  vocabulary: 'Vocabulary',
  speaking: 'Speaking',
  writing: 'Writing',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq_single: 'Single-Select MCQ',
  mcq_multi: 'Multiple-Select MCQ',
  short_answer: 'Short Answer',
  dropdown: 'Dropdown / Inline Select',
  long_answer: 'Long Answer / Essay',
  true_false_ng: 'True / False / Not Given',
  matching: 'Matching Pairs',
  reordering: 'Reordering / Sequence',
  word_bank: 'Word Bank (Fill Blanks)',
  audio_response: 'Speaking (Audio Response)',
};

export const MODE_LABELS: Record<TestMode, string> = {
  quiz: 'Quiz',
  assessment: 'Assessment',
  exam: 'Exam',
};
