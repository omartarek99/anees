# Security audit: Anees website

Date: 2026-12-04. Scope: `backend/` (Express API), `frontend/` (React app), `vercel.json` hosting config, git history.
Method: code review of every route, middleware and helper that touches auth, the database, files, the shell or outbound
URLs; a secret-pattern scan of all 404 commits; `npm audit`; and a short set of attack requests against the **local**
server only (results at the end). Nothing was run against production.

Status: everything you approved is done (M1-M4, L1-L4). L5 needed no change (see its note). M5 still waits for your decision.
See `SECURITY-CHANGES.md` for each change.

## Summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 0 |
| Medium | 5 |
| Low | 6 |
| Needs your check (production settings I cannot see) | 2 |

The foundations are strong: passwords, sessions, CSRF, access control, SQL, uploads and secrets all pass (see
"Verified as secure"). The findings are hardening layers that are missing, not open doors.

## Findings

### M1. No Content-Security-Policy on the website (Medium)
- **Where:** `vercel.json:7` (the headers block) and `frontend/index.html` (three inline `<script>` blocks, lines 86, 106, 143).
- **Risk:** React already escapes everything, so there is no known XSS today. A CSP is the safety net if one ever slips in
  (a library bug, a future `innerHTML`): it stops injected scripts from running or sending data elsewhere.
- **Fix:** add a CSP header in `vercel.json`: scripts only from the site itself plus hashes of the three inline scripts and
  Google sign-in, connections only to the site, Firebase and the video storage, `frame-ancestors 'none'`,
  `object-src 'none'`, `base-uri 'self'`. Ship it as `Content-Security-Policy-Report-Only` first, so nothing breaks
  for students while we watch for violations, then switch it to enforcing.

### M2. The API rate limit can be dodged with made-up session cookies (Medium)
- **Where:** `backend/src/middleware/rateLimit.ts:39` (`apiKey`).
- **Risk:** the 300-requests-a-minute limit is counted per session cookie, and any cookie value counts, real or not. A
  script that sends a new random cookie with each request gets a fresh allowance every time, so the limit does nothing
  against it.
- **Fix:** count by the cookie only when it belongs to a real session; otherwise count by IP address.

### M3. Admin accounts have no second step at login (Medium)
- **Where:** `backend/src/routes/auth.ts:304` (`/login`).
- **Risk:** an admin can ban, delete and reset any account. A leaked admin password is full control of the site.
- **Fix (needs your decision):** after the admin's password, ask for a 6-digit code emailed to them. This reuses the
  existing code system (`lib/otp.ts`) and mailer. An authenticator-app code (TOTP) is stronger but needs set-up screens.

### M4. Failed logins and refused requests are not recorded, and nothing alerts (Medium)
- **Where:** `backend/src/routes/auth.ts` (login), `backend/src/middleware/auth.ts` (403 responses).
- **Risk:** a password-guessing attack or someone probing admin pages is slowed down by the rate limits, but no one would
  know it happened.
- **Fix:** record failed logins, rate-limit hits and refused admin requests (username, IP, time, never the password) in
  a security log readable by admins (`GET /api/admin/diagnostics`), and raise a spike (50 events in 10 minutes) as a
  diagnostics issue.

### M5. Calls straight to the Render address can fake their IP (Medium)
- **Where:** `backend/src/index.ts:74` (`trust proxy`), together with the public address `anees-gpkt.onrender.com`.
- **Risk:** behind Vercel the server must trust two proxy hops (see N1). With two trusted hops, a request sent directly
  to the Render address (skipping Vercel) can put any IP it likes in `X-Forwarded-For`. That dodges every per-IP limit,
  including the login and signup limits. The per-username login limit (10 tries per 15 minutes) still holds.
- **Fix (needs your decision):** make the Render server accept only traffic that came through Vercel. One way is a secret
  header added by a small Vercel middleware and checked on the server. The other is to move the API onto the same host.

