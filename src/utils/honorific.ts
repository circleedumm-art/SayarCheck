import type { TeacherGender, TeacherProfile } from '../types/sayarcheck';

export interface TeacherHonorific {
  en: string;
  my: string;
}

export type GreetingLocale = 'en' | 'my';

type GreetingProfile = Partial<
  Pick<TeacherProfile, 'displayName' | 'name' | 'gender'>
>;

/**
 * Returns the English and Burmese teacher title for the given gender.
 * Male (and unset/default) uses Sayar / ဆရာ; female uses Sayarma / ဆရာမ.
 */
export function getTeacherHonorific(gender?: TeacherGender): TeacherHonorific {
  if (gender === 'female') {
    return { en: 'Sayarma', my: 'ဆရာမ' };
  }
  return { en: 'Sayar', my: 'ဆရာ' };
}

function extractFirstName(profile?: GreetingProfile | null): string {
  if (!profile) return '';
  const raw = (profile.displayName ?? profile.name ?? '').trim();
  if (!raw) return '';

  // Avoid duplicating the honorific when a saved name already begins with it
  // (for example the starter demo name "Sayar Demo Teacher").
  const cleaned = raw.replace(
    /^(?:sayar(?:ma)?|ဆရာမ?)[\s,.\-–—]+/i,
    ''
  ).trim();
  if (!cleaned) return '';
  if (/^(?:sayar(?:ma)?|ဆရာမ?)$/i.test(cleaned)) return '';

  return cleaned.split(/\s+/)[0] ?? '';
}

/**
 * Builds a natural Mingalabar greeting for the teacher's profile and locale.
 * Uses the gender-appropriate honorific and includes the first name when set.
 */
export function formatTeacherGreeting(
  profile: GreetingProfile | null | undefined,
  locale: GreetingLocale = 'en'
): string {
  const honorific = getTeacherHonorific(profile?.gender);
  const firstName = extractFirstName(profile);

  if (locale === 'my') {
    return firstName
      ? `မင်္ဂလာပါ ${honorific.my} ${firstName}!`
      : `မင်္ဂလာပါ ${honorific.my}!`;
  }

  return firstName
    ? `Mingalabar, ${honorific.en} ${firstName}!`
    : `Mingalabar, ${honorific.en}!`;
}
