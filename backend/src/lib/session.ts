import crypto from 'node:crypto';
import { db } from '../db/db.js';

export const SESSION_COOKIE = 'anees_session';
// A session ends 7 days after it was last used (a computer left signed in at school), and in any case 30 days after it began.
const SESSION_IDLE_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_MAX_MS = 30 * 24 * 60 * 60 * 1000;
const TOUCH_EVERY_MS = 60 * 60 * 1000; // the end date moves at most once an hour, not on every request

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Prepared once: getUserIdForToken runs on every authenticated request.
const insertSession = db.prepare(`INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?,?,?)`);
const findSession = db.prepare(`SELECT user_id, expires_at, created_at FROM sessions WHERE token_hash = ?`);
const touchSession = db.prepare(`UPDATE sessions SET expires_at = ? WHERE token_hash = ?`);
const deleteSession = db.prepare(`DELETE FROM sessions WHERE token_hash = ?`);

export function createSession(userId: number): { token: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_IDLE_MS);
  insertSession.run(userId, hashToken(token), expiresAt.toISOString());
  return { token, expiresAt };
}

export function getUserIdForToken(token: string | undefined): number | null {
  if (!token) return null;
  const hash = hashToken(token);
  const row = findSession.get(hash) as { user_id: number; expires_at: string; created_at: string } | undefined;
  if (!row) return null;
  const now = Date.now();
  const expires = Date.parse(row.expires_at);
  if (expires < now) {
    deleteSession.run(hash);
    return null;
  }
  // used now: it may stay unused for another 7 days, but never past 30 days from the start (created_at is SQLite UTC time without a zone)
  const started = Date.parse(`${row.created_at.replace(' ', 'T')}Z`);
  const end = Math.min(now + SESSION_IDLE_MS, Number.isNaN(started) ? Infinity : started + SESSION_MAX_MS);
  if (expires > end || end - expires > TOUCH_EVERY_MS) touchSession.run(new Date(end).toISOString(), hash);
  return row.user_id;
}

export function destroySession(token: string | undefined) {
  if (!token) return;
  deleteSession.run(hashToken(token));
}
