import { recordIssue } from './diagnostics.js';

// Security events: failed logins and password checks, rate-limit hits, refused admin requests and the site's CSP violation reports. Each one is
// printed to the host's log (kept there), and the latest 200 are kept in memory for GET /api/admin/diagnostics. A burst of 50 or more in 10
// minutes (CSP reports not counted) is raised once as a diagnostics issue, so a password-guessing run or someone probing the admin pages is seen.
// Never holds a password, a code or a cookie: only what was attempted (a username, a path) and from which address.
type SecurityEvent = { at: string; kind: string; ip: string | null; detail: string };
const events: SecurityEvent[] = [];
const WINDOW_MS = 10 * 60 * 1000;
const SPIKE = 50;
let flaggedAt = 0;

export function securityEvent(kind: 'login-failed' | 'password-check-failed' | 'rate-limited' | 'admin-refused' | 'csp', ip: string | undefined, detail = ''): void {
  const now = Date.now();
  const event = { at: new Date(now).toISOString(), kind, ip: ip ?? null, detail: detail.replace(/[\r\n]+/g, ' ').slice(0, 200) };
  events.unshift(event);
  events.length = Math.min(events.length, 200);
  console.warn(`[security] ${kind} ip=${event.ip ?? '-'} ${event.detail}`);
  if (kind === 'csp') return;
  const recent = events.filter((e) => e.kind !== 'csp' && now - Date.parse(e.at) < WINDOW_MS).length;
  if (recent >= SPIKE && now - flaggedAt > WINDOW_MS) {
    flaggedAt = now;
    recordIssue('security-spike', `${recent} security events in the last 10 minutes (latest: ${kind} ${event.detail})`);
  }
}

export const recentSecurityEvents = (): readonly SecurityEvent[] => events;
