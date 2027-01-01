import { useId } from 'react';
import { Globe } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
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
  const pillId = useId();
  const reduced = useReducedMotion();

  // Secondary controls stay soft/solid — the accent gradient is reserved for
  // the primary action on each screen.
  const indicatorStyle =
    tone === 'quiz'
      ? { backgroundColor: 'var(--sc-quiz)', color: '#FFFFFF' }
      : tone === 'assessment'
      ? { backgroundColor: 'var(--sc-complement)', color: '#FFFFFF' }
      : tone === 'exam'
      ? { backgroundColor: 'var(--sc-exam)', color: 'var(--sc-exam-ink)' }
      : { backgroundColor: 'var(--sc-primary)', color: '#FFFFFF' };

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
      <div className="relative inline-flex items-center gap-0.5">
        {OPTIONS.map((opt) => {
          const active = locale === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              lang={opt.isMy ? 'my' : 'en'}
              className={`relative cursor-pointer rounded-full font-semibold whitespace-nowrap active:scale-[0.96] ${
                compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
              } ${opt.isMy ? 'font-my leading-[1.65]' : 'leading-tight'} ${
                active
                  ? activeTextClass
                  : 'sc-muted hover:text-[var(--sc-ink)]'
              }`}
            >
              {active && (
                <motion.span
                  aria-hidden="true"
                  layoutId={`lang-pill-${pillId}`}
                  className="pointer-events-none absolute inset-0 rounded-full shadow-xs"
                  style={indicatorStyle}
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 34 }
                  }
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
