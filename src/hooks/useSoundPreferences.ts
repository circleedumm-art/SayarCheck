import { useCallback, useEffect, useState } from 'react';
import {
  effectiveSoundPreferences,
  isSoundAllowedForTestMode,
  loadSoundPreferences,
  soundEngine,
  type SoundPreferences,
} from '../utils/soundEngine';

/**
 * Subscribes a component to the shared sound preferences, binds the active
 * test mode (so Exam Mode silences everything) and unlocks audio on the first
 * user gesture.
 */
export function useSoundPreferences(
  mode: string | null | undefined,
  bindMode = true
) {
  const [prefs, setPrefs] = useState<SoundPreferences>(() => loadSoundPreferences());

  useEffect(() => {
    setPrefs(soundEngine.getPreferences());
    return soundEngine.subscribe((next) => setPrefs(next));
  }, []);

  useEffect(() => {
    if (bindMode) {
      soundEngine.setMode(mode ?? null);
    }
  }, [mode, bindMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  const allowed = isSoundAllowedForTestMode(mode);
  const effective = effectiveSoundPreferences(prefs, mode);

  const toggleSfx = useCallback(() => {
    if (!isSoundAllowedForTestMode(soundEngine.getMode())) return;
    const current = soundEngine.getPreferences();
    soundEngine.updatePreferences({ sfxEnabled: !current.sfxEnabled });
  }, []);

  const toggleMusic = useCallback(() => {
    if (!isSoundAllowedForTestMode(soundEngine.getMode())) return;
    const current = soundEngine.getPreferences();
    soundEngine.unlock();
    soundEngine.updatePreferences({ musicEnabled: !current.musicEnabled });
  }, []);

  const setSfxEnabled = useCallback((enabled: boolean) => {
    if (!isSoundAllowedForTestMode(soundEngine.getMode())) return;
    soundEngine.updatePreferences({ sfxEnabled: enabled });
  }, []);

  const setMusicEnabled = useCallback((enabled: boolean) => {
    if (!isSoundAllowedForTestMode(soundEngine.getMode())) return;
    if (enabled) soundEngine.unlock();
    soundEngine.updatePreferences({ musicEnabled: enabled });
  }, []);

  return {
    prefs,
    allowed,
    sfxEnabled: effective.sfxEnabled,
    musicEnabled: effective.musicEnabled,
    toggleSfx,
    toggleMusic,
    setSfxEnabled,
    setMusicEnabled,
  };
}
