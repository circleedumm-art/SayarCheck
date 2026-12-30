import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

interface CountUpProps {
  value: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

/**
 * Smooth animated score count-up. Falls back to the final value instantly
 * when the OS reduced-motion preference or the Motion toggle is active.
 */
export function CountUp({
  value,
  duration = 900,
  suffix = '',
  prefix = '',
  className,
}: CountUpProps) {
  const { shouldAnimate } = useTheme();
  const [display, setDisplay] = useState(() => (shouldAnimate ? 0 : value));

  useEffect(() => {
    if (!shouldAnimate || duration <= 0) {
      setDisplay(value);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration, shouldAnimate]);

  return (
    <span className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