### L1. Passwords: minimum 8 characters, no check against leaked passwords (Low)
- **Where:** `backend/src/lib/password.ts:12`.
- **Context:** the brief asks for 12 and a breached-password check. The current rule already demands a capital, a small
  letter, a number and a symbol, and refuses common words. Most users are children, and 12 characters is a real burden.
  A leaked-password check means calling an outside service (Have I Been Pwned, which only receives the first 5
  characters of a hash), which goes against the site's "no outside calls" goal.
- **Fix (needs your decision):** 12 for teachers and admins only, 8 for students. Leaked-password check: yes or no.

### L2. Login lockout allows 10 tries per account per 15 minutes (Low)
- **Where:** `backend/src/middleware/rateLimit.ts:21`.
- **Fix:** 5, as the brief says. Kept at 10 so far because children mistype. One-line change; your call.

### L3. Sessions last 30 days with no idle timeout (Low)
- **Where:** `backend/src/lib/session.ts:5`.
- **Risk:** a session left signed in on a shared school computer stays valid for 30 days.
- **Fix:** sign a session out after 7 days without use, keep the 30-day maximum.

### L4. Teacher certificate PDFs open inside the site's own address (Low)
- **Where:** `backend/src/routes/teacherCertificate.ts:144-145`.
- **Risk:** a certificate is uploaded by a teacher and opened by an admin. A crafted PDF runs in the browser's PDF viewer
  on the site's own address, while the admin is signed in.
- **Fix:** send it with `Content-Security-Policy: sandbox`, so nothing in the file can act as the site.

### L5. Any signed-in user can see another student's school name (Low, privacy)
- **Correction:** this finding was wrong. `profileSummary` already shows the school only for teachers. A student's school is added
  only on their own profile (`ownProfile`) and in admin pages, which is stricter than the fix below. No change was made.
- **Where:** `backend/src/routes/users.ts:86` (`profileSummary`).
- **Risk:** the users are children. School name plus display name is identifying information that any account can read.
- **Fix (needs your decision):** show the school only to the student themselves, their friends, teachers and admins.

### L6. Opening a map level quiz changes data on a plain page load (Low)
- **Where:** `backend/src/routes/mapQuiz.ts:74` (`GET /quiz/:levelNumber` writes level progress).
- **Risk:** another site could make a signed-in student's browser "start" a quiz. No points move. The only effect is a
  started-quiz row.
- **Fix:** none needed now. Noted so that future GET routes stay read-only.

## Needs your check (production settings)

- **N1. `TRUST_PROXY_HOPS` on Render must be `2`.** Vercel forwards `/api` to Render, so there are two proxies. With the
  default `1`, every visitor appears to come from Vercel's IP, and the per-IP limits (60 signups or codes per 15 minutes)
  would be shared by the whole site. The code comment in `backend/src/index.ts` says the same. I cannot see the Render
  environment.
- **N2. Backups:** `lib/dbBackup.ts` makes database backups. I could not confirm that a restore has ever been tested.

## Verified as secure

- **Password hashing:** website users' passwords are held by Firebase (Google); `users.password_hash` stays empty and a
  database trigger refuses anything but bcrypt. Local accounts use bcrypt cost 12, with the 72-byte bcrypt limit
  enforced. Unknown usernames burn the same bcrypt time (no timing leak). Same error for a wrong username or password.
