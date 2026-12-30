import { Sparkles, ClipboardCheck, ShieldCheck, ShieldAlert, AlertTriangle } from 'lucide-react';
import {
  MODE_LABELS,
  SKILL_LABELS,
  type IntegrityLog,
  type SkillTag,
  type SubmissionStatus,
  type TestMode,
  type TestStatus,
} from '../types/sayarcheck';
import { getIntegrityLevel } from '../utils/grading';
import {
  PORTAL_STRINGS,
  pickText,
  type PortalLocale,
} from '../i18n/portalStrings';

export function ModeBadge({
  mode,
  compact = false,
  locale,
}: {
  mode: TestMode;
  compact?: boolean;
  locale?: PortalLocale;
}) {
  const styleMap: Record<TestMode, React.CSSProperties> = {
    quiz: {
      backgroundColor: 'var(--sc-quiz-soft)',
      color: 'var(--sc-quiz-ink)',
      borderColor: 'color-mix(in srgb, var(--sc-quiz) 28%, transparent)',
    },
    assessment: {
      backgroundColor: 'var(--sc-complement-soft)',
      color: 'var(--sc-complement-ink)',
      borderColor: 'color-mix(in srgb, var(--sc-complement) 28%, transparent)',
    },
    exam: {
      backgroundColor: 'var(--sc-exam)',
      color: 'var(--sc-exam-ink)',
      borderColor: 'color-mix(in srgb, var(--sc-primary) 48%, transparent)',
    },
  };

  const Icon =
    mode === 'quiz' ? Sparkles : mode === 'assessment' ? ClipboardCheck : ShieldCheck;

  const label = locale
    ? pickText(PORTAL_STRINGS.modes[mode], locale)
    : MODE_LABELS[mode];

  return (
    <span
      lang={locale === 'my' ? 'my' : 'en'}
      style={styleMap[mode]}
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-0.5 text-xs'
      } ${locale === 'my' || locale === 'both' ? 'font-my leading-[1.72]' : ''}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function TestStatusBadge({ status }: { status: TestStatus }) {
  const styles: Record<TestStatus, string> = {
    draft: 'bg-slate-100 text-slate-600 border-slate-200',
    published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    closed: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const labels: Record<TestStatus, string> = {
    draft: 'Draft',
    published: 'Published',
    closed: 'Closed',
  };
  const dots: Record<TestStatus, string> = {
    draft: 'bg-slate-400',
    published: 'bg-emerald-500',
    closed: 'bg-rose-500',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[status]}`} />
      {labels[status]}
    </span>
  );
}

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const styles: Record<SubmissionStatus, string> = {
    auto_graded: 'bg-sky-50 text-sky-700 border-sky-200',
    pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
    graded: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  const labels: Record<SubmissionStatus, string> = {
    auto_graded: 'Auto-graded',
    pending_review: 'Needs Review',
    graded: 'Graded',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function SkillBadge({
  skill,
  locale,
}: {
  skill: SkillTag;
  locale?: PortalLocale;
}) {
  const styles: Record<SkillTag, string> = {
    reading: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    listening: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    grammar: 'bg-violet-50 text-violet-700 border-violet-200',
    vocabulary: 'bg-amber-50 text-amber-700 border-amber-200',
    speaking: 'bg-pink-50 text-pink-700 border-pink-200',
    writing: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  const label = locale
    ? locale === 'both'
      ? `${SKILL_LABELS[skill]} · ${PORTAL_STRINGS.skills[skill].my}`
      : pickText(PORTAL_STRINGS.skills[skill], locale)
    : SKILL_LABELS[skill];

  return (
    <span
      lang={locale === 'my' ? 'my' : 'en'}
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
        locale === 'my' || locale === 'both'
          ? 'tracking-normal leading-[1.6]'
          : 'uppercase tracking-wide'
      } ${styles[skill]}`}
    >
      {label}
    </span>
  );
}

export function IntegrityBadge({ log }: { log?: IntegrityLog }) {
  const level = getIntegrityLevel(log);
  const switches = log?.tabSwitchCount ?? 0;
  const exits = log?.fullscreenExitCount ?? 0;

  if (level === 'flagged') {
    const detail =
      exits > 0 && switches > 0
        ? `${switches} switches · ${exits} exit${exits > 1 ? 's' : ''}`
        : exits > 0
        ? `${exits} fullscreen exit${exits > 1 ? 's' : ''}`
        : `${switches} tab switches`;
    return (
      <span
        title={detail}
        className="inline-flex items-center gap-1 rounded-full border border-[#A8323E]/35 bg-[#A8323E]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#6E2430] whitespace-nowrap"
      >
        <ShieldAlert className="h-3 w-3 shrink-0" />
        Flagged ({switches + exits})
      </span>
    );
  }

  if (level === 'caution') {
    return (
      <span
        title={`${switches} tab switch${switches > 1 ? 'es' : ''}`}
        style={{
          backgroundColor: 'var(--sc-quiz-soft)',
          color: 'var(--sc-quiz-ink)',
          borderColor: 'color-mix(in srgb, var(--sc-quiz) 35%, transparent)',
        }}
        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        Caution ({switches})
      </span>
    );
  }

  return (
    <span
      style={{
        backgroundColor: 'var(--sc-complement-soft)',
        color: 'var(--sc-complement-ink)',
        borderColor: 'color-mix(in srgb, var(--sc-complement) 28%, transparent)',
      }}
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
    >
      <ShieldCheck className="h-3 w-3 shrink-0" />
      Clean
    </span>
  );
}
