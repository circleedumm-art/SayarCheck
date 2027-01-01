/**
 * Pure live-group scoring helpers (shared by host, join screen and tests).
 * Up to 1,000 points per correct answer, scaled by response speed.
 */

export const MAX_LIVE_POINTS = 1000;
export const MIN_CORRECT_LIVE_POINTS = 500;

export interface LivePlayerAnswer {
  answerId: string;
  isCorrect: boolean;
  points: number;
  elapsedMs: number;
  answeredAt: number;
}

export interface LivePlayerRecord {
  id: string;
  nickname: string;
  studentCode?: string;
  joinedAt: number;
  score: number;
  streak: number;
  correctCount: number;
  answers?: Record<string, LivePlayerAnswer>;
  lastAnsweredIndex?: number;
}

export interface LiveLeaderboardEntry extends LivePlayerRecord {
  rank: number;
}

export function calculateLivePoints(
  isCorrect: boolean,
  elapsedMs: number,
  durationMs: number
): number {
  if (!isCorrect) return 0;
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 1;
  const safeElapsed = Number.isFinite(elapsedMs) ? elapsedMs : safeDuration;
  const clampedElapsed = Math.max(0, Math.min(safeDuration, safeElapsed));
  const speedRatio = 1 - clampedElapsed / safeDuration;
  const points = Math.round(
    MIN_CORRECT_LIVE_POINTS +
      (MAX_LIVE_POINTS - MIN_CORRECT_LIVE_POINTS) * speedRatio
  );
  return Math.max(MIN_CORRECT_LIVE_POINTS, Math.min(MAX_LIVE_POINTS, points));
}

export function isLiveAnswerCorrect(
  selectedAnswerId: string,
  correctAnswers: string[] | undefined
): boolean {
  if (!selectedAnswerId) return false;
  const normalized = selectedAnswerId.trim().toLowerCase();
  return (correctAnswers ?? []).some(
    (answer) => answer.trim().toLowerCase() === normalized
  );
}

export function computeRealtimeLeaderboard(
  players: LivePlayerRecord[]
): LiveLeaderboardEntry[] {
  return [...players]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      if (b.streak !== a.streak) return b.streak - a.streak;
      return a.joinedAt - b.joinedAt;
    })
    .map((player, index) => ({ ...player, rank: index + 1 }));
}

export function computeAnswerDistribution(
  players: LivePlayerRecord[],
  questionKey: string,
  optionIds: string[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  optionIds.forEach((id) => {
    counts[id] = 0;
  });
  for (const player of players) {
    const answer = player.answers?.[questionKey];
    if (!answer) continue;
    if (answer.answerId in counts) {
      counts[answer.answerId] += 1;
    }
  }
  return counts;
}

export function getAnsweredCountForQuestion(
  players: LivePlayerRecord[],
  questionKey: string
): number {
  return players.filter((player) => Boolean(player.answers?.[questionKey])).length;
}
