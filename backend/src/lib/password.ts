import crypto from 'node:crypto';
import { z } from 'zod';

// Everything that decides what a password may be and how a local one is stored. Anyone who signs up has their
// password hashed by Firebase (users.password_hash stays ''); only local accounts (admin, test accounts) keep a
// bcrypt hash of their own, and a database trigger (schema.sql) refuses anything else in that column.

/** bcrypt work factor for every hash we create (OWASP's floor is 10; this is only paid on a local account's login). Kept at 12 on purpose: it takes
 *  about 2.3 s on the free Render plan, so a login rush of local accounts is slow, but a stolen database is harder to crack. 10 would be about
 *  4 times faster (tried and put back). A hash made with a higher cost is re-saved at this one on login (routes/auth.ts). */
export const BCRYPT_COST = 12;

const PASSWORD_MIN = 8; // students; teachers and admins need 12 (minPasswordLength)
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes, so a longer password would be only partly checked
// Beats the composition rule on its own ("Password123!" has every kind of character). Keep in step with
// frontend/src/lib/password.ts, which shows the same rules while the user types.
const COMMON_WORDS = /password|passw0rd|qwerty|asdfgh|12345|letmein|welcome|iloveyou|admin|anees/i;

/** A new password: long enough, with a capital letter, a small letter, a number and a symbol, and no common word. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `The password is too short. Use at least ${PASSWORD_MIN} characters.`)
  .refine((p) => Buffer.byteLength(p) <= PASSWORD_MAX_BYTES, 'The password is too long. Use at most 72 characters (an Arabic letter counts as 2).')
  .refine(
    (p) => /\p{Lu}/u.test(p) && /\p{Ll}/u.test(p) && /\p{Nd}/u.test(p) && /[^\p{L}\p{N}\s]/u.test(p),
    'The password needs a capital letter (like A), a small letter (like a), a number and a symbol (like ! or @).'
  )
  .refine((p) => !COMMON_WORDS.test(p), 'This password is too easy to guess. Choose a different one.');

/** The shortest password each kind of account may have: 8 for students, 12 for teachers and admins (they can change what others see). */
export const minPasswordLength = (role: string) => (role === 'student' ? PASSWORD_MIN : 12);

/**
 * Whether a password is in Have I Been Pwned's list of leaked passwords. Only the first 5 characters of its SHA-1 hash leave the server
 * (k-anonymity: the service never sees the password or its full hash), and the answer is padded so its size says nothing either. When the
 * service does not answer within 3 seconds the check is skipped, so an outage there never stops anyone from choosing a password.
 */
async function isLeakedPassword(password: string): Promise<boolean> {
  const hash = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return false;
    const suffix = hash.slice(5);
    return (await res.text()).split('\n').some((line) => {
      const [rest, count] = line.trim().split(':');
      return rest === suffix && Number(count) > 0; // padding lines have a count of 0
    });
  } catch {
    return false;
  }
}

/** What is wrong with a new password for this kind of account beyond passwordSchema, as the message to send back -- or null when it is fine. */
export async function newPasswordProblem(password: string, role: string): Promise<string | null> {
  if (password.length < minPasswordLength(role)) return 'Teachers and admins need a password of at least 12 characters.';
  if (await isLeakedPassword(password)) return 'This password has appeared in a data leak, so it is easy to guess. Choose a different one.';
  return null;
}
