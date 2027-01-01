import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import type { Test } from '../types/sayarcheck';
import type {
  LivePlayer,
  LiveQuestion,
  LiveQuestionOption,
  LiveSession,
  LiveTransport,
} from '../types/live';
import {
  calculateLivePoints,
  isLiveAnswerCorrect,
  type LivePlayerAnswer,
} from '../utils/liveScoring';
import { stripUndefinedProperties } from '../utils/examAssignments';
import { generateId } from '../utils/grading';

export const LIVE_QUESTION_DURATION_MS = 20_000;

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOCAL_ROOM_PREFIX = 'sayarcheck_live_room_';

function localRoomKey(roomCode: string): string {
  return `${LOCAL_ROOM_PREFIX}${roomCode.trim().toUpperCase()}`;
}

function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

interface LocalRoom {
  session: LiveSession;
  players: Record<string, LivePlayer>;
}

function readLocalRoom(roomCode: string): LocalRoom | null {
  const room = readJson<LocalRoom | null>(localRoomKey(roomCode), null);
  if (!room || !room.session) return null;
  return room;
}

function writeLocalRoom(room: LocalRoom): void {
  writeJson(localRoomKey(room.session.roomCode), room);
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(`sayarcheck-live-${room.session.roomCode}`)
      );
    }
  } catch {
    // ignore event dispatch failures
  }
}

export function resolveLiveTransport(roomCode: string): LiveTransport {
  if (readLocalRoom(roomCode)) return 'local';
  if (isFirebaseConfigured && db) return 'firestore';
  return 'local';
}

function firestoreReady(): boolean {
  return Boolean(isFirebaseConfigured && db);
}

function normalizeRoomCodeInput(roomCode: string): string {
  return roomCode.trim().toUpperCase();
}

function makeLiveOptions(q: Test['sections'][number]['questions'][number]): LiveQuestionOption[] | null {
  if (q.type === 'true_false_ng') {
    return [
      { id: 'true', text: 'True', textMy: 'မှန်' },
      { id: 'false', text: 'False', textMy: 'မှား' },
      { id: 'not_given', text: 'Not Given', textMy: 'မဖော်ပြထားပါ' },
    ];
  }
  if (
    (q.type === 'mcq_single' || q.type === 'dropdown') &&
    (q.options?.length ?? 0) >= 2
  ) {
    return (q.options ?? []).map((option) => ({
      id: option.id,
      text: option.text,
      textMy: option.textMy,
    }));
  }
  return null;
}

/**
 * Snapshots answerable single-choice questions into the live session document
 * so students joining from a QR code can play even without reading the test.
 */
export function buildLiveQuestions(test: Test): LiveQuestion[] {
  const result: LiveQuestion[] = [];
  for (const section of test.sections) {
    for (const question of section.questions) {
      const options = makeLiveOptions(question);
      if (!options || options.length < 2) continue;
      const validIds = new Set(options.map((option) => option.id));
      const normalizedCorrect = (question.correctAnswers ?? [])
        .map((answer) =>
          question.type === 'true_false_ng'
            ? answer.trim().toLowerCase().replace(/\s+/g, '_')
            : answer
        )
        .filter((answer) => validIds.has(answer));
      if (normalizedCorrect.length !== 1) continue;
      result.push(
        stripUndefinedProperties({
          id: question.id,
          type: question.type,
          prompt: question.prompt,
          promptMy: question.promptMy,
          imageUrl: question.imageUrl,
          passage: section.passage?.trim() || undefined,
          passageMy: section.passageMy?.trim() || undefined,
          options,
          correctAnswers: normalizedCorrect,
        } as LiveQuestion)
      );
    }
  }
  return result;
}

export interface CreateLiveSessionResult {
  session: LiveSession;
  transport: LiveTransport;
}

