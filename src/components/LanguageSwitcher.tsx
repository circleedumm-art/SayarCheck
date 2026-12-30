import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';
import { type PortalLocale } from '../i18n/portalStrings';

interface LanguageSwitcherProps {
  locale: PortalLocale;
  onChange: (next: PortalLocale) => void;
  compact?: boolean;
  tone?: 'default' | 'quiz' | 'assessment' | 'exam';
}

const OPTIONS: { value: PortalLocale; label: string; isMy?: boolean }[] = [
  { value: 'en', label: 'EN' },
  { value: 'my', label: 'မြန်မာ', isMy: true },
  { value: 'both', label: 'Both' },
];

export function LanguageSwitcher({
  locale,
  onChange,
  compact = false,
  tone = 'default',
}: LanguageSwitcherProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  const measure = () => {
    const activeBtn = btnRefs.current[locale];
    const track = trackRef.current;
    if (!activeBtn || !track) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  };

  useLayoutEffect(() => {
    measure();
  }, [locale, compact]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [locale]);

  const indicatorStyle =
    tone === 'quiz'
      ? { backgroundColor: 'var(--sc-quiz)', color: '#FFFFFF' }
      : tone === 'assessment'
      ? { backgroundColor: 'var(--sc-complement)', color: '#FFFFFF' }
      : tone === 'exam'
      ? { backgroundColor: 'var(--sc-exam)', color: 'var(--sc-exam-ink)' }
      : { backgroundImage: 'var(--sc-brand-grad)', color: '#FFFFFF' };

  const activeTextClass =
    tone === 'exam' ? 'text-[var(--sc-exam-ink)]' : 'text-white';

  return (
    <div
      className="glass-pill inline-flex items-center rounded-full p-0.5 gap-0.5"
      role="group"
      aria-label="Portal language"
    >
      {!compact && (
        <span className="hidden sm:inline-flex items-center pl-2 pr-1 sc-muted">
          <Globe className="h-3.5 w-3.5" />
        </span>
      )}
      <div ref={trackRef} className="relative inline-flex items-center gap-0.5">
        {indicator && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 rounded-full shadow-xs"
            style={{
              ...indicatorStyle,
              left: `${indicator.left}px`,
              width: `${indicator.width}px`,
              transition:
                'left 320ms cubic-bezier(0.34, 1.56, 0.64, 1), width 320ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          />
        )}
        {OPTIONS.map((opt) => {
          const active = locale === opt.value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                btnRefs.current[opt.value] = el;
              }}
              type="button"
              onClick={() => onChange(opt.value)}
              lang={opt.isMy ? 'my' : 'en'}
              className={`relative z-10 cursor-pointer rounded-full font-semibold whitespace-nowrap active:scale-[0.95] ${
                compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
              } ${opt.isMy ? 'font-my leading-[1.65]' : 'leading-tight'} ${
                active
                  ? activeTextClass
                  : 'sc-muted hover:text-[var(--sc-ink)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
