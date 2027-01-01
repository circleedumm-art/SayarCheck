import type { QuestionType, TestMode } from './sayarcheck';
import type { LivePlayerAnswer } from '../utils/liveScoring';

export type LiveSessionStatus = 'lobby' | 'question' | 'reveal' | 'podium';

export interface LiveQuestionOption {
  id: string;
  text: string;
  textMy?: string;
}

export interface LiveQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  promptMy?: string;
  imageUrl?: string;
  passage?: string;
  passageMy?: string;
  options: LiveQuestionOption[];
  correctAnswers: string[];
}

export interface LiveSession {
  id: string;
  roomCode: string;
  testId: string;
  ownerId: string;
  title: string;
  /** Original test mode, used to keep Exam Mode strictly silent. */
  mode: TestMode;
  status: LiveSessionStatus;
  currentIndex: number;
  questionStartedAt: number;
  questionDurationMs: number;
  createdAt: number;
  updatedAt: number;
  questions: LiveQuestion[];
  summarySavedAt?: number;
}

export interface LivePlayer {
  id: string;
  nickname: string;
  studentCode?: string;
  joinedAt: number;
  score: number;
  streak: number;
  correctCount: number;
  answers: Record<string, LivePlayerAnswer>;
}

export type LiveTransport = 'firestore' | 'local';