export async function createLiveSession(input: {
  test: Test;
  ownerId: string;
  useLocal?: boolean;
}): Promise<CreateLiveSessionResult> {
  const questions = buildLiveQuestions(input.test);
  if (questions.length === 0) {
    throw new Error(
      'This test has no single-choice questions with a correct answer yet. Add at least one multiple-choice question to host a live game.'
    );
  }

  const transport: LiveTransport =
    input.useLocal || !firestoreReady() ? 'local' : 'firestore';
  const now = Date.now();

  let roomCode = generateRoomCode();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (transport === 'local') {
      if (!readLocalRoom(roomCode)) break;
    } else if (db) {
      const existing = await getDoc(doc(db, 'liveSessions', roomCode));
      if (!existing.exists()) break;
    }
    roomCode = generateRoomCode();
  }

  const session: LiveSession = stripUndefinedProperties({
    id: roomCode,
    roomCode,
    testId: input.test.id,
    ownerId: input.ownerId,
    title: input.test.title.trim() || 'Live Quiz',
    mode: input.test.mode,
    status: 'lobby',
    currentIndex: 0,
    questionStartedAt: 0,
    questionDurationMs: LIVE_QUESTION_DURATION_MS,
    createdAt: now,
    updatedAt: now,
    questions,
  });

  if (transport === 'local') {
    writeLocalRoom({ session, players: {} });
    return { session, transport };
  }

  if (!db) throw new Error('Cloud sync is not configured.');
  await setDoc(doc(db, 'liveSessions', roomCode), session);
  return { session, transport };
}

export async function getLiveSession(
  roomCode: string,
  transport?: LiveTransport
): Promise<{ session: LiveSession | null; transport: LiveTransport }> {
  const code = normalizeRoomCodeInput(roomCode);
  if (!code) return { session: null, transport: 'local' };
  const mode = transport ?? resolveLiveTransport(code);
  if (mode === 'local') {
    const room = readLocalRoom(code);
    return { session: room?.session ?? null, transport: 'local' };
  }
  if (!db) return { session: null, transport: 'firestore' };
  const snap = await getDoc(doc(db, 'liveSessions', code));
  return {
    session: snap.exists() ? (snap.data() as LiveSession) : null,
    transport: 'firestore',
  };
}

export function subscribeLiveSession(
  roomCode: string,
  onData: (session: LiveSession | null) => void,
  onError: (error: unknown) => void,
  transport?: LiveTransport
): () => void {
  const code = normalizeRoomCodeInput(roomCode);
  const mode = transport ?? resolveLiveTransport(code);

  if (mode === 'local') {
    let lastRaw = '';
    const emit = () => {
      const room = readLocalRoom(code);
      const raw = room ? JSON.stringify(room.session) : '';
      if (raw === lastRaw) return;
      lastRaw = raw;
      onData(room?.session ?? null);
    };
    emit();
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === localRoomKey(code)) emit();
    };
    const onCustom = () => emit();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
      window.addEventListener(`sayarcheck-live-${code}`, onCustom as EventListener);
      const timer = window.setInterval(emit, 700);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener(
          `sayarcheck-live-${code}`,
          onCustom as EventListener
        );
        window.clearInterval(timer);
      };
    }
    return () => undefined;
  }

  if (!db) return () => undefined;
  return onSnapshot(
    doc(db, 'liveSessions', code),
    (snap) => onData(snap.exists() ? (snap.data() as LiveSession) : null),
    (error) => onError(error)
  );
}

export function subscribeLivePlayers(
  roomCode: string,
  onData: (players: LivePlayer[]) => void,
  onError: (error: unknown) => void,
  transport?: LiveTransport
): () => void {
  const code = normalizeRoomCodeInput(roomCode);
  const mode = transport ?? resolveLiveTransport(code);

  if (mode === 'local') {
    let lastRaw = '';
    const emit = () => {
      const room = readLocalRoom(code);
      const players = Object.values(room?.players ?? {});
      const raw = JSON.stringify(players);
      if (raw === lastRaw) return;
      lastRaw = raw;
      onData(players);
    };
    emit();
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === localRoomKey(code)) emit();
    };
    const onCustom = () => emit();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
      window.addEventListener(`sayarcheck-live-${code}`, onCustom as EventListener);
      const timer = window.setInterval(emit, 700);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener(
          `sayarcheck-live-${code}`,
          onCustom as EventListener
        );
        window.clearInterval(timer);
      };
    }
    return () => undefined;
  }

  if (!db) return () => undefined;
  return onSnapshot(
    collection(db, 'liveSessions', code, 'players'),
    (snap) => onData(snap.docs.map((item) => item.data() as LivePlayer)),
    (error) => onError(error)
  );
}

