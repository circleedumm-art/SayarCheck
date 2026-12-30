const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'] as const;

/**
 * Convert ASCII digits (0–9) in a number or string to Myanmar numerals (၀–၉).
 * Non-digit characters (spaces, punctuation, Latin letters) are preserved.
 */
export function toMyanmarDigits(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => MYANMAR_DIGITS[Number(digit)]);
}
