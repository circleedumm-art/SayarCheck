import { useMemo, type CSSProperties } from 'react';
import { useTheme } from '../context/ThemeContext';

type FestivalKind = 'thingyan' | 'thadingyut' | 'sparkles';

interface FestivalDefinition {
  id: string;
  label: string;
  kind: FestivalKind;
  colors: string[];
  glyph: string;
  check: (date: Date) => boolean;
}

const THINGYAN_COLORS = ['#D95D6A', '#E8896B', '#F2B35E', '#C9485B', '#F6D08A'];
const THADINGYUT_COLORS = ['#E8A848', '#F2CB6B', '#DF7A87'];
const SPARKLE_COLORS = ['#E3B04B', '#F2CF73', '#D9A441', '#F7E3A1'];

const FESTIVALS: FestivalDefinition[] = [
  {
    id: 'thingyan',
    label: 'Thingyan Water Festival',
    kind: 'thingyan',
    colors: THINGYAN_COLORS,
    glyph: '❀',
    // Myanmar New Year water festival — mid April
    check: (d) => d.getMonth() === 3 && d.getDate() >= 12 && d.getDate() <= 17,
  },
  {
    id: 'thadingyut',
    label: 'Thadingyut & Tazaungdaing Festival of Lights',
    kind: 'thadingyut',
    colors: THADINGYUT_COLORS,
    glyph: '✧',
    // Thadingyut (Oct) through Tazaungdaing (Nov)
    check: (d) =>
      (d.getMonth() === 9 && d.getDate() >= 5) ||
      (d.getMonth() === 10 && d.getDate() <= 25),
  },
  {
    id: 'new-year',
    label: 'New Year Celebration',
    kind: 'sparkles',
    colors: SPARKLE_COLORS,
    glyph: '✦',
    check: (d) =>
      (d.getMonth() === 11 && d.getDate() >= 28) ||
      (d.getMonth() === 0 && d.getDate() <= 3),
  },
];

const DEFAULT_SPARKLES: FestivalDefinition = {
  id: 'sparkles',
  label: 'Golden Sparkles',
  kind: 'sparkles',
  colors: SPARKLE_COLORS,
  glyph: '✦',
  check: () => true,
};

export function getActiveFestival(date: Date = new Date()): FestivalDefinition {
  return FESTIVALS.find((f) => f.check(date)) ?? DEFAULT_SPARKLES;
}

interface FestivalOverlayProps {
  /** Optional override for previewing a specific seasonal overlay */
  forceKind?: FestivalKind;
}

