import { Music2, Volume2, VolumeX, Music } from 'lucide-react';
import { useSoundPreferences } from '../hooks/useSoundPreferences';

interface SoundTogglePillsProps {
  mode: string | null | undefined;
  compact?: boolean;
  className?: string;
}

/**
 * Clean SFX / Music pill toggles for Practice, Quiz and Group Play.
 * Strictly hidden in Exam Mode.
 */
export function SoundTogglePills({
  mode,
  compact = false,
  className = '',
}: SoundTogglePillsProps) {
  const { allowed, sfxEnabled, musicEnabled, toggleSfx, toggleMusic } =
    useSoundPreferences(mode);

  if (!allowed) return null;

  const base =
    'press-bounce inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors';
  const active =
    'bg-[var(--sc-surface-strong)] text-[var(--sc-primary)] shadow-xs border border-[var(--sc-border-strong)]';
  const idle =
    'text-[var(--sc-muted)] hover:text-[var(--sc-ink)] hover:bg-[var(--sc-surface-tint)] border border-transparent';

  return (
    <div
      className={`glass-pill inline-flex items-center gap-0.5 rounded-full p-1 ${className}`}
      role="group"
      aria-label="Sound settings"
    >
      <button
        type="button"
        onClick={toggleSfx}
        aria-pressed={sfxEnabled}
        title={sfxEnabled ? 'Sound effects on' : 'Sound effects off'}
        className={`${base} ${sfxEnabled ? active : idle}`}
      >
        {sfxEnabled ? (
          <Volume2 className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 shrink-0" />
        )}
        {!compact && <span>SFX {sfxEnabled ? 'On' : 'Off'}</span>}
      </button>
      <button
        type="button"
        onClick={toggleMusic}
        aria-pressed={musicEnabled}
        title={musicEnabled ? 'Background music on' : 'Background music off'}
        className={`${base} ${musicEnabled ? active : idle}`}
      >
        {musicEnabled ? (
          <Music2 className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Music className="h-3.5 w-3.5 shrink-0" />
        )}
        {!compact && <span>Music {musicEnabled ? 'On' : 'Off'}</span>}
      </button>
    </div>
  );
}
