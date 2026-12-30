import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, RotateCcw } from 'lucide-react';
import { formatDuration } from '../utils/grading';
import {
  PORTAL_STRINGS,
  pickText,
  type PortalLocale,
} from '../i18n/portalStrings';
import type { TestMode } from '../types/sayarcheck';

interface AudioPlayerProps {
  src: string;
  storageKey?: string;
  maxPlays?: number;
  locale?: PortalLocale;
  mode?: TestMode;
  compact?: boolean;
  label?: string;
}

const SPEEDS = [0.8, 1, 1.2] as const;

export function AudioPlayer({
  src,
  storageKey,
  maxPlays,
  locale = 'en',
  mode = 'assessment',
  compact = false,
  label,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playsUsed, setPlaysUsed] = useState<number>(() => {
    if (!storageKey || !maxPlays) return 0;
    try {
      const saved = Number(localStorage.getItem(storageKey));
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const countedCurrentRunRef = useRef(false);

  const isMyUI = locale === 'my';
  const remaining = maxPlays !== undefined ? Math.max(0, maxPlays - playsUsed) : null;
  const limitReached = remaining !== null && remaining <= 0 && !playing;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onTime = () => setCurrentTime(audio.currentTime);
    const onEnded = () => {
      setPlaying(false);
      countedCurrentRunRef.current = false;
      setCurrentTime(0);
    };
    const onPause = () => setPlaying(false);

    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('pause', onPause);
    };
  }, [src]);

  const incrementPlayCount = () => {
    if (!maxPlays || countedCurrentRunRef.current) return;
    countedCurrentRunRef.current = true;
    setPlaysUsed((prev) => {
      const next = prev + 1;
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, String(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    if (limitReached) return;
    try {
      audio.playbackRate = speed;
      await audio.play();
      setPlaying(true);
      incrementPlayCount();
    } catch {
      setPlaying(false);
    }
  };

  const handleScrub = (nextVal: number) => {
    const audio = audioRef.current;
    if (!audio || limitReached) return;
    audio.currentTime = nextVal;
    setCurrentTime(nextVal);
  };

  const handleRestart = async () => {
    const audio = audioRef.current;
    if (!audio || limitReached) return;
    countedCurrentRunRef.current = false;
    audio.currentTime = 0;
    setCurrentTime(0);
    await togglePlay();
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  const btnBg =
    mode === 'quiz'
      ? 'bg-amber-500 hover:bg-amber-600'
      : mode === 'exam'
      ? 'bg-slate-900 hover:bg-slate-800'
      : 'bg-teal-600 hover:bg-teal-700';

  const trackAccent =
    mode === 'quiz'
      ? 'accent-amber-500'
      : mode === 'exam'
      ? 'accent-slate-900'
      : 'accent-teal-600';

  const containerStyle =
    mode === 'quiz'
      ? 'rounded-2xl border-2 border-amber-200 bg-amber-50/50'
      : mode === 'exam'
      ? 'rounded-lg border border-slate-300 bg-slate-50'
      : 'rounded-xl border border-teal-200/80 bg-teal-50/40';

  return (
    <div className={`${containerStyle} ${compact ? 'p-3' : 'p-4'} space-y-2.5`}>
      <audio ref={audioRef} src={src} preload="metadata" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          lang={isMyUI ? 'my' : 'en'}
          className={`flex items-center gap-1.5 text-xs font-bold text-slate-700 ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          <span>{label || pickText(PORTAL_STRINGS.room.listenPrompt, locale)}</span>
        </div>

        <div className="flex items-center gap-2">
          {remaining !== null && maxPlays !== undefined && (
            <span
              lang={isMyUI ? 'my' : 'en'}
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                isMyUI ? 'font-my' : ''
              } ${
                remaining === 0
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {remaining === 0
                ? pickText(PORTAL_STRINGS.room.playsExhausted, locale)
                : pickText(PORTAL_STRINGS.room.playsRemaining(remaining, maxPlays), locale)}
            </span>
          )}

          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            title={pickText(PORTAL_STRINGS.room.speedLabel, locale)}
          >
            {speed}x
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={limitReached}
          aria-label={
            playing
              ? pickText(PORTAL_STRINGS.room.pause, locale)
              : pickText(PORTAL_STRINGS.room.play, locale)
          }
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${btnBg}`}
        >
          {playing ? (
            <Pause className="h-4 w-4" fill="currentColor" />
          ) : (
            <Play className="h-4 w-4 ml-0.5" fill="currentColor" />
          )}
        </button>

        <div className="flex-1 flex items-center gap-2.5 min-w-0">
          <span className="font-mono text-[11px] font-semibold text-slate-600 w-10 text-right shrink-0">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            disabled={limitReached || !duration}
            onChange={(e) => handleScrub(Number(e.target.value))}
            className={`w-full h-1.5 rounded-lg bg-slate-200 cursor-pointer disabled:opacity-50 ${trackAccent}`}
            aria-label="Audio progress"
          />
          <span className="font-mono text-[11px] text-slate-500 w-10 shrink-0">
            {formatDuration(duration)}
          </span>
        </div>

        {!limitReached && currentTime > 0 && (
          <button
            type="button"
            onClick={() => void handleRestart()}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800 cursor-pointer"
            title="Restart"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
