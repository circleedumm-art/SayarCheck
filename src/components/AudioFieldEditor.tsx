import { useRef, useState } from 'react';
import { Volume2, Upload, X, AlertCircle } from 'lucide-react';
import { AudioPlayer } from './AudioPlayer';

interface AudioFieldEditorProps {
  audioUrl?: string;
  maxAudioPlays?: number;
  onChange: (next: { audioUrl?: string; maxAudioPlays?: number }) => void;
  label?: string;
}

const MAX_LOCAL_BYTES = 3 * 1024 * 1024; // 3 MB friendly Demo Mode cap

export function AudioFieldEditor({
  audioUrl,
  maxAudioPlays,
  onChange,
  label = 'Optional Listening Audio',
}: AudioFieldEditorProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sizeWarning, setSizeWarning] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    setSizeWarning(null);
    if (!file) return;
    if (file.size > MAX_LOCAL_BYTES) {
      setSizeWarning(
        `File is ${(file.size / (1024 * 1024)).toFixed(1)} MB. For localStorage Demo Mode, please use clips under 3 MB (or paste a hosted audio URL).`
      );
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        onChange({ audioUrl: reader.result, maxAudioPlays });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--sc-muted)]">
          <Volume2 className="h-3.5 w-3.5" />
          {label}
        </span>

        {audioUrl && (
          <button
            type="button"
            onClick={() => onChange({ audioUrl: undefined, maxAudioPlays })}
            className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:bg-[var(--sc-surface-tint)] cursor-pointer"
          >
            <X className="h-3 w-3" />
            Remove audio
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={audioUrl?.startsWith('data:') ? 'Uploaded local audio clip' : audioUrl ?? ''}
          readOnly={Boolean(audioUrl?.startsWith('data:'))}
          onChange={(e) =>
            onChange({ audioUrl: e.target.value || undefined, maxAudioPlays })
          }
          placeholder="Paste audio URL (https://... .mp3 / .wav / .m4a)"
          className="field-control min-h-10 flex-1 rounded-xl px-3 py-2 text-xs"
        />

        <input
          ref={inputRef}
          type="file"
          accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/m4a,audio/ogg"
          className="hidden"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="btn-secondary inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload MP3/WAV
        </button>

        <label className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3 py-2 text-[11px] text-[var(--sc-muted)] shrink-0">
          <span>Max plays</span>
          <input
            type="number"
            min={0}
            max={20}
            value={maxAudioPlays ?? ''}
            onChange={(e) =>
              onChange({
                audioUrl,
                maxAudioPlays: e.target.value
                  ? Math.max(1, Number(e.target.value))
                  : undefined,
              })
            }
            placeholder="∞"
            className="w-10 bg-transparent text-center font-semibold text-[var(--sc-ink)] focus:outline-none"
          />
        </label>
      </div>

      <p className="text-[11px] text-[var(--sc-muted)]">
        Demo Mode converts uploaded files (under 3 MB) to a local data URL; ready for
        Firebase Storage when connected.
      </p>

      {sizeWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{sizeWarning}</span>
        </div>
      )}

      {audioUrl && <AudioPlayer src={audioUrl} compact label="Preview Audio" />}
    </div>
  );
}
