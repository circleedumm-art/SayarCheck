/**
 * Lightweight, low-opacity Myanmar cultural motifs.
 * Motifs are pure inline SVG using currentColor so they adapt to every
 * light/dark theme and never add network requests.
 */

interface MotifProps {
  className?: string;
}

/** Radiating lotus-petal mandala inspired by Myanmar lotus motifs. */
export function LotusMandala({ className = '' }: MotifProps) {
  const outerAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  const innerAngles = [15, 55, 95, 135, 175, 215, 255, 295, 335];
  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        {outerAngles.map((angle) => (
          <path
            key={`outer-${angle}`}
            d="M110 112 C96 86 96 52 110 20 C124 52 124 86 110 112 Z"
            transform={`rotate(${angle} 110 110)`}
          />
        ))}
        {innerAngles.map((angle) => (
          <path
            key={`inner-${angle}`}
            d="M110 110 C101 91 101 72 110 56 C119 72 119 91 110 110 Z"
            transform={`rotate(${angle} 110 110)`}
            opacity="0.72"
          />
        ))}
        <circle cx="110" cy="110" r="13" />
        <circle cx="110" cy="110" r="24" opacity="0.55" />
        {outerAngles.map((angle) => (
          <circle
            key={`dot-${angle}`}
            cx="110"
            cy="34"
            r="2.6"
            fill="currentColor"
            stroke="none"
            transform={`rotate(${angle} 110 110)`}
            opacity="0.7"
          />
        ))}
      </g>
    </svg>
  );
}

/** Traditional kanote-inspired scroll corner. */
export function KanoteCorner({ className = '' }: MotifProps) {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 8 H74 C52 16 36 32 28 54 C22 72 22 88 12 96 C8 84 8 70 8 58 Z" />
        <path d="M8 8 V74 C16 52 32 36 54 28 C72 22 88 22 96 12 C84 8 70 8 58 8 Z" />
        <path d="M28 28 C48 24 64 38 62 54 C60 68 46 72 38 64 C31 57 36 46 46 47" />
        <path d="M28 28 C24 48 38 64 54 62 C68 60 72 46 64 38 C57 31 46 36 47 46" />
        <path d="M8 8 C30 10 44 18 56 32" opacity="0.55" />
        <path d="M8 8 C10 30 18 44 32 56" opacity="0.55" />
        <circle cx="50" cy="50" r="3.2" fill="currentColor" stroke="none" />
        <path d="M70 70 C82 72 92 80 98 92" opacity="0.5" />
        <path d="M70 70 C72 82 80 92 92 98" opacity="0.5" />
        <path d="M98 14 C110 24 118 18 126 22 C134 26 132 36 124 36" opacity="0.65" />
        <path d="M14 98 C24 110 18 118 22 126 C26 134 36 132 36 124" opacity="0.65" />
      </g>
    </svg>
  );
}

/** Woven geometric diamond border, reminiscent of traditional Myanmar textile bands. */
export function WovenBorder({ className = '' }: MotifProps) {
  return (
    <svg
      viewBox="0 0 480 18"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="1.2" opacity="0.7">
        <path d="M0 9 H480" />
        {Array.from({ length: 16 }, (_, i) => {
          const cx = 15 + i * 30;
          return (
            <g key={i}>
              <path d={`M${cx} 2 L${cx + 10} 9 L${cx} 16 L${cx - 10} 9 Z`} />
              <path d={`M${cx} 6 L${cx + 4} 9 L${cx} 12 L${cx - 4} 9 Z`} opacity="0.6" />
              <circle cx={cx - 15} cy="9" r="1.6" fill="currentColor" stroke="none" />
              <circle cx={cx + 15} cy="9" r="1.6" fill="currentColor" stroke="none" />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
