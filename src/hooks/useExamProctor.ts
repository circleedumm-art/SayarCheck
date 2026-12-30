import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  IntegrityEvent,
  IntegrityEventType,
  IntegrityLog,
  TestSettings,
} from '../types/sayarcheck';

export interface ProctorWarning {
  type: 'tab_switch' | 'fullscreen_exit';
  count: number;
  maxSwitches: number;
  exceeded: boolean;
}

interface UseExamProctorOptions {
  enabled: boolean;
  settings?: TestSettings;
  onCopyBlocked?: () => void;
  onLimitExceeded?: () => void;
}

export interface UseExamProctorResult {
  integrityLog: IntegrityLog;
  getIntegrityLog: () => IntegrityLog;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  warning: ProctorWarning | null;
  dismissWarning: () => void;
  enterFullscreen: () => Promise<boolean>;
  exitFullscreen: () => Promise<void>;
  resetLog: () => void;
}

function emptyLog(): IntegrityLog {
  return {
    tabSwitchCount: 0,
    fullscreenExitCount: 0,
    events: [],
  };
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('input, textarea, [contenteditable="true"]'));
}

export function useExamProctor({
  enabled,
  settings,
  onCopyBlocked,
  onLimitExceeded,
}: UseExamProctorOptions): UseExamProctorResult {
  const [integrityLog, setIntegrityLog] = useState<IntegrityLog>(() => emptyLog());
  const logRef = useRef<IntegrityLog>(emptyLog());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [warning, setWarning] = useState<ProctorWarning | null>(null);

  const lastSwitchTsRef = useRef<number>(0);
  const lastCopyLogTsRef = useRef<number>(0);
  const autoSubmittedRef = useRef<boolean>(false);

  const requireFullscreen = Boolean(settings?.requireFullscreen);
  const detectTabSwitches = Boolean(settings?.detectTabSwitches);
  const blockCopyPaste = Boolean(settings?.blockCopyPaste);
  const maxTabSwitches = Math.max(1, settings?.maxTabSwitches ?? 3);
  const autoSubmitOnLimit = Boolean(settings?.autoSubmitOnLimit);

  const onCopyBlockedRef = useRef(onCopyBlocked);
  onCopyBlockedRef.current = onCopyBlocked;
  const onLimitExceededRef = useRef(onLimitExceeded);
  onLimitExceededRef.current = onLimitExceeded;

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.requestFullscreen === 'function';

  const recordEvent = useCallback((type: IntegrityEventType) => {
    const event: IntegrityEvent = { type, at: new Date().toISOString() };
    const prev = logRef.current;
    const next: IntegrityLog = {
      tabSwitchCount:
        type === 'tab_switch' || type === 'window_blur'
          ? prev.tabSwitchCount + 1
          : prev.tabSwitchCount,
      fullscreenExitCount:
        type === 'fullscreen_exit'
          ? prev.fullscreenExitCount + 1
          : prev.fullscreenExitCount,
      events: [...prev.events.slice(-49), event],
    };
    logRef.current = next;
    setIntegrityLog(next);
    return next;
  }, []);

  const getIntegrityLog = useCallback(() => logRef.current, []);

  const resetLog = useCallback(() => {
    const fresh = emptyLog();
    logRef.current = fresh;
    setIntegrityLog(fresh);
    setWarning(null);
    autoSubmittedRef.current = false;
  }, []);

  const enterFullscreen = useCallback(async () => {
    if (!fullscreenSupported) return false;
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreen(true);
      return true;
    } catch {
      return false;
    }
  }, [fullscreenSupported]);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
    setIsFullscreen(false);
  }, []);

  const dismissWarning = useCallback(() => {
    setWarning(null);
  }, []);

  // Track fullscreen status changes & exits
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (enabled && requireFullscreen && !active) {
        const next = recordEvent('fullscreen_exit');
        setWarning({
          type: 'fullscreen_exit',
          count: next.fullscreenExitCount,
          maxSwitches: maxTabSwitches,
          exceeded: false,
        });
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [enabled, requireFullscreen, maxTabSwitches, recordEvent]);

  // Tab switch & window blur monitoring
  useEffect(() => {
    if (!enabled || !detectTabSwitches) return;

    const handleLeave = (eventType: 'tab_switch' | 'window_blur') => {
      const now = Date.now();
      // Debounce rapid visibilitychange + blur firing together
      if (now - lastSwitchTsRef.current < 800) return;
      lastSwitchTsRef.current = now;

      const next = recordEvent(eventType);
      const exceeded = next.tabSwitchCount >= maxTabSwitches;
      setWarning({
        type: 'tab_switch',
        count: next.tabSwitchCount,
        maxSwitches: maxTabSwitches,
        exceeded: exceeded && autoSubmitOnLimit,
      });

      if (exceeded && autoSubmitOnLimit && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        window.setTimeout(() => {
          onLimitExceededRef.current?.();
        }, 1200);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        handleLeave('tab_switch');
      }
    };

    const onBlur = () => {
      // Ignore blur caused by clicking browser native controls briefly when tab stays visible if hidden handled it
      if (document.hidden) return;
      handleLeave('window_blur');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled, detectTabSwitches, maxTabSwitches, autoSubmitOnLimit, recordEvent]);

  // Block copy / cut / paste / context menu outside editable fields
  useEffect(() => {
    if (!enabled || !blockCopyPaste) return;

    const blockEvent = (e: Event) => {
      // Allow typing & standard editing inside inputs/textareas (e.g. essays/short answers)
      if (isEditableElement(e.target) && e.type !== 'copy') {
        return;
      }
      e.preventDefault();
      const now = Date.now();
      if (now - lastCopyLogTsRef.current > 1500) {
        lastCopyLogTsRef.current = now;
        recordEvent('copy_blocked');
        onCopyBlockedRef.current?.();
      }
    };

    const blockContext = (e: MouseEvent) => {
      if (isEditableElement(e.target)) return;
      e.preventDefault();
      const now = Date.now();
      if (now - lastCopyLogTsRef.current > 1500) {
        lastCopyLogTsRef.current = now;
        recordEvent('copy_blocked');
        onCopyBlockedRef.current?.();
      }
    };

    document.addEventListener('copy', blockEvent);
    document.addEventListener('cut', blockEvent);
    document.addEventListener('paste', blockEvent);
    document.addEventListener('contextmenu', blockContext);
    return () => {
      document.removeEventListener('copy', blockEvent);
      document.removeEventListener('cut', blockEvent);
      document.removeEventListener('paste', blockEvent);
      document.removeEventListener('contextmenu', blockContext);
    };
  }, [enabled, blockCopyPaste, recordEvent]);

  return {
    integrityLog,
    getIntegrityLog,
    isFullscreen,
    fullscreenSupported,
    warning,
    dismissWarning,
    enterFullscreen,
    exitFullscreen,
    resetLog,
  };
}
