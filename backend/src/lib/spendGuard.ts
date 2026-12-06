import { recordIssue } from './diagnostics.js';

// Daily ceilings on what is paid per use: Gemini calls and Resend emails. They count every call on this server, whatever account
// or address it came from, so many accounts or a faked IP still cannot run the bill up. Past a ceiling the call is refused until
// midnight UTC and the admin diagnostics page shows it. The per-person limits are in middleware/rateLimit.ts.
// ponytail: counted in memory, so a restart starts the day's count again and two server copies would count separately; move it to a table if we ever run more than one.
const int = (name: string, fallback: number) => {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};
const AI_PER_DAY = int('AI_DAILY_LIMIT', 1000);
const EMAILS_PER_DAY = int('EMAIL_DAILY_LIMIT', 300);
const EMAILS_PER_ADDRESS_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

let day = '';
let aiToday = 0;
let emailsToday = 0;
const reported = new Set<string>();
const sentTo = new Map<string, number[]>(); // address -> when its recent emails went

function newDay() {
  const d = new Date().toISOString().slice(0, 10);
  if (d === day) return;
  day = d;
  aiToday = emailsToday = 0;
  reported.clear();
  sentTo.clear();
}
function full(what: string, limit: number) {
  if (reported.has(what)) return;
  reported.add(what);
  console.error(`[spend] ${what}: the daily limit of ${limit} was reached; more are refused until midnight UTC`);
  recordIssue('spend-limit', `${what}: the daily limit of ${limit} was reached; more are refused until midnight UTC (raise it with ${what === 'AI calls' ? 'AI_DAILY_LIMIT' : 'EMAIL_DAILY_LIMIT'})`);
}

/** Counts one Gemini call; false once the whole site's calls for today are used up. */
export function takeAiCall(): boolean {
  newDay();
  if (aiToday >= AI_PER_DAY) {
    full('AI calls', AI_PER_DAY);
    return false;
  }
  aiToday++;
  return true;
}

/** Counts one email to `to`; false past the site's emails for today or past 5 an hour to the same address.
 * `essential` (an admin's sign-in code) is left out of the site-wide count, so spam cannot lock the admins out; it has its own limit. */
export function takeEmail(to: string, essential = false): boolean {
  newDay();
  const key = to.trim().toLowerCase();
  const now = Date.now();
  const recent = (sentTo.get(key) ?? []).filter((at) => now - at < HOUR_MS);
  if (!essential && recent.length >= EMAILS_PER_ADDRESS_PER_HOUR) return false;
  if (!essential && emailsToday >= EMAILS_PER_DAY) {
    full('emails', EMAILS_PER_DAY);
    return false;
  }
  if (!essential) emailsToday++;
  sentTo.set(key, [...recent, now]);
  return true;
}
