import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  LogIn,
  Medal,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { SoundTogglePills } from '../components/SoundTogglePills';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { LiveAnswerShape, getLiveAnswerStyle } from '../components/LiveShape';
import { useSoundPreferences } from '../hooks/useSoundPreferences';
import {
  getLivePlayer,
  getLiveSession,
  joinLiveSession,
  submitLiveAnswer,
  subscribeLivePlayers,
  subscribeLiveSession,
} from '../services/liveSessions';
import type { LivePlayer, LiveSession, LiveTransport } from '../types/live';
import { formatIntegrationError } from '../utils/examAssignments';
import { formatDuration } from '../utils/grading';
import { computeRealtimeLeaderboard } from '../utils/liveScoring';
import { soundEngine } from '../utils/soundEngine';

const playerStorageKey = (roomCode: string) =>
  `sayarcheck_live_player_${roomCode.toUpperCase()}`;

export function LiveJoinPage() {
  const { roomCode: roomParam } = useParams<{ roomCode?: string }>();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const roomCode = (roomParam ?? '').trim().toUpperCase();

  const [codeInput, setCodeInput] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [session, setSession] = useState<LiveSession | null>(null);
  const [transport, setTransport] = useState<LiveTransport | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(Boolean(roomCode));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<LivePlayer | null>(null);
  const [nickname, setNickname] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [pendingAnswerId, setPendingAnswerId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const podiumSfxRef = useRef(false);
  const prevQuestionIdRef = useRef<string | null>(null);

  const soundMode = session?.mode ?? null;
  useSoundPreferences(soundMode);

  // Reset state & load room when route room code changes.
  useEffect(() => {
    if (!roomCode) {
      setSession(null);
      setTransport(null);
      setLoadingRoom(false);
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setLoadingRoom(true);
    setLoadError(null);
    setSession(null);
    setTransport(null);
    setPlayers([]);
    setPlayerId(null);
    setCurrentPlayer(null);
    setJoinError(null);
    setAnswerError(null);
    setPendingAnswerId(null);

    const load = async () => {
      try {
        const result = await getLiveSession(roomCode);
        if (cancelled) return;
        if (!result.session) {
          setLoadError(
            `No live room found for code "${roomCode}". Check the code and try again.`
          );
          setLoadingRoom(false);
          return;
        }
        setSession(result.session);
        setTransport(result.transport);
        try {
          const stored = localStorage.getItem(playerStorageKey(roomCode));
          if (stored) {
            const existing = await getLivePlayer(roomCode, stored, result.transport);
            if (cancelled) return;
            if (existing) {
              setPlayerId(stored);
              setCurrentPlayer(existing);
              setNickname(existing.nickname);
            } else {
              localStorage.removeItem(playerStorageKey(roomCode));
            }
          }
        } catch {
          // Ignore rejoin lookup failures — the player can still join fresh.
        }
        if (!cancelled) setLoadingRoom(false);
      } catch (error) {
        if (cancelled) return;
        console.error('SayarCheck: failed to load live room:', error);
        setLoadError(
          formatIntegrationError(
            error,
            'Unable to reach the live room. Check your connection and try again.'
          )
        );
        setLoadingRoom(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [roomCode, reloadNonce]);

  // Live subscriptions once transport is known.
  useEffect(() => {
    if (!roomCode || !transport) return;
    const unsubSession = subscribeLiveSession(
      roomCode,
      (next) => {
        if (!next) {
          setLoadError('This live room was closed by the host.');
          return;
        }
        setSession(next);
      },
      (error) => {
        console.error('SayarCheck live session listener error:', error);
        setLoadError(
          formatIntegrationError(
            error,
            'Live connection interrupted. Check your connection.'
          )
        );
      },
      transport
    );
    const unsubPlayers = subscribeLivePlayers(
      roomCode,
      (next) => setPlayers(next),
      (error) => {
        console.error('SayarCheck live players listener error:', error);
        setLoadError(
          formatIntegrationError(
            error,
            'Unable to sync the player list. Check Firestore permissions.'
          )
        );
      },
      transport
    );
    return () => {
      unsubSession();
      unsubPlayers();
    };
  }, [roomCode, transport]);

  // Countdown ticker while a question is live.
  useEffect(() => {
    if (session?.status !== 'question') return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [session?.status, session?.currentIndex, session?.questionStartedAt]);

  const activeQuestion =
    session && session.status !== 'lobby'
      ? session.questions[session.currentIndex] ?? null
      : null;

  // Reset local tap lock when the active question changes.
  useEffect(() => {
    const qid = activeQuestion?.id ?? null;
    if (qid !== prevQuestionIdRef.current) {
      prevQuestionIdRef.current = qid;
      setPendingAnswerId(null);
      setAnswerError(null);
    }
  }, [activeQuestion?.id]);

  const myPlayer = playerId
    ? players.find((player) => player.id === playerId) ?? currentPlayer
    : null;

  const effectivePlayers = useMemo(() => {
    if (!playerId || !currentPlayer) return players;
    const found = players.some((player) => player.id === playerId);
    if (!found) return [...players, currentPlayer];
    return players.map((player) =>
      player.id === playerId
        ? {
            ...player,
            ...currentPlayer,
            answers: { ...player.answers, ...currentPlayer.answers },
          }
        : player
    );
  }, [players, playerId, currentPlayer]);

  const leaderboard = useMemo(
    () => computeRealtimeLeaderboard(effectivePlayers),
    [effectivePlayers]
  );
  const myRank = leaderboard.find((entry) => entry.id === playerId) ?? null;

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || !roomCode) return;
    if (!nickname.trim()) {
      setJoinError('Enter a nickname to join.');
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const player = await joinLiveSession({
        roomCode,
        nickname,
        studentCode,
        transport: transport ?? undefined,
      });
      setPlayerId(player.id);
      setCurrentPlayer(player);
      localStorage.setItem(playerStorageKey(roomCode), player.id);
      soundEngine.playSfx('join');
    } catch (error) {
      console.error('SayarCheck: join live room failed:', error);
      setJoinError(
        formatIntegrationError(
          error,
          'Unable to join right now. Check your connection and try again.'
        )
      );
    } finally {
      setJoining(false);
    }
  };

  const questionDuration = session?.questionDurationMs ?? 20_000;
  const remainingMs =
    session?.status === 'question'
      ? Math.max(
          0,
          questionDuration - Math.max(0, now - session.questionStartedAt)
        )
      : 0;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const timeUp = session?.status === 'question' && remainingMs <= 0;

  const myAnswer = activeQuestion
    ? myPlayer?.answers?.[activeQuestion.id]
    : undefined;

  const handleAnswer = async (
    question: NonNullable<typeof activeQuestion>,
    optionId: string
  ) => {
    if (!session || !roomCode || !playerId || !transport) return;
    if (myAnswer || pendingAnswerId) return;
    if (timeUp) {
      setAnswerError('Time is up for this question.');
      return;
    }
    setPendingAnswerId(optionId);
    setAnswerError(null);
    const elapsedMs = Math.max(0, Date.now() - session.questionStartedAt);
    try {
      const result = await submitLiveAnswer({
        roomCode,
        playerId,
        questionId: question.id,
        answerId: optionId,
        correctAnswers: question.correctAnswers,
        elapsedMs,
        durationMs: questionDuration,
        transport,
      });
      setCurrentPlayer(result.player);
      soundEngine.playSfx(result.answer.isCorrect ? 'correct' : 'wrong');
    } catch (error) {
      console.error('SayarCheck: submitting live answer failed:', error);
      setPendingAnswerId(null);
      const message = formatIntegrationError(
        error,
        'Unable to send your answer. Check your connection and try again.'
      );
      if (/already locked/i.test(message)) {
        // Treat as locked: the next sync will fill in the stored answer.
        setAnswerError(null);
      } else {
        setAnswerError(message);
      }
    }
  };

  // Podium fanfare once per session.
  useEffect(() => {
    if (session?.status === 'podium' && !podiumSfxRef.current) {
      podiumSfxRef.current = true;
      soundEngine.playSfx('fanfare');
    }
    if (session?.status === 'lobby') {
      podiumSfxRef.current = false;
    }
  }, [session?.status]);

  // Enter a room code manually (/join).
  if (!roomCode) {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        <header className="px-4 py-5 sm:px-8 max-w-4xl w-full mx-auto flex items-center justify-between">
          <Link to="/">
            <Logo size="md" />
          </Link>
        </header>
        <main className="flex flex-1 items-center justify-center px-4 pb-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = codeInput.trim().toUpperCase();
              if (clean) navigate(`/join/${clean}`);
            }}
            className="glass-card w-full max-w-md rounded-3xl p-7 sm:p-8 animate-fade-in-up"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-center text-2xl font-extrabold tracking-tight sc-ink">
              Join a Live Game
            </h1>
            <p className="mt-1.5 text-center text-sm sc-muted">
              Enter the 6-character room code shown on your teacher&apos;s screen.
            </p>
            <label
              htmlFor="live-room-code"
              className="mt-6 block text-xs font-bold uppercase tracking-wider sc-muted"
            >
              Room code
            </label>
            <input
              id="live-room-code"
              type="text"
              value={codeInput}
              onChange={(e) =>
                setCodeInput(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 6)
                )
              }
              placeholder="e.g. K7M2QP"
              autoComplete="off"
              autoCapitalize="characters"
              className="input-glass mt-2 w-full rounded-2xl px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.2em] uppercase"
            />
            <button
              type="submit"
              disabled={codeInput.trim().length < 4}
              className="btn-brand mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-4 text-center text-[11px] sc-muted">
              Or scan the QR code from the teacher&apos;s screen to skip this step.
            </p>
          </form>
        </main>
      </div>
    );
  }

  const renderHeader = () => (
    <header className="px-4 py-4 sm:px-6 max-w-2xl w-full mx-auto flex items-center justify-between gap-3">
      <Link to="/" aria-label="SayarCheck home">
        <Logo size="sm" />
      </Link>
      <div className="flex items-center gap-2">
        {session && (
          <span className="glass-pill rounded-full px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.14em] text-[var(--sc-primary)]">
            {session.roomCode}
          </span>
        )}
        {session && <SoundTogglePills mode={session.mode} compact />}
      </div>
    </header>
  );

  if (loadingRoom) {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        {renderHeader()}
        <main className="flex flex-1 flex-col items-center justify-center px-4 pb-12 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--sc-primary)]" />
          <p className="mt-3 text-sm font-semibold sc-muted">Joining room {roomCode}...</p>
        </main>
      </div>
    );
  }

  if (!session || loadError) {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        {renderHeader()}
        <main className="flex flex-1 items-center justify-center px-4 pb-12">
          <div className="glass-card w-full max-w-md rounded-3xl p-7 text-center animate-fade-in-up">
            <AlertCircle className="mx-auto h-10 w-10 text-[var(--sc-accent)]" />
            <h1 className="mt-3 text-xl font-bold sc-ink">Room unavailable</h1>
            <p role="alert" className="mt-2 text-sm sc-muted break-words">
              {loadError ?? 'Live room not found.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setReloadNonce((value) => value + 1)}
                className="btn-brand inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Try again
              </button>
              <Link
                to="/join"
                className="glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold sc-ink"
              >
                Enter a different code
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // JOIN FORM
  if (!playerId || !myPlayer) {
    const gameStarted = session.status !== 'lobby';
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        <ConfettiBurst active={session.status === 'podium' && session.mode !== 'exam'} />
        {renderHeader()}
        <main className="flex flex-1 items-center justify-center px-4 pb-12">
          {session.status === 'podium' ? (
            <div className="glass-card w-full max-w-md rounded-3xl p-7 text-center animate-fade-in-up">
              <Trophy className="mx-auto h-10 w-10 text-[var(--sc-primary)]" />
              <h1 className="mt-3 text-xl font-bold sc-ink">This game has ended</h1>
              <p className="mt-2 text-sm sc-muted">
                Ask your teacher for a new room code to play again.
              </p>
              <Link
                to="/join"
                className="btn-brand mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Join another room
              </Link>
            </div>
          ) : (
            <form
              onSubmit={handleJoin}
              className="glass-card w-full max-w-md rounded-3xl p-6 sm:p-8 animate-fade-in-up"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sc-surface-tint)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--sc-primary)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live Game
                </span>
                <span className="text-xs font-semibold sc-muted">
                  {session.questions.length} question
                  {session.questions.length === 1 ? '' : 's'}
                </span>
              </div>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight sc-ink">
                {session.title}
              </h1>
              <p className="mt-1 text-sm sc-muted">
                Enter a nickname so your teacher can see you on the leaderboard.
              </p>

              {gameStarted && (
                <div className="mt-4 rounded-2xl border border-[var(--sc-quiz)]/35 bg-[var(--sc-quiz-soft)] px-4 py-3 text-xs font-semibold text-[var(--sc-quiz-ink)]">
                  This game is already in progress. Wait for the teacher&apos;s next room.
                </div>
              )}
              {joinError && (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl border border-[var(--sc-accent)]/35 bg-[var(--sc-accent)]/10 px-4 py-3 text-xs font-medium text-[var(--sc-accent)] break-words"
                >
                  {joinError}
                </div>
              )}

              <label
                htmlFor="live-nickname"
                className="mt-5 block text-xs font-bold uppercase tracking-wider sc-muted"
              >
                Nickname *
              </label>
              <input
                id="live-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 40))}
                placeholder="e.g. Aung Min"
                autoComplete="nickname"
                required
                maxLength={40}
                className="input-glass mt-1.5 w-full rounded-2xl px-4 py-3 text-sm font-semibold"
              />

              <label
                htmlFor="live-student-code"
                className="mt-4 block text-xs font-semibold sc-muted"
              >
                Student code (optional)
              </label>
              <input
                id="live-student-code"
                type="text"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value.toUpperCase().slice(0, 24))}
                placeholder="SL-XXXXXX"
                autoComplete="off"
                className="input-glass mt-1.5 w-full rounded-2xl px-4 py-2.5 font-mono text-sm"
              />

              <button
                type="submit"
                disabled={joining || gameStarted || !nickname.trim()}
                className="btn-brand mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {joining ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                Join Game
              </button>
              <p className="mt-3 text-center text-[11px] sc-muted">
                No account is needed — your nickname is only used for this game.
              </p>
            </form>
          )}
        </main>
      </div>
    );
  }

  const mergedPlayer = myPlayer;
  const mode = session.mode;

  // PODIUM (final results)
  if (session.status === 'podium') {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        <ConfettiBurst active={mode !== 'exam'} />
        {renderHeader()}
        <main className="flex flex-1 items-center justify-center px-4 pb-12">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="glass-card w-full max-w-md rounded-3xl p-7 text-center sm:p-9"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]">
              <Trophy className="h-8 w-8" />
            </div>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-wider sc-muted">
              Final Result
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sc-ink">
              {myRank?.rank === 1
                ? 'You won! 🎉'
                : myRank?.rank && myRank.rank <= 3
                ? `Top ${myRank.rank} finish!`
                : 'Great game!'}
            </h1>
            <p className="mt-1 text-sm sc-muted">{mergedPlayer.nickname}</p>

            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-3">
                <p className="text-[11px] font-semibold sc-muted">Rank</p>
                <p className="mt-1 text-2xl font-black text-[var(--sc-primary)]">
                  #{myRank?.rank ?? '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-3">
                <p className="text-[11px] font-semibold sc-muted">Score</p>
                <p className="mt-1 text-2xl font-black">{mergedPlayer.score}</p>
              </div>
              <div className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-3">
                <p className="text-[11px] font-semibold sc-muted">Correct</p>
                <p className="mt-1 text-2xl font-black">
                  {mergedPlayer.correctCount}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2 text-left">
              {leaderboard.slice(0, 3).map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 ${
                    entry.id === playerId
                      ? 'border-[var(--sc-primary)]/40 bg-[var(--sc-surface-tint)]'
                      : 'border-[var(--sc-border)] bg-[var(--sc-surface-soft)]'
                  }`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--sc-surface-strong)] text-xs font-extrabold">
                    {entry.rank}
                  </span>
                  {entry.rank === 1 ? (
                    <Trophy className="h-4 w-4 text-[var(--sc-primary)]" />
                  ) : (
                    <Medal className="h-4 w-4 sc-muted" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {entry.nickname}
                  </span>
                  <span className="font-mono text-sm font-bold">{entry.score}</span>
                </div>
              ))}
            </div>

            <Link
              to="/"
              className="btn-brand mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 py-3 text-sm font-bold"
            >
              Back to Home
            </Link>
          </motion.div>
        </main>
      </div>
    );
  }

  // LOBBY WAITING
  if (session.status === 'lobby') {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        {renderHeader()}
        <main className="flex flex-1 items-center justify-center px-4 pb-12">
          <div className="glass-card w-full max-w-md rounded-3xl p-7 text-center sm:p-8 animate-fade-in-up">
            <motion.div
              animate={
                reducedMotion
                  ? undefined
                  : { scale: [1, 1.06, 1] }
              }
              transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--sc-primary)] text-white"
            >
              <CheckCircle2 className="h-8 w-8" />
            </motion.div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight sc-ink">
              You&apos;re in, {mergedPlayer.nickname}!
            </h1>
            <p className="mt-1.5 text-sm sc-muted">
              Waiting for your teacher to start the game...
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3.5 py-1.5 text-xs font-semibold sc-muted">
              <Users className="h-3.5 w-3.5" />
              {effectivePlayers.length} player
              {effectivePlayers.length === 1 ? '' : 's'} ready
            </div>
            <div className="mt-5 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-4 text-left text-xs sc-muted">
              <p className="font-bold sc-ink">How to play</p>
              <ul className="mt-2 space-y-1.5">
                <li>• Tap the shape + answer that matches the question.</li>
                <li>• Answer faster to earn up to 1,000 points.</li>
                <li>• Your answer locks instantly — no changing your mind!</li>
              </ul>
            </div>
            <div className="mt-5 flex justify-center">
              <SoundTogglePills mode={session.mode} />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!activeQuestion) {
    return (
      <div className="min-h-screen bg-brand-canvas flex flex-col">
        {renderHeader()}
        <main className="flex flex-1 items-center justify-center px-4 pb-12 text-center">
          <p className="text-sm font-semibold sc-muted">
            Waiting for the next question...
          </p>
        </main>
      </div>
    );
  }

  const correctOption = activeQuestion.options.find(
    (option) => option.id === activeQuestion.correctAnswers[0]
  );
  const selectedAnswerId = myAnswer?.answerId ?? pendingAnswerId;
  const showAnswerResult = Boolean(myAnswer);
  const isReveal = session.status === 'reveal';
  const timePct =
    session.status === 'question'
      ? Math.max(0, Math.min(100, (remainingMs / questionDuration) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-brand-canvas flex flex-col">
      {renderHeader()}
      <main className="mx-auto w-full max-w-2xl flex-1 px-3.5 pb-10 sm:px-6">
        {/* Status card */}
        {loadError && (
          <div
            role="alert"
            className="mb-3 rounded-2xl border border-[var(--sc-accent)]/35 bg-[var(--sc-accent)]/10 px-4 py-2.5 text-xs font-medium text-[var(--sc-accent)]"
          >
            {loadError}
          </div>
        )}
        {answerError && (
          <div
            role="alert"
            className="mb-3 rounded-2xl border border-[var(--sc-accent)]/35 bg-[var(--sc-accent)]/10 px-4 py-2.5 text-xs font-medium text-[var(--sc-accent)]"
          >
            {answerError}
          </div>
        )}

        <div className="glass-card rounded-3xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider sc-muted">
                Question {session.currentIndex + 1} of {session.questions.length}
              </p>
              <p className="mt-0.5 truncate text-xs font-semibold sc-ink">
                {session.title}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {myRank && (
                <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold sc-ink">
                  <Trophy className="h-3 w-3 text-[var(--sc-primary)]" />
                  #{myRank.rank} · {mergedPlayer.score}
                </span>
              )}
              {session.status === 'question' && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-bold ${
                    remainingSeconds <= 5
                      ? 'bg-[var(--sc-accent)] text-white'
                      : 'bg-[var(--sc-primary)] text-white'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {formatDuration(remainingSeconds)}
                </span>
              )}
            </div>
          </div>
          {session.status === 'question' && (
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--sc-surface-tint)]">
              <div
                className="h-full rounded-full bg-[var(--sc-primary)] transition-[width] duration-100 ease-linear"
                style={{ width: `${timePct}%` }}
              />
            </div>
          )}
        </div>

        {/* Question card */}
        <motion.section
          key={activeQuestion.id}
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 28 }}
          className="glass-card mt-3.5 rounded-3xl p-5 sm:p-6"
        >
          {activeQuestion.passage && (
            <details className="mb-4 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] p-3 text-xs">
              <summary className="flex cursor-pointer items-center gap-1.5 font-bold uppercase tracking-wider sc-muted">
                <BookOpen className="h-3.5 w-3.5" />
                Reading passage
              </summary>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed sc-ink">
                {activeQuestion.passage}
              </p>
              {activeQuestion.passageMy && (
                <p lang="my" className="font-my mt-2 whitespace-pre-line text-sm sc-muted">
                  {activeQuestion.passageMy}
                </p>
              )}
            </details>
          )}
          {activeQuestion.imageUrl?.trim() && (
            <img
              src={activeQuestion.imageUrl.trim()}
              alt="Question illustration"
              className="mx-auto mb-4 max-h-52 w-auto max-w-full rounded-2xl border border-[var(--sc-border)] object-contain"
            />
          )}
          <h1 className="text-lg font-extrabold leading-snug sm:text-2xl">
            {activeQuestion.prompt}
          </h1>
          {activeQuestion.promptMy && (
            <p lang="my" className="font-my mt-1.5 text-sm font-semibold sc-muted">
              {activeQuestion.promptMy}
            </p>
          )}
        </motion.section>

        {/* Instant feedback banner */}
        <AnimatePresence mode="wait">
          {showAnswerResult && myAnswer && (
            <motion.div
              key={`${activeQuestion.id}-${myAnswer.answerId}`}
              initial={reducedMotion ? false : { opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className={`mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-4 ${
                myAnswer.isCorrect
                  ? 'border-[#1E9E5A]/45 bg-[#1E9E5A]/12'
                  : 'border-[var(--sc-accent)]/40 bg-[var(--sc-accent)]/10'
              }`}
              aria-live="polite"
            >
              <div className="flex items-center gap-3">
                {myAnswer.isCorrect ? (
                  <CheckCircle2 className="h-7 w-7 shrink-0 text-[#1E9E5A]" />
                ) : (
                  <XCircle className="h-7 w-7 shrink-0 text-[var(--sc-accent)]" />
                )}
                <div>
                  <p className="text-base font-extrabold sc-ink">
                    {myAnswer.isCorrect ? 'Correct!' : 'Not Quite'}
                  </p>
                  <p className="text-xs font-semibold sc-muted">
                    {myAnswer.isCorrect
                      ? `+${myAnswer.points} pts · answered in ${(
                          myAnswer.elapsedMs / 1000
                        ).toFixed(1)}s`
                      : 'Answer locked — 0 pts this round'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {myPlayer.streak >= 2 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--sc-quiz-soft)] px-2.5 py-1 text-xs font-bold text-[var(--sc-quiz-ink)]">
                    <Flame className="h-3.5 w-3.5" />
                    {myPlayer.streak} streak
                  </span>
                )}
                <span className="rounded-full bg-[var(--sc-surface-strong)] px-3 py-1 text-xs font-bold sc-ink">
                  {mergedPlayer.score} pts
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Answer buttons OR locked waiting state */}
        {!showAnswerResult ? (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:gap-3">
            {activeQuestion.options.map((option, idx) => {
              const style = getLiveAnswerStyle(idx);
              const isPending = pendingAnswerId === option.id;
              const disabled = Boolean(pendingAnswerId) || timeUp || isReveal;
              return (
                <motion.button
                  key={option.id}
                  type="button"
                  disabled={disabled}
                  whileTap={disabled || reducedMotion ? undefined : { scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                  onClick={() => void handleAnswer(activeQuestion, option.id)}
                  aria-pressed={isPending}
                  className="relative flex min-h-[116px] flex-col items-center justify-center gap-2 rounded-3xl p-3.5 text-center font-bold shadow-md transition-opacity disabled:opacity-55 sm:min-h-[136px]"
                  style={{
                    backgroundColor: style.background,
                    color: style.foreground,
                  }}
                >
                  <span className="flex h-9 w-9 items-center justify-center">
                    {isPending ? (
                      <Loader2 className="h-7 w-7 animate-spin" />
                    ) : (
                      <LiveAnswerShape index={idx} className="h-8 w-8" />
                    )}
                  </span>
                  <span className="text-base font-extrabold leading-snug sm:text-lg">
                    {option.text}
                  </span>
                  {option.textMy && (
                    <span lang="my" className="font-my text-xs font-medium leading-snug opacity-90">
                      {option.textMy}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        ) : (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card mt-3.5 rounded-3xl p-5 text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--sc-surface-tint)] text-[var(--sc-primary)]">
              {myAnswer?.isCorrect ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <XCircle className="h-6 w-6" />
              )}
            </div>
            <p className="mt-2.5 text-sm font-bold sc-ink">
              {isReveal
                ? correctOption
                  ? `Correct answer: ${correctOption.text}`
                  : 'Answer revealed'
                : myAnswer?.isCorrect
                ? 'Answer locked — waiting for the class...'
                : 'Answer locked — waiting for the class...'}
            </p>
            <p className="mt-1 text-xs sc-muted">
              {isReveal
                ? `Live rank #${myRank?.rank ?? '—'} · ${mergedPlayer.score} pts`
                : 'Answers are locked. Stay on this screen for the next question.'}
            </p>
          </motion.div>
        )}

        {/* Locked-in answer preview while pending (before result arrives) */}
        {!showAnswerResult && selectedAnswerId && (
          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold sc-muted">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Answer locked in
          </div>
        )}

        {/* Live rank between questions */}
        {(showAnswerResult || isReveal) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold sc-muted">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)] px-3 py-1.5">
              <Users className="h-3.5 w-3.5" />
              {effectivePlayers.length} player
              {effectivePlayers.length === 1 ? '' : 's'}
            </span>
            {myRank && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)] px-3 py-1.5">
                <Trophy className="h-3.5 w-3.5 text-[var(--sc-primary)]" />
                Live rank #{myRank.rank} · {mergedPlayer.score} pts
              </span>
            )}
            {session.status === 'question' && (
              <span className="inline-flex items-center gap-1 px-1 text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc-primary)] animate-pulse" />
                Waiting for reveal...
              </span>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
