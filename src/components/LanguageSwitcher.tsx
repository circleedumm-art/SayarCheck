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
  const activeClass =
    tone === 'quiz'
      ? 'bg-[#C86D2D] text-white shadow-xs'
      : tone === 'assessment'
      ? 'bg-[#2D6A6E] text-white shadow-xs'
      : tone === 'exam'
      ? 'bg-[#261C21] text-[#F5F1E8] shadow-xs'
      : 'bg-brand-gradient text-white shadow-xs';

  return (
    <div
      className={`glass-pill inline-flex items-center rounded-full p-0.5 ${
        compact ? 'gap-0.5' : 'gap-0.5'
      }`}
      role="group"
      aria-label="Portal language"
    >
      {!compact && (
        <span className="hidden sm:inline-flex items-center pl-2 pr-1 text-[#575B66]">
          <Globe className="h-3.5 w-3.5" />
        </span>
      )}
      {OPTIONS.map((opt) => {
        const active = locale === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            lang={opt.isMy ? 'my' : 'en'}
            className={`cursor-pointer rounded-full font-semibold whitespace-nowrap ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
            } ${opt.isMy ? 'leading-[1.5]' : ''} ${
              active
                ? activeClass
                : 'text-[#575B66] hover:bg-[#1E2028]/6 hover:text-[#1E2028]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
