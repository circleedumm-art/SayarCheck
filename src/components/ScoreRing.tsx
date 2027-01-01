import { motion, useReducedMotion } from 'motion/react';
import { CountUp } from './CountUp';

interface ScoreRingProps {
  percentage: number;
  passed: boolean;
  size?: number;
  stroke?: number;
  tone?: 'success' | 'neutral' | 'exam';
  ariaLabel?: string;
}

/**
 * Animated circular score gauge that counts up on completion.
 * SVG stroke animation is disabled when reduced motion is preferred.
 */
export function ScoreRing({
  percentage,
  passed,
  size = 172,
  stroke = 12,
  tone = 'neutral',
  ariaLabel,
}: ScoreRingProps) {
  const reduced = useReducedMotion();
  const safePercent = Math.max(0, Math.min(100, Number(percentage) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - safePercent / 100);

  const strokeColor =
    tone === 'exam'
      ? 'var(--sc-primary)'
      : passed
      ? 'var(--sc-complement)'
      : 'var(--sc-primary)';
  const trackColor =
    tone === 'exam'
      ? 'color-mix(in srgb, var(--sc-ink) 12%, transparent)'
      : 'color-mix(in srgb, var(--sc-ink) 9%, transparent)';

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `${Math.round(safePercent)}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 1.15, ease: [0.22, 1, 0.36, 1] }
          }
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="text-4xl font-extrabold tracking-tight"
          style={{
            color:
              tone === 'exam'
                ? 'var(--sc-ink)'
                : passed
                ? 'var(--sc-complement)'
                : 'var(--sc-ink)',
          }}
        >
          <CountUp value={Math.round(safePercent)} suffix="%" duration={1150} />
        </span>
      </div>
    </div>
  );
}