function PadaukPetal({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 26" className="h-full w-full" aria-hidden="true">
      <path
        d="M12 1.5C7.4 6.2 4.4 10.7 5.4 16.1 6.2 20.5 9.4 23.4 12 25c2.6-1.6 5.8-4.5 6.6-8.9C19.6 10.7 16.6 6.2 12 1.5Z"
        fill={color}
      />
      <path
        d="M12 5.5c-2.2 3-3.4 5.8-2.8 9.1.5 2.7 2 4.6 2.8 5.6"
        fill="none"
        stroke="rgba(255,255,255,0.38)"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PaperLantern({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 80 134" className="h-auto w-full" aria-hidden="true">
      <path d="M40 0 V18" stroke="#C79A52" strokeWidth="1.4" />
      <rect x="27" y="16" width="26" height="6" rx="2.5" fill="#8F5A2A" />
      <path
        d="M14 65 C14 37 26 23 40 23 C54 23 66 37 66 65 C66 93 54 107 40 107 C26 107 14 93 14 65 Z"
        fill={color}
      />
      <path
        d="M22 65 C22 44 30 31 40 31 C50 31 58 44 58 65 C58 86 50 99 40 99 C30 99 22 86 22 65 Z"
        fill="#F8D98C"
        opacity="0.88"
      />
      <g stroke="#97561E" strokeWidth="1.1" fill="none" opacity="0.45">
        <path d="M40 23 V107" />
        <path d="M18 52 C30 57 50 57 62 52" />
        <path d="M15 65 H65" />
        <path d="M18 78 C30 73 50 73 62 78" />
      </g>
      <rect x="29" y="106" width="22" height="5" rx="2" fill="#8F5A2A" />
      <path d="M40 111 V127" stroke="#D9A441" strokeWidth="1.4" />
      <circle cx="40" cy="129" r="2.6" fill="#E8A848" />
    </svg>
  );
}

function ThingyanLayer() {
  const petals = useMemo(
    () =>
      Array.from({ length: 14 }, (_, idx) => ({
        id: idx,
        left: `${4 + ((idx * 7.3) % 92)}%`,
        delay: `${(idx * 1.15).toFixed(2)}s`,
        duration: `${11 + (idx % 5) * 2.3}s`,
        size: 11 + (idx % 4) * 4,
        drift: `${(idx % 2 === 0 ? 1 : -1) * (16 + (idx % 5) * 8)}px`,
        color: THINGYAN_COLORS[idx % THINGYAN_COLORS.length],
      })),
    []
  );
  const shimmers = useMemo(
    () =>
      Array.from({ length: 7 }, (_, idx) => ({
        id: idx,
        left: `${8 + idx * 13.5}%`,
        delay: `${(idx * 0.6).toFixed(2)}s`,
        duration: `${4.2 + (idx % 3) * 1.3}s`,
        color: idx % 2 === 0 ? 'rgba(103,198,190,0.65)' : 'rgba(140,205,225,0.5)',
      })),
    []
  );

  return (
    <>
      {shimmers.map((s) => (
        <span
          key={`shimmer-${s.id}`}
          className="festival-shimmer absolute top-0 h-40 w-[3px] rounded-full"
          style={
            {
              left: s.left,
              background: `linear-gradient(180deg, transparent, ${s.color}, transparent)`,
              '--delay': s.delay,
              '--dur': s.duration,
            } as CSSProperties
          }
        />
      ))}
      {petals.map((p) => (
        <span
          key={p.id}
          className="festival-petal absolute select-none opacity-0"
          style={
            {
              left: p.left,
              top: '-34px',
              width: `${p.size}px`,
              height: `${p.size * 1.12}px`,
              '--delay': p.delay,
              '--dur': p.duration,
              '--drift-x': p.drift,
            } as CSSProperties
          }
        >
          <PadaukPetal color={p.color} />
        </span>
      ))}
    </>
  );
}

function ThadingyutLayer() {
  const lanterns = [
    { left: '5%', size: 38, delay: '0s', dur: '5.6s', color: '#E8A848' },
    { left: '13%', size: 26, delay: '1.4s', dur: '6.8s', color: '#DF7A87' },
    { right: '6%', size: 42, delay: '0.7s', dur: '6.1s', color: '#F2CB6B' },
    { right: '15%', size: 27, delay: '2.1s', dur: '7.2s', color: '#E8A848' },
  ];
  return (
    <>
      {lanterns.map((l, idx) => (
        <div
          key={idx}
          className="festival-lantern absolute top-0"
          style={
            {
              left: l.left,
              right: l.right,
              width: `${l.size}px`,
              transformOrigin: 'top center',
              '--delay': l.delay,
              '--dur': l.dur,
            } as CSSProperties
          }
        >
          <PaperLantern color={l.color} />
        </div>
      ))}
      {Array.from({ length: 8 }, (_, idx) => (
        <span
          key={`glow-${idx}`}
          className="festival-sparkle absolute select-none"
          style={
            {
              left: `${22 + ((idx * 11.3) % 58)}%`,
              top: `${10 + (idx % 4) * 14}%`,
              fontSize: `${8 + (idx % 3) * 3}px`,
              color: '#F2CB6B',
              '--delay': `${idx * 0.9}s`,
              '--dur': `${6 + (idx % 4) * 1.2}s`,
              '--drift-x': `${(idx % 2 === 0 ? 1 : -1) * 12}px`,
            } as CSSProperties
          }
        >
          ✧
        </span>
      ))}
    </>
  );
}

function SparklesLayer() {
  const sparkles = useMemo(
    () =>
      Array.from({ length: 16 }, (_, idx) => ({
        id: idx,
        left: `${5 + ((idx * 13.7) % 90)}%`,
        top: `${6 + ((idx * 17.3) % 78)}%`,
        delay: `${(idx * 0.85).toFixed(2)}s`,
        duration: `${6 + (idx % 5) * 1.4}s`,
        size: 9 + (idx % 4) * 4,
        drift: `${(idx % 2 === 0 ? 1 : -1) * (10 + (idx % 4) * 7)}px`,
        color: SPARKLE_COLORS[idx % SPARKLE_COLORS.length],
        glyph: idx % 3 === 0 ? '✧' : idx % 3 === 1 ? '✦' : '✶',
      })),
    []
  );
  return (
    <>
      {sparkles.map((s) => (
        <span
          key={s.id}
          className="festival-sparkle absolute select-none"
          style={
            {
              left: s.left,
              top: s.top,
              fontSize: `${s.size}px`,
              color: s.color,
              '--delay': s.delay,
              '--dur': s.duration,
              '--drift-x': s.drift,
            } as CSSProperties
          }
        >
          {s.glyph}
        </span>
      ))}
    </>
  );
}

/**
 * Lightweight, non-interactive seasonal accent layer.
 * Automatically respects the OS `prefers-reduced-motion` setting, the
 * teacher's Motion toggle, and the Festival Preview selector in Settings.
 */
export function FestivalOverlay({ forceKind }: FestivalOverlayProps) {
  const { festivalPreview, shouldAnimate } = useTheme();

  const activeKind: FestivalKind | null = useMemo(() => {
    if (festivalPreview === 'off') return null;
    if (forceKind) return forceKind;
    if (festivalPreview === 'thingyan') return 'thingyan';
    if (festivalPreview === 'thadingyut') return 'thadingyut';
    if (festivalPreview === 'sparkles') return 'sparkles';
    return getActiveFestival().kind;
  }, [festivalPreview, forceKind]);

  if (!activeKind || !shouldAnimate) return null;

  return (
    <div
      className="festival-overlay-layer pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
      aria-hidden="true"
    >
      {activeKind === 'thingyan' && <ThingyanLayer />}
      {activeKind === 'thadingyut' && <ThadingyutLayer />}
      {activeKind === 'sparkles' && <SparklesLayer />}
    </div>
  );
}
