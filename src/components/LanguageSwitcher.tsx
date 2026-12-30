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
      ? 'bg-amber-500 text-white shadow-xs'
      : tone === 'assessment'
      ? 'bg-teal-600 text-white shadow-xs'
      : tone === 'exam'
      ? 'bg-slate-900 text-white shadow-xs'
      : 'bg-[#6E2430] text-white shadow-xs';

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-slate-200 bg-white/95 p-0.5 shadow-2xs ${
        compact ? 'gap-0.5' : 'gap-0.5'
      }`}
      role="group"
      aria-label="Portal language"
    >
      {!compact && (
        <span className="hidden sm:inline-flex items-center pl-2 pr-1 text-slate-400">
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
            className={`cursor-pointer rounded-lg font-semibold whitespace-nowrap ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
            } ${opt.isMy ? 'leading-[1.5]' : ''} ${
              active
                ? activeClass
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