export function subscribeLivePlayer(
  roomCode: string,
  playerId: string,
  onData: (player: LivePlayer | null) => void,
  onError: (error: unknown) => void,
  transport?: LiveTransport
): () => void {
  const code = normalizeRoomCodeInput(roomCode);
  const mode = transport ?? resolveLiveTransport(code);

  if (mode === 'local') {
    let lastRaw = '';
    const emit = () => {
      const room = readLocalRoom(code);
      const player = room?.players?.[playerId] ?? null;
      const raw = JSON.stringify(player);
      if (raw === lastRaw) return;
      lastRaw = raw;
      onData(player);
    };
    emit();
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === localRoomKey(code)) emit();
    };
    const onCustom = () => emit();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
      window.addEventListener(`sayarcheck-live-${code}`, onCustom as EventListener);
      const timer = window.setInterval(emit, 700);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener(
          `sayarcheck-live-${code}`,
          onCustom as EventListener
        );
        window.clearInterval(timer);
      };
    }
    return () => undefined;
  }

  if (!db) return () => undefined;
  return onSnapshot(
    doc(db, 'liveSessions', code, 'players', playerId),
    (snap) => onData(snap.exists() ? (snap.data() as LivePlayer) : null),
    (error) => onError(error)
  );
}

export async function getLivePlayer(
  roomCode: string,
  playerId: string,
  transport?: LiveTransport
): Promise<LivePlayer | null> {
  const code = normalizeRoomCodeInput(roomCode);
  const mode = transport ?? resolveLiveTransport(code);
  if (mode === 'local') {
    return readLocalRoom(code)?.players?.[playerId] ?? null;
  }
  if (!db) return null;
  const snap = await getDoc(doc(db, 'liveSessions', code, 'players', playerId));
  return snap.exists() ? (snap.data() as LivePlayer) : null;
}

export async function joinLiveSession(input: {
  roomCode: string;
  nickname: string;
  studentCode?: string;
  transport?: LiveTransport;
}): Promise<LivePlayer> {
  const code = normalizeRoomCodeInput(input.roomCode);
  const nickname = input.nickname.trim();
  if (!code) throw new Error('Enter a room code to join.');
  if (!nickname) throw new Error('Enter a nickname to join.');

  const mode = input.transport ?? resolveLiveTransport(code);
  const sessionResult = await getLiveSession(code, mode);
  const session = sessionResult.session;
  if (!session) {
    throw new Error(`No live room found for code "${code}". Check the code and try again.`);
  }

  const player: LivePlayer = stripUndefinedProperties({
    id: generateId('player'),
    nickname: nickname.slice(0, 40),
    studentCode: input.studentCode?.trim().slice(0, 40) || undefined,
    joinedAt: Date.now(),
    score: 0,
    streak: 0,
    correctCount: 0,
    answers: {},
  });

  if (mode === 'local') {
    const room = readLocalRoom(code);
    if (!room) throw new Error('Live room is no longer available.');
    room.players[player.id] = player;
    writeLocalRoom(room);
    return player;
  }

  if (!db) throw new Error('Cloud sync is not configured.');
  await setDoc(doc(db, 'liveSessions', code, 'players', player.id), player);
  return player;
}

