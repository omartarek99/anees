import crypto from 'node:crypto';
import { decrypt } from './encryption.js';

// The second step of an admin's sign-in: after the right password, a 6-digit code is emailed and the session is only made once it is typed.
// Kept in memory, not in the database (no schema change): a restart only means signing in again. The browser holds a random ticket, not
// the user id, so the code alone is worth nothing. 10 minutes, 5 wrong tries per code, single use, and at most 6 codes per account an hour,
// so even someone who has the password gets about 30 guesses an hour at a million possible codes.
const TTL_MS = 10 * 60 * 1000;
const MAX_TRIES = 5;
const MAX_CODES_PER_HOUR = 6;
const HOUR_MS = 60 * 60 * 1000;

type Ticket = { userId: number; codeHash: string; expires: number; tries: number };
const tickets = new Map<string, Ticket>();
const sentAt = new Map<number, number[]>(); // per account: when its recent codes were made

const hash = (ticket: string, code: string) => crypto.createHmac('sha256', process.env.ENCRYPTION_KEY ?? '').update(`admin:${ticket}:${code}`).digest();

/** A new code for this admin, replacing any earlier one; null when they asked for too many in the last hour. */
export function startAdminCode(userId: number): { ticket: string; code: string } | null {
  const now = Date.now();
  for (const [k, t] of tickets) if (t.expires < now || t.userId === userId) tickets.delete(k);
  const recent = (sentAt.get(userId) ?? []).filter((at) => now - at < HOUR_MS);
  if (recent.length >= MAX_CODES_PER_HOUR) return null;
  sentAt.set(userId, [...recent, now]);
  const ticket = crypto.randomBytes(32).toString('base64url');
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  tickets.set(ticket, { userId, codeHash: hash(ticket, code).toString('hex'), expires: now + TTL_MS, tries: 0 });
  return { ticket, code };
}

/** Checks a typed code. A right one is used up at once. */
export function checkAdminCode(ticket: string, code: string): { ok: true; userId: number } | { ok: false; reason: 'invalid' | 'expired' | 'locked' } {
  const t = tickets.get(ticket);
  if (!t || t.expires < Date.now()) return { ok: false, reason: 'expired' };
  if (t.tries >= MAX_TRIES) return { ok: false, reason: 'locked' };
  if (crypto.timingSafeEqual(hash(ticket, code), Buffer.from(t.codeHash, 'hex'))) {
    tickets.delete(ticket);
    return { ok: true, userId: t.userId };
  }
  t.tries++;
  return { ok: false, reason: t.tries >= MAX_TRIES ? 'locked' : 'invalid' };
}

/** Where an admin's code goes: their own address, or ADMIN_CODE_EMAIL for the local admin accounts, whose address is made up (@anees.local). */
export function adminCodeAddress(encryptedEmail: string | null): string | null {
  const own = encryptedEmail ? decrypt(encryptedEmail) : '';
  if (own && !own.toLowerCase().endsWith('@anees.local')) return own;
  return process.env.ADMIN_CODE_EMAIL?.trim() || null;
}
