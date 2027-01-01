/**
 * Lightweight Web Audio API sound engine for SayarCheck.
 *
 * - Zero external audio files: all SFX and the looping ambient BGM are
 *   synthesized on the fly.
 * - Safe in Node (unit tests) and before a user gesture: the AudioContext is
 *   only created lazily in the browser and resumed on the first interaction.
 * - Strict Exam Mode rule: whenever the active test mode is `exam`, both SFX
 *   and BGM are completely blocked (see `isSoundAllowedForTestMode`).
 */

export const SOUND_PREFS_STORAGE_KEY = 'sayarcheck_sound_prefs_v1';

export type SoundPreferences = {
  sfxEnabled: boolean;
  musicEnabled: boolean;
};

export type SoundEffectName =
  | 'select'
  | 'correct'
  | 'wrong'
  | 'tick'
  | 'fanfare'
  | 'join'
  | 'start';

export const DEFAULT_SOUND_PREFERENCES: SoundPreferences = {
  sfxEnabled: true,
  musicEnabled: false,
};

/** Exam Mode is always completely silent. */
export function isSoundAllowedForTestMode(
  mode: string | null | undefined
): boolean {
  return mode !== 'exam';
}

/** Applies the strict Exam Mode rule on top of persisted preferences. */
export function effectiveSoundPreferences(
  prefs: SoundPreferences,
  mode: string | null | undefined
): SoundPreferences {
  if (!isSoundAllowedForTestMode(mode)) {
    return { sfxEnabled: false, musicEnabled: false };
  }
  return { ...prefs };
}

export function loadSoundPreferences(): SoundPreferences {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SOUND_PREFERENCES };
    const raw = localStorage.getItem(SOUND_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOUND_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<SoundPreferences>;
    return {
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean'
          ? parsed.sfxEnabled
          : DEFAULT_SOUND_PREFERENCES.sfxEnabled,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_SOUND_PREFERENCES.musicEnabled,
    };
  } catch {
    return { ...DEFAULT_SOUND_PREFERENCES };
  }
}

export function saveSoundPreferences(prefs: SoundPreferences): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SOUND_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors (private mode, quota, etc.)
  }
}

type Listener = (prefs: SoundPreferences) => void;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

class SoundEngine {
  private prefs: SoundPreferences = loadSoundPreferences();
  private mode: string | null = null;
  private listeners = new Set<Listener>();
  private ctx: AudioContext | null = null;
  private unlocked = false;

  private musicTimer: number | null = null;
  private musicMaster: GainNode | null = null;
  private padNodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  private marimbaStep = 0;

  getPreferences(): SoundPreferences {
    return { ...this.prefs };
  }

  getMode(): string | null {
    return this.mode;
  }