export async function submitLiveAnswer(input: {
  roomCode: string;
  playerId: string;
  questionId: string;
  answerId: string;
  correctAnswers: string[];
  elapsedMs: number;
  durationMs: number;
  transport?: LiveTransport;
}): Promise<{ player: LivePlayer; answer: LivePlayerAnswer }> {
  const code = normalizeRoomCodeInput(input.roomCode);
  const mode = input.transport ?? resolveLiveTransport(code);
  const isCorrect = isLiveAnswerCorrect(input.answerId, input.correctAnswers);
  const points = calculateLivePoints(isCorrect, input.elapsedMs, input.durationMs);
  const elapsedMs = Math.max(0, Math.round(input.elapsedMs));

  if (mode === 'local') {
    const room = readLocalRoom(code);
    if (!room) throw new Error('Live room is no longer available.');
    const current = room.players[input.playerId];
    if (!current) throw new Error('Player profile not found. Rejoin the room.');
    if (current.answers?.[input.questionId]) {
      throw new Error('Your answer is already locked in.');
    }
    const streak = isCorrect ? (current.streak ?? 0) + 1 : 0;
    const answer: LivePlayerAnswer = {
      answerId: input.answerId,
      isCorrect,
      points,
      elapsedMs,
      answeredAt: Date.now(),
    };
    const updated: LivePlayer = {
      ...current,
      score: (current.score ?? 0) + points,
      streak,
      correctCount: (current.correctCount ?? 0) + (isCorrect ? 1 : 0),
      answers: { ...(current.answers ?? {}), [input.questionId]: answer },
    };
    room.players[input.playerId] = updated;
    writeLocalRoom(room);
    return { player: updated, answer };
  }

  if (!db) throw new Error('Cloud sync is not configured.');
  const ref = doc(db, 'liveSessions', code, 'players', input.playerId);
  let updatedPlayer: LivePlayer | null = null;
  let savedAnswer: LivePlayerAnswer | null = null;

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) {
      throw new Error('Player profile not found. Rejoin the room.');
    }
    const current = snap.data() as LivePlayer;
    if (current.answers?.[input.questionId]) {
      throw new Error('Your answer is already locked in.');
    }
    const streak = isCorrect ? (current.streak ?? 0) + 1 : 0;
    const answer: LivePlayerAnswer = {
      answerId: input.answerId,
      isCorrect,
      points,
      elapsedMs,
      answeredAt: Date.now(),
    };
    const next: LivePlayer = stripUndefinedProperties({
      ...current,
      score: (current.score ?? 0) + points,
      streak,
      correctCount: (current.correctCount ?? 0) + (isCorrect ? 1 : 0),
      answers: { ...(current.answers ?? {}), [input.questionId]: answer },
    });
    transaction.update(
      ref,
      stripUndefinedProperties({
        score: next.score,
        streak: next.streak,
        correctCount: next.correctCount,
        answers: next.answers,
      })
    );
    updatedPlayer = next;
    savedAnswer = answer;
  });

  if (!updatedPlayer || !savedAnswer) {
    throw new Error('Unable to record your answer. Please try again.');
  }
  return { player: updatedPlayer, answer: savedAnswer };
}

export async function updateLiveSession(
  roomCode: string,
  patch: Partial<
    Pick<
      LiveSession,
      'status' | 'currentIndex' | 'questionStartedAt' | 'updatedAt' | 'summarySavedAt'
    >
  >,
  transport?: LiveTransport
): Promise<void> {
  const code = normalizeRoomCodeInput(roomCode);
  const mode = transport ?? resolveLiveTransport(code);
  const cleanPatch = stripUndefinedProperties({
    ...patch,
    updatedAt: patch.updatedAt ?? Date.now(),
  });

  if (mode === 'local') {
    const room = readLocalRoom(code);
    if (!room) throw new Error('Live room is no longer available.');
    room.session = { ...room.session, ...cleanPatch };
    writeLocalRoom(room);
    return;
  }

  if (!db) throw new Error('Cloud sync is not configured.');
  await updateDoc(doc(db, 'liveSessions', code), cleanPatch);
}

export async function startLiveQuestion(
  roomCode: string,
  index: number,
  transport?: LiveTransport
): Promise<void> {
  await updateLiveSession(
    roomCode,
    {
      status: 'question',
      currentIndex: index,
      questionStartedAt: Date.now(),
      updatedAt: Date.now(),
    },
    transport
  );
}

export async function revealLiveQuestion(
  roomCode: string,
  transport?: LiveTransport
): Promise<void> {
  await updateLiveSession(
    roomCode,
    { status: 'reveal', updatedAt: Date.now() },
    transport
  );
}

export async function finishLiveSession(
  roomCode: string,
  transport?: LiveTransport
): Promise<void> {
  await updateLiveSession(
    roomCode,
    { status: 'podium', updatedAt: Date.now() },
    transport
  );
}

export async function markLiveSummarySaved(
  roomCode: string,
  transport?: LiveTransport
): Promise<number> {
  const savedAt = Date.now();
  await updateLiveSession(
    roomCode,
    { summarySavedAt: savedAt, updatedAt: savedAt },
    transport
  );
  return savedAt;
}
