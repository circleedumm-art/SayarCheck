import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { useTheme } from '../context/ThemeContext';

const COLORS = ['#f59e0b', '#fb7185', '#10b981', '#6366f1', '#38bdf8', '#facc15'];

/**
 * Subtle celebratory confetti for Practice / Quiz completion and live podium.
 * Automatically disabled when reduced motion is preferred or motion is off.
 */
export function ConfettiBurst({ active }: { active: boolean }) {
  const { shouldAnimate } = useTheme();

  useEffect(() => {
    if (!active || !shouldAnimate || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const burst = (x: number, angle: number) => {
      confetti({
        particleCount: 34,
        spread: 56,
        startVelocity: 26,
        ticks: 160,
        scalar: 0.78,
        origin: { x, y: 0.68 },
        angle,
        colors: COLORS,
        disableForReducedMotion: true,
      });
    };

    burst(0.12, 60);
    burst(0.88, 120);
    const timer = window.setTimeout(() => {
      confetti({
        particleCount: 26,
        spread: 80,
        startVelocity: 22,
        ticks: 150,
        scalar: 0.72,
        origin: { x: 0.5, y: 0.62 },
        colors: COLORS,
        disableForReducedMotion: true,
      });
    }, 280);

    return () => window.clearTimeout(timer);
  }, [active, shouldAnimate]);

  return null;
}