- **Sessions:** 32 random bytes, only a SHA-256 hash stored, a new token on every login and account switch, deleted on
  logout, and every session deleted on a password change or reset. Each request re-reads the role, active and ban status
  from the database, so a demotion or ban takes effect immediately.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Secure` in production.
- **Reset and verification codes:** 6 digits from `crypto.randomInt`, stored as an HMAC, 10-minute expiry, 5 wrong tries
  per code, 6 codes per hour, single use, compared in constant time. "Forgot password" answers the same whether or not
  the email exists.
- **CSRF:** 79 of 80 state-changing routes require the `X-Requested-With: anees` header. Other sites cannot send it,
  because CORS allows only the site's own address. The one without it, `/analytics/pageview`, is deliberately open (see
  `analytics.ts:26`).
- **Access control:** every router is guarded at mount (`requireAuth`, role, feature, level). Admin routes require the
  admin role (`admin.ts:48`, `teacherCertificate.ts:93`). Every ID-based route sampled checks ownership (worksheets,
  friends, challenges, certificates, notices, teacher reels via `getOwnReel`). The admin password tool only emails a
  reset code; the admin never sees or sets a password.
- **SQL:** every query uses `?` placeholders. All 21 queries that build SQL text insert only fixed column names or
  placeholder lists, never user input.
- **Shell:** ffmpeg is started with an argument array and server-made temp paths, never a shell string.
- **Paths:** the only file-serving route accepts plain names (`^[\w.-]+\.jpg$`); certificate files are reduced to
  `path.basename`.
- **SSRF:** every server-side fetch goes to a URL the server builds itself (Gemini, Resend, R2, Supabase). A video upload
  can only confirm a path made for that lesson (`teacherReels.ts`, regex on the path).
- **Uploads:** size limits on every upload, type allowlists, real byte signatures checked (images, certificate PDFs),
  videos probed with ffmpeg, random server-made names, stored in private storage or outside the web root.
- **XSS:** React escapes all output. No `dangerouslySetInnerHTML`. The one `innerHTML` is a fixed SVG icon.
- **Headers:** `nosniff`, `X-Frame-Options: DENY`, Referrer-Policy and Permissions-Policy (camera, microphone,
  geolocation, payment off) on the site. HSTS and an HTTPS redirect on the API in production. `X-Powered-By` removed.
- **Errors:** generic messages; stack traces go only to the server log.
- **CORS:** a single allowed origin with credentials, never `*`.
- **Limits:** JSON bodies capped at 100 KB, multipart fields capped, separate limits on login, codes, AI generation and
  uploads.
- **Secrets:** `.env*` is git-ignored, and no secret patterns were found in any of the 404 commits (Google keys, private
  keys, AWS and GitHub tokens, JWTs, key assignments). The Gemini key moved from the URL to a header (commit `0aee630`).
  The Firebase web key in the frontend is public by design.
- **Build:** no source maps in production (`frontend/vite.config.ts`).
- **Dependencies:** patched in `0aee630`. What is left is the Firebase and exceljs advisories, whose only "fix" is an
  older major version, and zod (can only exhaust memory; needs the zod 4 migration).
- **Prompt injection:** typed text is fenced and marked as data, a fixed system rule says never to obey it, and the AI
  can only return quiz JSON. The JSON is checked against a schema and the word filter, and reviewed by a teacher before
  any student sees it.

## Local attack checks (localhost only)

| Request | Result |
|---|---|
| Login with `' OR 1=1 --` as the username | 400, refused by validation |
| State change without the CSRF header | 403 |
| Student submitting someone else's worksheet attempt | 404 |
| 200 KB JSON body | 413 |
| Student opening `/api/admin/users` | 403 |
| `../../package.json` through the image route | 404 |
| Response headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` present; no `X-Powered-By` |

## Not run, needs your OK

- **OWASP ZAP baseline scan:** done later, against localhost only. No high findings; the rest come from the dev server or
  are accepted. See `SECURITY-CHANGES.md`.
- **gitleaks or trufflehog:** not installed. I ran an equivalent pattern scan over the full history instead (clean).

## Proposed fix plan (after approval)

One commit per item, each with a check added to a single local security script (`backend/scripts/security-check.ts`,
run with `npx tsx`). The script covers auth failures, IDOR, SQL injection, XSS stored as text, CSRF rejection, upload
rejection and rate limits, and runs against localhost only.

1. M2 rate-limit key: no decision needed.
2. L4 sandbox the certificate file: no decision needed.
3. M1 CSP, report-only first: no decision needed.
4. M4 auth-event logging and the spike flag: no decision needed.
5. L3 7-day idle timeout: no decision needed unless you object.
6. M3, L1, L2: done after your answers. L5: no change needed. M5: waits for your answer.