  isAllowed(): boolean {
    return isSoundAllowedForTestMode(this.mode);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = this.getPreferences();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  /** Sets the active test mode; exam mode immediately silences everything. */
  setMode(mode: string | null | undefined): void {
    const next = mode ?? null;
    if (next === this.mode) return;
    this.mode = next;
    if (!this.isAllowed()) {
      this.stopMusic();
      return;
    }
    if (this.prefs.musicEnabled && this.unlocked) {
      this.startMusic();
    }
  }

  updatePreferences(patch: Partial<SoundPreferences>): void {
    const next: SoundPreferences = {
      sfxEnabled:
        typeof patch.sfxEnabled === 'boolean'
          ? patch.sfxEnabled
          : this.prefs.sfxEnabled,
      musicEnabled:
        typeof patch.musicEnabled === 'boolean'
          ? patch.musicEnabled
          : this.prefs.musicEnabled,
    };
    this.prefs = next;
    saveSoundPreferences(next);
    this.emit();

    if (!this.isAllowed()) {
      this.stopMusic();
      return;
    }
    if (next.musicEnabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  /** Call from the first user gesture to satisfy browser autoplay policies. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlocked = true;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    if (this.isAllowed() && this.prefs.musicEnabled) {
      this.startMusic();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    peak = 0.08,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          t0 + duration
        );
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, peak),
        t0 + Math.min(0.018, duration / 3)
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    } catch {
      // ignore audio graph errors
    }
  }

  playSfx(name: SoundEffectName): void {
    if (!this.isAllowed() || !this.prefs.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlocked = true;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    switch (name) {
      case 'select':
        this.tone(620, 0, 0.075, 'sine', 0.06, 480);
        break;
      case 'correct':
        this.tone(659.25, 0, 0.16, 'sine', 0.09);
        this.tone(987.77, 0.09, 0.24, 'triangle', 0.075);
        this.tone(1318.51, 0.18, 0.28, 'sine', 0.045);
        break;
      case 'wrong':
        this.tone(196, 0, 0.2, 'triangle', 0.085, 130);
        this.tone(146.83, 0.06, 0.22, 'sine', 0.05, 98);
        break;
      case 'tick':
        this.tone(880, 0, 0.045, 'square', 0.028, 760);
        break;
      case 'fanfare':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
          this.tone(freq, i * 0.11, 0.22, 'triangle', 0.085);
          this.tone(freq / 2, i * 0.11, 0.24, 'sine', 0.035);
        });
        this.tone(1567.98, 0.56, 0.45, 'sine', 0.06);
        break;
      case 'join':
        this.tone(440, 0, 0.09, 'sine', 0.055, 554.37);
        this.tone(659.25, 0.07, 0.13, 'sine', 0.05);
        break;
      case 'start':
        this.tone(392, 0, 0.13, 'triangle', 0.07);
        this.tone(523.25, 0.1, 0.18, 'triangle', 0.075);
        this.tone(783.99, 0.2, 0.28, 'sine', 0.06);
        break;
      default:
        break;
    }
  }

  private startMusic(): void {
    if (!this.isAllowed() || !this.prefs.musicEnabled) return;
    if (typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.unlocked) return;
    if (this.musicTimer !== null) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 1.2);
      master.connect(ctx.destination);
      this.musicMaster = master;

      // Gentle lo-fi ambient pad chord (C major-ish, very soft)
      const padSpecs: { freq: number; type: OscillatorType; level: number }[] = [
        { freq: 130.81, type: 'sine', level: 0.32 },
        { freq: 196.0, type: 'triangle', level: 0.16 },
        { freq: 329.63, type: 'sine', level: 0.08 },
      ];
      this.padNodes = padSpecs.map((spec) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = spec.type;
        osc.frequency.value = spec.freq;
        osc.detune.value = (Math.random() - 0.5) * 6;
        gain.gain.value = spec.level;
        osc.connect(gain);
        gain.connect(master);
        osc.start();
        return { osc, gain };
      });

      const scale = [
        261.63, 329.63, 392.0, 440.0, 523.25, 587.33, 440.0, 392.0, 329.63,
        293.66, 261.63, 392.0,
      ];
      const playMarimba = () => {
        if (!this.isAllowed() || !this.prefs.musicEnabled || !this.musicMaster) {
          return;
        }
        const activeCtx = this.ensureContext();
        if (!activeCtx || !this.musicMaster) return;
        const t0 = activeCtx.currentTime + 0.02;
        const freq = scale[this.marimbaStep % scale.length];
        this.marimbaStep += 1;
        try {
          const osc = activeCtx.createOscillator();
          const gain = activeCtx.createGain();
          osc.type = this.marimbaStep % 3 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.52);
          osc.connect(gain);
          gain.connect(this.musicMaster);
          osc.start(t0);
          osc.stop(t0 + 0.56);
        } catch {
          // ignore
        }
      };

      playMarimba();
      this.musicTimer = window.setInterval(playMarimba, 620);
    } catch {
      this.stopMusic();
    }
  }

  stopMusic(): void {
    if (typeof window !== 'undefined' && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
    }
    this.musicTimer = null;
    const ctx = this.ctx;
    const master = this.musicMaster;
    const pads = this.padNodes;
    this.musicMaster = null;
    this.padNodes = [];
    if (!ctx || !master) return;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      window.setTimeout(() => {
        pads.forEach(({ osc, gain }) => {
          try {
            osc.stop();
            osc.disconnect();
            gain.disconnect();
          } catch {
            // ignore already stopped nodes
          }
        });
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      }, 320);
    } catch {
      // ignore
    }
  }
}

export const soundEngine = new SoundEngine();
