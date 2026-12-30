import { useMemo, type CSSProperties } from 'react';
import { useTheme } from '../context/ThemeContext';

interface FestivalDefinition {
  id: string;
  label: string;
  colors: string[];
  glyph: string;
  check: (date: Date) => boolean;
}

const FESTIVALS: FestivalDefinition[] = [
  {
    id: 'new-year',
    label: 'New Year',
    colors: ['#D9A441', '#C45B6B', '#69B0AC'],
    glyph: '✦',
    check: (d) =>
      (d.getMonth() === 11 && d.getDate() >= 28) ||
      (d.getMonth() === 0 && d.getDate() <= 3),
  },
  {
    id: 'thingyan',
    label: 'Thingyan Water Festival',
    colors: ['#E3A454', '#F0C75E', '#67C6BE'],
    glyph: '❀',
    check: (d) => d.getMonth() === 3 && d.getDate() >= 12 && d.getDate() <= 17,
  },
  {
    id: 'thadingyut',
    label: 'Thadingyut Festival of Lights',
    colors: ['#E8A848', '#F2CB6B', '#DF7A87'],
    glyph: '✧',
    check: (d) => d.getMonth() === 9 && d.getDate() >= 10 && d.getDate() <= 26,
  },
  {
    id: 'winter-holidays',
    label: 'Seasonal Winter',
    colors: ['#B8CED4', '#D9A441', '#E7D8C5'],
    glyph: '❄',
    check: (d) => d.getMonth() === 11 && d.getDate() >= 18 && d.getDate() <= 27,
  },
];

export function getActiveFestival(date: Date = new Date()): FestivalDefinition | null {
  return FESTIVALS.find((f) => f.check(date)) ?? null;
}

interface FestivalOverlayProps {
  /** Optional override for previewing a seasonal overlay */
  forceActive?: boolean;
}

/**
 * Lightweight, non-interactive seasonal accent layer.
 * Automatically respects both the OS `prefers-reduced-motion` setting
 * and the teacher's Motion + Festival toggles in Settings.
 */
export function FestivalOverlay({ forceActive = false }: FestivalOverlayProps) {
  const { festivalEnabled, shouldAnimate } = useTheme();

  const festival = useMemo(() => {
    const active = getActiveFestival();
    if (active) return active;
    if (forceActive) return FESTIVALS[0];
    return null;
  }, [forceActive]);

  const particles = useMemo(
    () =>
      Array.from({ length: 10 }, (_, idx) => ({
        id: idx,
        left: `${6 + ((idx * 9.3) % 88)}%`,
        delay: `${(idx * 1.45).toFixed(2)}s`,
        duration: `${10 + (idx % 5) * 2.1}s`,
        size: 11 + (idx % 3) * 4,
        drift: `${(idx % 2 === 0 ? 1 : -1) * (14 + (idx % 4) * 8)}px`,
        colorIdx: idx,
      })),
    []
  );

  if (!festival || !festivalEnabled || !shouldAnimate) return null;

  return (
    <div
      className="festival-overlay-layer pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
      aria-hidden="true"
    >
      {particles.map((p) => {
        const style: CSSProperties & Record<string, string> = {
          left: p.left,
          top: '-24px',
          fontSize: `${p.size}px`,
          color: festival.colors[p.colorIdx % festival.colors.length],
          '--delay': p.delay,
          '--dur': p.duration,
          '--drift-x': p.drift,
        };
        return (
          <span
            key={p.id}
            style={style}
            className="festival-petal absolute select-none opacity-0"
          >
            {festival.glyph}
          </span>
        );
      })}
    </div>
  );
}
