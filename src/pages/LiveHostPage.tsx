import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  Flame,
  LayoutDashboard,
  Loader2,
  Medal,
  Play,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { SoundTogglePills } from '../components/SoundTogglePills';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { LiveAnswerShape, getLiveAnswerStyle } from '../components/LiveShape';
import { useAuth } from '../context/AuthContext';
import { useSoundPreferences } from '../hooks/useSoundPreferences';
import { useToast } from '../context/ToastContext';
import { getTestById } from '../services/storage';
import {
  buildLiveQuestions,
  createLiveSession,
  finishLiveSession,
  markLiveSummarySaved,
  revealLiveQuestion,
  startLiveQuestion,
  subscribeLivePlayers,
  subscribeLiveSession,
} from '../services/liveSessions';
import type {
  LivePlayer,
  LiveQuestion,
  LiveSession,
  LiveTransport,
} from '../types/live';
import type { Test } from '../types/sayarcheck';
import { formatIntegrationError } from '../utils/examAssignments';
import { formatDuration } from '../utils/grading';
import {
  computeAnswerDistribution,
  computeRealtimeLeaderboard,
  getAnsweredCountForQuestion,
} from '../utils/liveScoring';
import { soundEngine } from '../utils/soundEngine';

export function LiveHostPage() {
  const { testId } = useParams<{ testId: string }>();
  const { user, isDemo } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<LiveSession | null>(null);
  const [transport, setTransport] = useState<LiveTransport>('local');
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [savedSummary, setSavedSummary] = useState(false);

  const createdRef = useRef<string | null>(null);
  const actionPendingRef = useRef(false);
  const autoRevealRef = useRef<number | null>(null);
  const revealSfxRef = useRef<number | null>(null);
  const podiumSfxRef = useRef(false);
  const prevPlayersRef = useRef<number | null>(null);

  const roomCode = session?.roomCode ?? null;

  // Load the test and create the room once.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!testId || !user) return;
      setLoading(true);
      setLoadError(null);
      try {
        const loaded = await getTestById(testId, isDemo);
        if (cancelled) return;
        if (!loaded) {
          setLoadError('Test not found. Save the test first before hosting a live game.');
          setLoading(false);
          return;
        }
        setTest(loaded);
        if (buildLiveQuestions(loaded).length === 0) {
          setLoadError(
            'This test has no single-choice questions with a correct answer yet. Add at least one multiple-choice question to host a live game.'
          );
          setLoading(false);
          return;
        }
        if (createdRef.current !== loaded.id) {
          createdRef.current = loaded.id;
          const created = await createLiveSession({
            test: loaded,
            ownerId: user.uid,
            useLocal: isDemo || loaded.ownerId === 'demo-teacher-001',
          });
          if (cancelled) return;
          setSession(created.session);
          setTransport(created.transport);
        }
      } catch (error) {
        if (cancelled) return;
        console.error('SayarCheck: failed to create live session:', error);
        setLoadError(
          formatIntegrationError(
            error,
            'Unable to create a live room. Please check your connection and try again.'
          )
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [testId, user, isDemo]);

  // Subscribe to session document.
  useEffect(() => {
    if (!roomCode) return;
    return subscribeLiveSession(
      roomCode,
      (next) => {
        setSession(next);
        if (next) setTest((prev) => prev ?? null);
      },
      (error) => {
        console.error('SayarCheck live session subscription error:', error);
        setActionError(
          formatIntegrationError(
            error,
            'Live sync connection lost. Check your internet connection.'
          )
        );
      },
      transport
    );
  }, [roomCode, transport]);

  // Subscribe to players.
  useEffect(() => {
    if (!roomCode) return;
    return subscribeLivePlayers(
      roomCode,
      (nextPlayers) => {
        setPlayers(nextPlayers);
      },
      (error) => {
        console.error('SayarCheck live players subscription error:', error);
        setActionError(
          formatIntegrationError(
            error,
            'Unable to read players. Check Firestore permissions or your connection.'
          )
        );
      },
      transport
    );
  }, [roomCode, transport]);

  // Lobby join sound.
  useEffect(() => {
    const count = players.length;
    if (
      session?.status === 'lobby' &&
      prevPlayersRef.current !== null &&
      count > prevPlayersRef.current
    ) {
      soundEngine.playSfx('join');
    }
    prevPlayersRef.current = count;
  }, [players.length, session?.status]);

  // Live countdown ticker.
  useEffect(() => {
    if (session?.status !== 'question') return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [session?.status, session?.currentIndex, session?.questionStartedAt]);

  const questionDuration = session?.questionDurationMs ?? 20_000;
  const remainingMs =
    session?.status === 'question'
      ? Math.max(0, questionDuration - Math.max(0, now - session.questionStartedAt))
      : 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);

  const activeQuestion: LiveQuestion | null = useMemo(() => {
    if (!session || session.questions.length === 0) return null;
    return session.questions[session.currentIndex] ?? null;
  }, [session]);

  const leaderboard = useMemo(
    () => computeRealtimeLeaderboard(players),
    [players]
  );
  const topFive = leaderboard.slice(0, 5);
  const topThree = leaderboard.slice(0, 3);

  const runAction = useCallback(
    async (fn: () => Promise<void>, fallback: string) => {
      if (actionPendingRef.current) return;
      actionPendingRef.current = true;
      setPendingAction(true);
      setActionError(null);
      try {
        await fn();
      } catch (error) {
        console.error('SayarCheck live host action failed:', error);
        setActionError(formatIntegrationError(error, fallback));
      } finally {
        actionPendingRef.current = false;
        setPendingAction(false);
      }
    },
    []
  );

  const handleStart = () => {
    if (!roomCode) return;
    autoRevealRef.current = null;
    soundEngine.playSfx('start');
    void runAction(
      () => startLiveQuestion(roomCode, 0, transport),
      'Unable to start the live game. Please try again.'
    );
  };

  const handleReveal = useCallback(() => {
    if (!roomCode || !session) return;
    if (autoRevealRef.current === session.currentIndex) return;
    autoRevealRef.current = session.currentIndex;
    void runAction(
      () => revealLiveQuestion(roomCode, transport),
      'Unable to reveal answers. Please try again.'
    );
  }, [roomCode, session, transport, runAction]);

  // Auto reveal when the countdown hits zero.
  useEffect(() => {
    if (!session || session.status !== 'question' || remainingMs > 0) return;
    handleReveal();
  }, [session, remainingMs, handleReveal]);

  // Reveal / podium sound cues.
  useEffect(() => {
    if (!session) return;
    if (session.status === 'reveal' && revealSfxRef.current !== session.currentIndex) {
      revealSfxRef.current = session.currentIndex;
      soundEngine.playSfx('correct');
    }
    if (session.status === 'podium' && !podiumSfxRef.current) {
      podiumSfxRef.current = true;
      soundEngine.playSfx('fanfare');
    }
    if (session.status === 'question') {
      podiumSfxRef.current = false;
    }
  }, [session]);

  const handleNext = () => {
    if (!roomCode || !session) return;
    const nextIndex = session.currentIndex + 1;
    autoRevealRef.current = null;
    soundEngine.playSfx('select');
    if (nextIndex >= session.questions.length) {
      void runAction(
        () => finishLiveSession(roomCode, transport),
        'Unable to finish the live game. Please try again.'
      );
      return;
    }
    void runAction(
      () => startLiveQuestion(roomCode, nextIndex, transport),
      'Unable to load the next question. Please try again.'
    );
  };

  const joinUrl = useMemo(() => {
    if (!roomCode || typeof window === 'undefined') return '';
    return `${window.location.origin}/join/${roomCode}`;
  }, [roomCode]);

  const copyJoinLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      toast('Join link copied');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('Unable to copy link', 'error');
    }
  };

  const handleSaveSummary = async () => {
    if (!roomCode || !session) return;
    await runAction(async () => {
      try {
        const payload = {
          roomCode,
          title: session.title,
          savedAt: new Date().toISOString(),
          players: leaderboard.map((entry) => ({
            rank: entry.rank,
            nickname: entry.nickname,
            studentCode: entry.studentCode ?? null,
            score: entry.score,
            correctCount: entry.correctCount,
            streak: entry.streak,
          })),
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sayarcheck-live-${roomCode}-summary.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch {
        // Download is best-effort; still mark the summary saved in the room.
      }
      await markLiveSummarySaved(roomCode, transport);
      setSavedSummary(true);
      toast('Live summary saved');
    }, 'Unable to save the live summary. Please try again.');
  };

  const modeForSound = session?.mode ?? test?.mode ?? 'quiz';
  useSoundPreferences(modeForSound);
  const roomPlayersCount = players.length;

  const distribution = useMemo(() => {
    if (!activeQuestion) return {};
    return computeAnswerDistribution(
      players,
      activeQuestion.id,
      activeQuestion.options.map((option) => option.id)
    );
  }, [players, activeQuestion]);

  const answeredCount = activeQuestion
    ? getAnsweredCountForQuestion(players, activeQuestion.id)
    : 0;

  const optionById = (question: LiveQuestion, optionId: string) =>
    question.options.find((option) => option.id === optionId);

  const correctOption = activeQuestion
    ? optionById(activeQuestion, activeQuestion.correctAnswers[0] ?? '')
    : null;

  const renderHeader = () => (
    <header className="sticky top-0 z-30 no-print glass-header px-3 py-3 sm:px-6">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <Link to="/dashboard" className="shrink-0" aria-label="SayarCheck dashboard">
            <Logo size="sm" />
          </Link>
          <div className="hidden h-7 w-px bg-[var(--sc-border)] sm:block" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sc-primary)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                Live
              </span>
              {roomCode && (
                <span className="font-mono text-xs font-bold tracking-[0.18em] text-[var(--sc-primary)]">
                  {roomCode}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs font-semibold sc-muted sm:text-sm">
              {session?.title ?? test?.title ?? 'Live Game Host'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden sm:block">
            <SoundTogglePills mode={modeForSound} compact />
          </div>
          <Link
            to="/dashboard"
            className="glass-pill spring-press inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold sc-ink"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
        </div>
      </div>
    </header>
  );

  if (loading && !session) {
    return (
      <div className="min-h-screen bg-brand-canvas">
        {renderHeader()}
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sc-primary)]" />
          <p className="mt-4 text-sm font-semibold sc-muted">
            Preparing your live room...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div className="min-h-screen bg-brand-canvas">
        {renderHeader()}
        <div className="mx-auto max-w-lg px-4 py-16">
          <div className="glass-card rounded-3xl p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-xl font-bold sc-ink">Live Host unavailable</h1>
            <p role="alert" className="mt-2 text-sm sc-muted">
              {loadError ?? 'Unable to prepare the live room.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Link
                to="/dashboard"
                className="glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold sc-ink"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Link>
              {test && (
                <Link
                  to={`/builder/${test.id}`}
                  className="btn-brand inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
                >
                  Edit Questions
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isLastQuestion =
    session.currentIndex >= session.questions.length - 1;
  const timePct =
    session.status === 'question'
      ? Math.max(0, Math.min(100, (remainingMs / questionDuration) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-brand-canvas text-[var(--sc-ink)]">
      {renderHeader()}
      <ConfettiBurst active={session.status === 'podium' && session.mode !== 'exam'} />
      <SoundTogglePills
        mode={modeForSound}
        className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 sm:hidden"
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {actionError && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--sc-accent)]/35 bg-[var(--sc-accent)]/10 px-4 py-3 text-xs font-medium text-[var(--sc-accent)]"
          >
            <span className="break-words">{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* LOBBY */}
        {session.status === 'lobby' && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
            <motion.section
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-3xl p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider sc-muted">
                  <Users className="h-3.5 w-3.5" />
                  Lobby open
                </span>
                <span className="text-xs font-medium sc-muted">
                  {session.questions.length} question
                  {session.questions.length === 1 ? '' : 's'} ready
                </span>
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Scan to join the game
              </h1>
              <p className="mt-1.5 text-sm sc-muted">
                Students scan the QR code on their phone and enter a nickname. Or visit{' '}
                <span className="font-mono font-semibold text-[var(--sc-primary)]">
                  {typeof window !== 'undefined' ? window.location.origin : ''}/join
                </span>
              </p>

              <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-7">
                <div className="rounded-3xl bg-white p-3.5 shadow-sm ring-1 ring-black/10">
                  <QRCodeSVG
                    value={joinUrl}
                    size={196}
                    level="M"
                    marginSize={1}
                    bgColor="#FFFFFF"
                    fgColor="#1E2028"
                    title="Scan to join the live game"
                  />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-[11px] font-bold uppercase tracking-wider sc-muted">
                    Room code
                  </p>
                  <p className="mt-1 font-mono text-4xl font-black tracking-[0.22em] text-[var(--sc-primary)] sm:text-5xl">
                    {session.roomCode}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copyJoinLink()}
                    className="btn-secondary mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copied ? 'Link copied' : 'Copy join link'}
                  </button>
                  <p className="mt-3 text-xs sc-muted">
                    Keep this screen projected. Players appear here as they join.
                  </p>
                </div>
              </div>
            </motion.section>

            <motion.section
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 }}
              className="glass-card flex flex-col rounded-3xl p-6 sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider sc-muted">
                    Players in lobby
                  </p>
                  <motion.p
                    key={roomPlayersCount}
                    initial={reducedMotion ? false : { scale: 1.18 }}
                    animate={{ scale: 1 }}
                    className="mt-1 text-3xl font-extrabold"
                  >
                    {roomPlayersCount}
                  </motion.p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]">
                  <Users className="h-6 w-6" />
                </div>
              </div>

              <div className="mt-5 min-h-[150px] flex-1">
                {players.length === 0 ? (
                  <div className="flex h-full min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--sc-border-strong)] p-6 text-center">
                    <Loader2 className="h-5 w-5 animate-spin text-[var(--sc-primary)]" />
                    <p className="mt-2 text-xs font-medium sc-muted">
                      Waiting for the first player to scan...
                    </p>
                  </div>
                ) : (
                  <LayoutGroup>
                    <div className="flex flex-wrap gap-2">
                      <AnimatePresence initial={false}>
                        {leaderboard.map((player) => (
                          <motion.span
                            key={player.id}
                            layout
                            initial={{ opacity: 0, scale: 0.75, y: 8 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface-strong)] px-3 py-1.5 text-xs font-semibold shadow-xs"
                          >
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--sc-primary)] text-[10px] font-bold text-white">
                              {player.nickname.trim().charAt(0).toUpperCase() || '?'}
                            </span>
                            {player.nickname}
                            {player.studentCode && (
                              <span className="font-mono text-[10px] font-medium sc-muted">
                                {player.studentCode}
                              </span>
                            )}
                          </motion.span>
                        ))}
                      </AnimatePresence>
                    </div>
                  </LayoutGroup>
                )}
              </div>

              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={pendingAction || players.length === 0}
                  className="btn-brand inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pendingAction ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                  Start Quiz
                </button>
                <p className="text-center text-[11px] sc-muted">
                  {players.length === 0
                    ? 'At least one player is needed to start.'
                    : 'Ready when you are — every player will see Question 1 instantly.'}
                </p>
                <div className="flex justify-center sm:hidden">
                  <SoundTogglePills mode={modeForSound} />
                </div>
              </div>
            </motion.section>
          </div>
        )}

        {/* QUESTION BROADCAST */}
        {session.status === 'question' && activeQuestion && (
          <div className="space-y-5">
            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider sc-muted">
                    Question {session.currentIndex + 1} of {session.questions.length}
                  </p>
                  <p className="mt-1 text-sm font-semibold sc-ink">
                    {answeredCount} / {roomPlayersCount} answered
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-lg font-extrabold ${
                      remainingSeconds <= 5
                        ? 'bg-[var(--sc-accent)] text-white'
                        : 'bg-[var(--sc-primary)] text-white'
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    {formatDuration(remainingSeconds)}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--sc-surface-tint)]">
                  <div
                    className="h-full rounded-full bg-[var(--sc-primary)] transition-[width] duration-100 ease-linear"
                    style={{ width: `${timePct}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold sc-muted">
                  {answeredCount}/{roomPlayersCount || 0} locked in
                </span>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
              <motion.section
                key={activeQuestion.id}
                initial={reducedMotion ? false : { opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                className="glass-card rounded-3xl p-6 sm:p-8"
              >
                {activeQuestion.passage && (
                  <details className="mb-4 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-3.5 text-sm">
                    <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider sc-muted">
                      Reading passage
                    </summary>
                    <p className="mt-2 whitespace-pre-line leading-relaxed sc-ink">
                      {activeQuestion.passage}
                    </p>
                    {activeQuestion.passageMy && (
                      <p lang="my" className="font-my mt-2 whitespace-pre-line sc-muted">
                        {activeQuestion.passageMy}
                      </p>
                    )}
                  </details>
                )}
                {activeQuestion.imageUrl?.trim() && (
                  <img
                    src={activeQuestion.imageUrl.trim()}
                    alt="Question illustration"
                    className="mx-auto mb-4 max-h-64 w-auto max-w-full rounded-2xl border border-[var(--sc-border)] object-contain"
                  />
                )}
                <h2 className="text-xl font-extrabold leading-snug sm:text-3xl">
                  {activeQuestion.prompt}
                </h2>
                {activeQuestion.promptMy && (
                  <p lang="my" className="font-my mt-2 text-base font-semibold sc-muted">
                    {activeQuestion.promptMy}
                  </p>
                )}
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {activeQuestion.options.map((option, idx) => {
                    const style = getLiveAnswerStyle(idx);
                    return (
                      <div
                        key={option.id}
                        className="flex items-center gap-3 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-strong)] p-3.5"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: style.background, color: style.foreground }}
                        >
                          <LiveAnswerShape index={idx} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 text-sm font-semibold leading-snug">
                          {option.text}
                          {option.textMy && (
                            <span className="block font-my text-xs font-medium sc-muted">
                              {option.textMy}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </motion.section>

              <aside className="glass-card flex flex-col rounded-3xl p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[var(--sc-primary)]" />
                  <p className="text-xs font-bold uppercase tracking-wider sc-muted">
                    Live answers
                  </p>
                </div>
                <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl bg-[var(--sc-surface-soft)] p-5 text-center">
                  <motion.p
                    key={answeredCount}
                    initial={reducedMotion ? false : { scale: 1.25 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className="text-5xl font-black tracking-tight text-[var(--sc-primary)]"
                  >
                    {answeredCount}
                  </motion.p>
                  <p className="mt-1 text-sm font-semibold sc-ink">
                    {answeredCount} / {roomPlayersCount} answered
                  </p>
                  <p className="mt-2 text-xs sc-muted">
                    Answers lock the moment a player taps. Reveal when ready or let the timer finish.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReveal}
                  disabled={pendingAction}
                  className="btn-brand mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:opacity-50"
                >
                  {pendingAction ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Show Results
                </button>
              </aside>
            </div>
          </div>
        )}

        {/* REVEAL */}
        {session.status === 'reveal' && activeQuestion && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider sc-muted">
                  Question {session.currentIndex + 1} of {session.questions.length} · Results
                </p>
                <h1 className="mt-1 text-xl font-extrabold sm:text-2xl">
                  {activeQuestion.prompt}
                </h1>
                {activeQuestion.promptMy && (
                  <p lang="my" className="font-my mt-1 text-sm font-semibold sc-muted">
                    {activeQuestion.promptMy}
                  </p>
                )}
              </div>
              <span className="glass-pill rounded-full px-3 py-1.5 text-xs font-bold sc-muted">
                {answeredCount} / {roomPlayersCount} answered
              </span>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <section className="glass-card rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold sc-ink">Answer distribution</h2>
                  {correctOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sc-complement)]">
                      <CheckCircle2 className="h-4 w-4" />
                      Correct: {correctOption.text}
                    </span>
                  )}
                </div>
                <div className="mt-4 space-y-3">
                  {activeQuestion.options.map((option, idx) => {
                    const style = getLiveAnswerStyle(idx);
                    const isCorrect = activeQuestion.correctAnswers.includes(option.id);
                    const count = distribution[option.id] ?? 0;
                    const share =
                      answeredCount > 0
                        ? Math.round((count / answeredCount) * 100)
                        : 0;
                    return (
                      <div
                        key={option.id}
                        className={`rounded-2xl border p-3.5 ${
                          isCorrect
                            ? 'border-[var(--sc-complement)] bg-[color-mix(in_srgb,var(--sc-complement)_10%,transparent)]'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface-soft)]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                            style={{ backgroundColor: style.background, color: style.foreground }}
                          >
                            <LiveAnswerShape index={idx} className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold leading-snug">
                              {option.text}
                              {option.textMy && (
                                <span className="ml-1.5 font-my text-xs font-normal sc-muted">
                                  {option.textMy}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-lg font-extrabold">{count}</p>
                            <p className="text-[10px] font-semibold sc-muted">{share}%</p>
                          </div>
                        </div>
                        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--sc-surface-tint)]">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${share}%` }}
                            transition={
                              reducedMotion
                                ? { duration: 0 }
                                : { type: 'spring', stiffness: 180, damping: 26 }
                            }
                            className="h-full rounded-full"
                            style={{ backgroundColor: isCorrect ? 'var(--sc-complement)' : style.background }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="glass-card rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold sc-ink">
                    <Trophy className="h-4 w-4 text-[var(--sc-primary)]" />
                    Top 5 Leaderboard
                  </h2>
                  <span className="text-[11px] font-semibold sc-muted">
                    {players.length} player{players.length === 1 ? '' : 's'}
                  </span>
                </div>
                {topFive.length === 0 ? (
                  <p className="mt-6 rounded-2xl border border-dashed border-[var(--sc-border-strong)] p-6 text-center text-xs sc-muted">
                    No players joined this round yet.
                  </p>
                ) : (
                  <LayoutGroup>
                    <div className="mt-4 space-y-2">
                      <AnimatePresence initial={false}>
                        {topFive.map((entry) => {
                          const gained = activeQuestion
                            ? entry.answers?.[activeQuestion.id]?.points
                            : undefined;
                          return (
                            <motion.div
                              key={entry.id}
                              layout
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                              className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 ${
                                entry.rank === 1
                                  ? 'border-[var(--sc-primary)]/35 bg-[var(--sc-surface-tint)]'
                                  : 'border-[var(--sc-border)] bg-[var(--sc-surface-soft)]'
                              }`}
                            >
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--sc-surface-strong)] text-xs font-extrabold sc-ink">
                                {entry.rank}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold">
                                  {entry.nickname}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] sc-muted">
                                  <span>
                                    {entry.correctCount} correct
                                  </span>
                                  {entry.streak >= 2 && (
                                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--sc-quiz-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--sc-quiz-ink)]">
                                      <Flame className="h-3 w-3" />
                                      {entry.streak} streak
                                    </span>
                                  )}
                                  {gained !== undefined && (
                                    <span className="font-semibold text-[var(--sc-complement)]">
                                      +{gained}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-sm font-extrabold">
                                {entry.score}
                              </span>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </LayoutGroup>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={pendingAction}
                  className="btn-brand mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:opacity-50"
                >
                  {pendingAction && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isLastQuestion ? 'Show Final Podium' : 'Next Question'}
                </button>
              </section>
            </div>
          </div>
        )}

        {/* PODIUM */}
        {session.status === 'podium' && (
          <div className="space-y-6">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sc-surface-tint)] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--sc-primary)]">
                <Sparkles className="h-3.5 w-3.5" />
                Final Podium
              </span>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                {topThree[0]?.nickname ? `${topThree[0].nickname} wins!` : 'Game complete!'}
              </h1>
              <p className="mt-1.5 text-sm sc-muted">
                {session.title} · {players.length} player{players.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="glass-card rounded-3xl p-6 sm:p-8">
              <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
                {[topThree[1], topThree[0], topThree[2]].map((entry, slotIdx) => {
                  const place = slotIdx === 0 ? 2 : slotIdx === 1 ? 1 : 3;
                  const heightClass =
                    place === 1 ? 'min-h-[210px]' : place === 2 ? 'min-h-[165px]' : 'min-h-[135px]';
                  if (!entry) {
                    return (
                      <div
                        key={`empty-${place}`}
                        className={`flex flex-col items-center justify-end rounded-2xl border border-dashed border-[var(--sc-border-strong)] p-4 text-center ${heightClass}`}
                      >
                        <Medal className="h-6 w-6 opacity-30" />
                        <p className="mt-2 text-xs font-semibold sc-muted">
                          {place === 1 ? '1st' : place === 2 ? '2nd' : '3rd'} place
                        </p>
                      </div>
                    );
                  }
                  return (
                    <motion.div
                      key={entry.id}
                      initial={
                        reducedMotion ? false : { opacity: 0, y: 48, scale: 0.94 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 240,
                        damping: 22,
                        delay: place === 1 ? 0.15 : place === 2 ? 0.05 : 0.25,
                      }}
                      className={`relative flex flex-col items-center justify-end overflow-hidden rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-4 text-center ${heightClass} ${
                        place === 1 ? 'ring-2 ring-[var(--sc-primary)]/40' : ''
                      }`}
                    >
                      {place === 1 && (
                        <Crown className="h-7 w-7 text-[#C98A00]" aria-hidden="true" />
                      )}
                      {place !== 1 && (
                        <Medal
                          className={`h-6 w-6 ${
                            place === 2 ? 'text-slate-400' : 'text-amber-700'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <p
                        className={`mt-2 w-full truncate font-extrabold ${
                          place === 1 ? 'text-lg' : 'text-sm'
                        }`}
                      >
                        {entry.nickname}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-[var(--sc-primary)]">
                        {entry.score} pts
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1 text-[10px] sc-muted">
                        <span>{entry.correctCount} correct</span>
                        {entry.streak >= 2 && (
                          <span className="inline-flex items-center gap-0.5 font-bold text-[var(--sc-quiz-ink)]">
                            <Flame className="h-3 w-3" />
                            {entry.streak}
                          </span>
                        )}
                      </div>
                      <span className="mt-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--sc-primary)] text-xs font-black text-white">
                        {place}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {leaderboard.length > 3 && (
              <div className="glass-card rounded-3xl p-5 sm:p-6">
                <h2 className="text-sm font-bold sc-ink">Full standings</h2>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {leaderboard.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center gap-3 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3.5 py-2.5"
                    >
                      <span className="w-6 text-center text-xs font-extrabold sc-muted">
                        #{entry.rank}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {entry.nickname}
                      </span>
                      {entry.streak >= 2 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--sc-quiz-ink)]">
                          <Flame className="h-3 w-3" />
                          {entry.streak}
                        </span>
                      )}
                      <span className="font-mono text-sm font-bold">{entry.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => void handleSaveSummary()}
                disabled={pendingAction || savedSummary}
                className="btn-brand inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:opacity-60"
              >
                {pendingAction ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : savedSummary ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {savedSummary ? 'Summary Saved' : 'Save Summary'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="btn-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                <LayoutDashboard className="h-4 w-4" />
                Back to Dashboard
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
