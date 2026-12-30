import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square, RotateCcw, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { formatDuration } from '../utils/grading';
import {
  PORTAL_STRINGS,
  pickText,
  type PortalLocale,
} from '../i18n/portalStrings';
import type { AudioAnswer, TestMode } from '../types/sayarcheck';

interface SpeakingRecorderProps {
  value: AudioAnswer | undefined;
  onChange: (value: AudioAnswer | undefined) => void;
  prepSeconds?: number;
  maxRecordSeconds?: number;
  allowReRecord?: boolean;
  locale?: PortalLocale;
  mode?: TestMode;
}

type RecState = 'idle' | 'prep' | 'recording' | 'recorded';

export function SpeakingRecorder({
  value,
  onChange,
  prepSeconds = 0,
  maxRecordSeconds = 60,
  allowReRecord = true,
  locale = 'en',
  mode = 'assessment',
}: SpeakingRecorderProps) {
  const [recState, setRecState] = useState<RecState>(
    value?.audioDataUrl ? 'recorded' : 'idle'
  );
  const [prepLeft, setPrepLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const prepRef = useRef<number | null>(null);
  const startedMsRef = useRef<number>(0);

  const isMyUI = locale === 'my';

  useEffect(() => {
    if (value?.audioDataUrl && recState === 'idle') {
      setRecState('recorded');
    }
  }, [value?.audioDataUrl]);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const clearTimers = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (prepRef.current) {
      window.clearInterval(prepRef.current);
      prepRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      stopStream();
    };
  }, []);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === 'recording'
    ) {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const beginRecording = useCallback(async () => {
    clearTimers();
    setError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError(pickText(PORTAL_STRINGS.room.micUnsupported, locale));
      setRecState('idle');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const mimeType = preferredTypes.find((t) =>
        MediaRecorder.isTypeSupported?.(t)
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        const dur = Math.max(
          1,
          Math.round((Date.now() - startedMsRef.current) / 1000)
        );
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl) {
            onChange({
              audioDataUrl: dataUrl,
              durationSeconds: Math.min(maxRecordSeconds, dur),
              mimeType: finalType,
            });
            setRecState('recorded');
          }
        };
        reader.readAsDataURL(blob);
        stopStream();
      };

      startedMsRef.current = Date.now();
      setElapsed(0);
      setRecState('recording');
      recorder.start();

      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startedMsRef.current) / 1000);
        setElapsed(sec);
        if (sec >= maxRecordSeconds) {
          stopRecording();
        }
      }, 250);
    } catch {
      setError(pickText(PORTAL_STRINGS.room.micDenied, locale));
      setRecState('idle');
    }
  }, [locale, maxRecordSeconds, onChange, stopRecording]);

  const handleStartClick = () => {
    setError(null);
    if (prepSeconds && prepSeconds > 0) {
      setPrepLeft(prepSeconds);
      setRecState('prep');
      prepRef.current = window.setInterval(() => {
        setPrepLeft((prev) => {
          if (prev <= 1) {
            clearTimers();
            void beginRecording();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      void beginRecording();
    }
  };

  const handleReRecord = () => {
    if (!allowReRecord) return;
    onChange(undefined);
    setElapsed(0);
    setError(null);
    setRecState('idle');
  };

  const accentBtn =
    mode === 'quiz'
      ? 'bg-amber-500 hover:bg-amber-600'
      : mode === 'exam'
      ? 'bg-slate-900 hover:bg-slate-800'
      : 'bg-teal-600 hover:bg-teal-700';

  const cardBg =
    mode === 'quiz'
      ? 'rounded-2xl border-2 border-amber-200 bg-amber-50/40'
      : mode === 'exam'
      ? 'rounded-lg border border-slate-300 bg-slate-50'
      : 'rounded-xl border border-slate-200 bg-slate-50/70';

  return (
    <div className={`${cardBg} p-4 sm:p-5 space-y-3.5`}>
      {/* Header meta */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          lang={isMyUI ? 'my' : 'en'}
          className={`inline-flex items-center gap-1.5 font-semibold text-slate-600 ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          {pickText(PORTAL_STRINGS.room.maxTimeLabel(maxRecordSeconds), locale)}
        </span>
        {!allowReRecord && (
          <span
            lang={isMyUI ? 'my' : 'en'}
            className={`text-[11px] font-medium text-amber-700 ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.room.reRecordDisabled, locale)}
          </span>
        )}
      </div>

      {error && (
        <div
          lang={isMyUI ? 'my' : 'en'}
          className={`flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* IDLE */}
      {recState === 'idle' && (
        <button
          type="button"
          onClick={handleStartClick}
          lang={isMyUI ? 'my' : 'en'}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-xs cursor-pointer ${
            isMyUI ? 'font-my' : ''
          } ${accentBtn}`}
        >
          <Mic className="h-4 w-4" />
          {prepSeconds > 0
            ? pickText(PORTAL_STRINGS.room.startPrep, locale)
            : pickText(PORTAL_STRINGS.room.startRecording, locale)}
        </button>
      )}

      {/* PREP COUNTDOWN */}
      {recState === 'prep' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 font-mono text-lg font-extrabold text-white">
              {prepLeft}
            </span>
            <p
              lang={isMyUI ? 'my' : 'en'}
              className={`text-sm font-semibold text-indigo-900 ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              {pickText(PORTAL_STRINGS.room.prepCountdown(prepLeft), locale)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void beginRecording()}
            lang={isMyUI ? 'my' : 'en'}
            className={`rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            {pickText(PORTAL_STRINGS.room.skipPrep, locale)}
          </button>
        </div>
      )}

      {/* RECORDING */}
      {recState === 'recording' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3.5 w-3.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-rose-600" />
            </span>
            <div>
              <p
                lang={isMyUI ? 'my' : 'en'}
                className={`text-xs font-bold text-rose-800 ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(PORTAL_STRINGS.room.recordingLive, locale)}
              </p>
              <p className="font-mono text-sm font-extrabold text-rose-900">
                {formatDuration(elapsed)}{' '}
                <span className="font-medium text-rose-500">
                  / {formatDuration(maxRecordSeconds)}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={stopRecording}
            lang={isMyUI ? 'my' : 'en'}
            className={`inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            <Square className="h-3.5 w-3.5" fill="currentColor" />
            {pickText(PORTAL_STRINGS.room.stopRecording, locale)}
          </button>
        </div>
      )}

      {/* RECORDED PREVIEW */}
      {recState === 'recorded' && value?.audioDataUrl && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {pickText(PORTAL_STRINGS.room.recordingSaved, locale)} (
              {formatDuration(value.durationSeconds)})
            </span>

            {allowReRecord && (
              <button
                type="button"
                onClick={handleReRecord}
                lang={isMyUI ? 'my' : 'en'}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer ${
                  isMyUI ? 'font-my' : ''
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {pickText(PORTAL_STRINGS.room.reRecord, locale)}
              </button>
            )}
          </div>

          <audio
            controls
            src={value.audioDataUrl}
            className="w-full h-10 rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
