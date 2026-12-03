// Security self-check: tries the usual attacks against a LOCAL Anees server and fails if any defence stops working.
// Run with the dev servers up:  npm run security:check --prefix backend   (BASE defaults to the Vite dev address, which proxies /api).
// Uses the local dev accounts from src/db/seed.ts. It refuses to run against anything but localhost: never point it at the live site.
import fs from 'node:fs';
import path from 'node:path';

const BASE = (process.env.BASE ?? 'http://localhost:5190').replace(/\/+$/, '');
if (!/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(BASE)) throw new Error(`BASE must be a local address, not ${BASE}`);
const API = `${BASE}/api`;
const CSRF = { 'X-Requested-With': 'anees' };
const JSON_CSRF = { ...CSRF, 'Content-Type': 'application/json' };

let failed = 0;
const check = (name: string, ok: boolean, got: unknown) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (got ${JSON.stringify(got)})`}`);
};
const post = (p: string, body: unknown, headers: Record<string, string> = JSON_CSRF, cookie = '') =>
  fetch(API + p, { method: 'POST', headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const get = (p: string, cookie = '') => fetch(API + p, { headers: cookie ? { Cookie: cookie } : {} });
async function login(username: string, password: string): Promise<string> {
  const r = await post('/auth/login', { username, password });
  const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
  if (r.status !== 200 || !cookie) throw new Error(`could not sign in as ${username} (${r.status}); are the dev servers running?`);
  return cookie;
}
const probeName = () => `zz_probe_${Math.random().toString(36).slice(2, 10)}`;

// --- authentication
check('wrong password is refused (401)', (await post('/auth/login', { username: probeName(), password: 'Wrong-pass1!' })).status === 401, 'status');
const sqli = await post('/auth/login', { username: "' OR 1=1 --", password: "' OR '1'='1" });
check('SQL injection in the login is refused', sqli.status === 400 || sqli.status === 401, sqli.status);
const student = await login('dev_student', 'devpass123');
const adminPw = await post('/auth/login', { username: 'dev_admin', password: 'adminpass123' });
check('an admin password alone does not sign in (an emailed code is asked)', !adminPw.headers.get('set-cookie') && [200, 429].includes(adminPw.status), adminPw.status);
const fakeCode = await post('/auth/login/code', { ticket: 'x'.repeat(43), code: '123456' });
check('a made-up admin code ticket is refused (400)', fakeCode.status === 400, fakeCode.status);

// --- CSRF
const noCsrf = await post('/auth/dismiss-warning', {}, { 'Content-Type': 'application/json' }, student);
check('a change without the CSRF header is refused (403)', noCsrf.status === 403, noCsrf.status);

// --- authorization
const admin = await get('/admin/users', student);
check('a student cannot open admin routes (403)', admin.status === 403, admin.status);
const other = await post('/worksheets/999999999/submit', { answers: [] }, JSON_CSRF, student);
check("a student cannot submit someone else's or a missing worksheet (404)", other.status === 404, other.status);
const anon = await get('/auth/me');
check('signed-out requests are refused (401)', anon.status === 401, anon.status);

// --- input
const traversal = await get('/worksheets/image/..%2F..%2Fpackage.json', student);
check('path traversal through the image route is refused (404)', traversal.status === 404, traversal.status);
const big = await post('/auth/dismiss-warning', JSON.stringify({ x: 'a'.repeat(200_000) }), JSON_CSRF, student);
check('a 200 KB JSON body is refused (413)', big.status === 413, big.status);

// --- uploads: text pretending to be a PNG
const form = new FormData();
form.append('photo', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
const upload = await fetch(`${API}/users/me/avatar`, { method: 'POST', headers: { ...CSRF, Cookie: student }, body: form });
check('a fake image upload is refused (400)', upload.status === 400, upload.status);

// --- XSS: React escapes everything; nothing may render raw HTML
const offenders: string[] = [];
const walk = (dir: string) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx?|jsx?)$/.test(e.name) && /dangerouslySetInnerHTML/.test(fs.readFileSync(p, 'utf8'))) offenders.push(p);
  }
};
walk(path.resolve(import.meta.dirname, '../../frontend/src'));
check('no dangerouslySetInnerHTML in the frontend', offenders.length === 0, offenders);

// --- headers
const health = await get('/health');
check('nosniff and frame-blocking headers are sent', health.headers.get('x-content-type-options') === 'nosniff' && health.headers.get('x-frame-options') === 'DENY', Object.fromEntries(health.headers));
check('X-Powered-By is not sent', !health.headers.has('x-powered-by'), health.headers.get('x-powered-by'));
const cspReport = await post('/csp-report', { 'csp-report': { 'violated-directive': 'script-src-elem', 'blocked-uri': 'inline', 'document-uri': `${BASE}/security-check` } }, { 'Content-Type': 'application/csp-report' });
check('the CSP report endpoint accepts reports (204)', cspReport.status === 204, cspReport.status);

// --- sessions
const temp = await login('dev_student', 'devpass123');
await post('/auth/logout', {}, JSON_CSRF, temp);
const afterLogout = await get('/auth/me', temp);
check('a session is dead after logout (401)', afterLogout.status === 401, afterLogout.status);

// --- rate limits (off when DISABLE_RATE_LIMITS=1 in dev)
const remaining = async () => Number((await fetch(`${API}/features`, { headers: { Cookie: `anees_session=${probeName()}` } })).headers.get('ratelimit-remaining'));
const [r1, r2] = [await remaining(), await remaining()];
if (Number.isNaN(r1)) console.log('SKIP  rate limits are switched off here (DISABLE_RATE_LIMITS=1)');
else {
  check('made-up session cookies share one allowance', r2 < r1, [r1, r2]);
  const name = probeName();
  let last = 0;
  for (let i = 0; i < 6; i++) last = (await post('/auth/login', { username: name, password: 'Wrong-pass1!' })).status;
  check('the 6th wrong login for one username is rate-limited (429)', last === 429, last);
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll security checks passed.');
process.exit(failed ? 1 : 0);
