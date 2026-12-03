// What a new password must be. The backend (backend/src/lib/password.ts) is the one that enforces it; keep the two in
// step. This copy shows the rules while the user types, so they are never surprised by the server's answer.
const PASSWORD_MIN = 8; // students; teachers and admins need 12 (passwordMin)
const COMMON_WORDS = /password|passw0rd|qwerty|asdfgh|12345|letmein|welcome|iloveyou|admin|anees/i;

export const passwordMin = (role?: string) => (role === 'teacher' || role === 'admin' ? 12 : PASSWORD_MIN);

// `key` is the i18n entry (auth.<key>) that says it; the length rule reads pwRuleLength12 when `min` is 12.
export const passwordRules = [
  { key: 'pwRuleLength', ok: (p: string, min = PASSWORD_MIN) => p.length >= min },
  { key: 'pwRuleUpper', ok: (p: string) => /\p{Lu}/u.test(p) },
  { key: 'pwRuleLower', ok: (p: string) => /\p{Ll}/u.test(p) },
  { key: 'pwRuleNumber', ok: (p: string) => /\p{Nd}/u.test(p) },
  { key: 'pwRuleSymbol', ok: (p: string) => /[^\p{L}\p{N}\s]/u.test(p) },
] as const;

/** What is wrong beyond the five rules, as an i18n key: a common word, or longer than bcrypt reads (72 bytes). */
export function passwordFlaw(p: string): 'pwCommon' | 'pwTooLong' | null {
  if (COMMON_WORDS.test(p)) return 'pwCommon';
  return new TextEncoder().encode(p).length > 72 ? 'pwTooLong' : null;
}

export const isStrongPassword = (p: string, min = PASSWORD_MIN) => passwordRules.every((r) => r.ok(p, min)) && !passwordFlaw(p);
