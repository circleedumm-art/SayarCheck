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
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <Volume2 className="h-3.5 w-3.5" />
          {label}
        </span>

        {audioUrl && (
          <button
            type="button"
            onClick={() => onChange({ audioUrl: undefined, maxAudioPlays })}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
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
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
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
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload MP3/WAV
        </button>

        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 shrink-0">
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
            className="w-10 bg-transparent text-center font-semibold text-slate-900 focus:outline-none"
          />
        </label>
      </div>

      <p className="text-[11px] text-slate-400">
        Demo Mode converts uploaded files (under 3 MB) to a local data URL; ready for
        Firebase Storage when connected.
      </p>

      {sizeWarning && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{sizeWarning}</span>
        </div>
      )}

      {audioUrl && <AudioPlayer src={audioUrl} compact label="Preview Audio" />}
    </div>
  );
}
