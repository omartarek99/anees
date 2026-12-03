# Security changes

Follows `SECURITY-AUDIT.md` (2026-12-04). One commit per concern. Everything was checked against the local servers only.

## Changed

| Audit item | Commit | What changed | How it was checked |
|---|---|---|---|
| Dependencies | `0aee630` | `npm audit fix` without major versions: proxy-addr, multer, body-parser, firebase-admin, react-router and their sub-packages. The Gemini key is sent in a header instead of the URL. | Type-checks and the build pass. Login and the main API routes answer. |
| M2 rate-limit key | `b4019ab` | The 300-a-minute API limit counts a cookie only when it belongs to a real session; anything else is counted by address. | Three made-up cookies share one allowance (299, 298, 297 left). |
| L4 certificate files | `afe2148` | A teacher's certificate is sent with `Content-Security-Policy: sandbox`. | A PDF still shows in Chromium with the header. |
| M4 security log | `c90c2ca` | New `lib/securityLog.ts`. Failed logins, wrong current passwords, every rate-limit refusal and non-admins on admin routes go to the host log and to `GET /api/admin/diagnostics` (`securityEvents`, the latest 200). 50 or more in 10 minutes raise a `security-spike` issue. Passwords, codes and cookies are never recorded. | A wrong login, a student on `/api/admin/users` and an 11th wrong login (429) each appear. The 429 answer is unchanged. |
| M1 CSP | `3eacd4a` | `Content-Security-Policy-Report-Only` in `vercel.json`, with violation reports sent to `POST /api/csp-report` and into the security log. The build stops if an inline script in `index.html` changes without its hash being updated in `vercel.json`. | The production build was served locally with the policy **enforced**. The landing page, login, home, reels, worksheets, map, leaderboard, profile, friends and Quarry load with no violation and with their fonts. An injected inline script is blocked and its report reaches the log. |
| L3 idle timeout | `1b5bb4e` | A session ends 7 days after its last use, and at most 30 days after sign-in. Existing sessions follow the rule from their next use. No schema change. | A new session gets 7 days; a far-off end is brought to 7 days on use; day 29 stays capped at day 30; an expired session gets 401 and is deleted. |
| Testing | `9979d81` | `npm run security:check --prefix backend` runs attack checks against localhost only (see the script header): 16 at first, 18 now. | All pass. With the old rate-limit code put back, the made-up-cookie check fails, as it should. |
| L1 passwords | `40d6a3f` | Teachers and admins need 12 characters; students keep 8. Signup, "forgot password" and change password refuse a password found in Have I Been Pwned's leak list. Only the first 5 characters of its SHA-1 hash are sent, and the answer is padded. If the service does not answer within 3 seconds, the check is skipped. The forms show "At least 12 characters" to teachers and admins. | A teacher's or admin's 8-character password is refused; `P@ssw0rd2024!` is refused as leaked; a student's 8-character password passes. The admin's change-password page lists the 12-character rule in Arabic. |
| L2 login tries | `888c5af` | 5 wrong passwords per account name per 15 minutes (was 10). Right passwords no longer count, so signing in on several devices never locks anyone out. | The security check expects the 6th wrong try to get 429, and it does. |
| M3 admin code | `8307537` | After the right password, an admin gets a 6-digit code by email (Arabic and English), and the session is only made at `POST /api/auth/login/code`. The code works once, for 10 minutes, with 5 wrong tries, and at most 6 codes per admin an hour. It is kept in memory (no database change). It goes to the admin's own address, or to `ADMIN_CODE_EMAIL` for the local admin accounts, whose address is made up. In production, if it cannot be sent the sign-in stops (503). Google sign-in, linking an admin account and switching into one are refused for admins. | Signing in as `dev_admin` shows the code screen and sets no cookie. A wrong code is refused in Arabic, the right code opens the admin dashboard, and the same code a second time is refused. A replaced ticket is refused. Linking the admin from a student account is refused (403). Two new checks in the security script. |
| L5 school name | none | No change needed. The audit was wrong here: a student's school is already shown only on their own profile (`ownProfile`) and in admin pages, so it reaches fewer people than the rule you approved (the student, friends, teachers and admins). Showing it to friends and teachers would widen it, so I left it as is. | `GET /api/users/dev_student` from another account answers `schoolName: null`. |

## ZAP baseline scan (localhost only)

ZAP 2.17.1 (core package, with a portable Java 21, both checked against their published SHA-256) ran in silent mode against
`http://localhost:5190`, the local dev server. It crawled the site, then ran a passive scan. The traffic also included the main API
calls, both signed out and signed in as `dev_student`. It reached 49 URLs, all on localhost: nothing was sent anywhere else, and no
active attacks were run. Full report: `docs/zap-baseline-local.html`.

| Risk | Finding | Where | Verdict |
|---|---|---|---|
| High | none | | |
| Medium | Missing anti-clickjacking header | 7 pages | Dev server only. `vercel.json` sends `X-Frame-Options: DENY` on every page in production, and the API sends it too. |
| Medium | CSP header not set | 7 pages | Dev server only. Production sends the CSP as report-only for now. Enforcing it is step 2 of "To do after deploying". |
| Medium | Sub-resource integrity missing | The Google Fonts stylesheet | Accepted. Google serves different CSS to each browser, so an integrity hash cannot work. The CSP already limits styles and fonts to Google's two font hosts. Self-hosting the fonts would remove it, if you want that. |
| Low | `X-Content-Type-Options` missing | Pages, icons and Vite's dev files | Dev server only. `vercel.json` and the API send `nosniff`. |
| Info | "Suspicious comment" | `index.html` | False alarm: a comment containing the word "later". |

No API response (`/api/...`) raised anything.

## To do after deploying

1. **Set `ADMIN_CODE_EMAIL` on Render before this goes live.** It is the inbox for the admin sign-in code, and Resend must be able to
   send to it. Without it, admins cannot sign in in production. If mail ever fails, `ADMIN_LOGIN_CODE=off` lets them in again. Remove it
   once mail works.
2. **Watch the CSP reports** for a few days: `GET /api/admin/diagnostics`, entries with `kind: "csp"`. Google sign-in
   could not be tried locally (there are no Firebase keys here), so this is where a missing address would show. Once only
   expected reports appear, rename the header in `vercel.json` from `Content-Security-Policy-Report-Only` to
   `Content-Security-Policy` to enforce it.
3. **Check `TRUST_PROXY_HOPS=2` on Render** (audit N1).
4. **Confirm a backup restore has been tested** (audit N2).

## Waiting for your decision

| Item | Question |
|---|---|
| M5 | Make the Render server accept only traffic that comes through Vercel (a secret header from a small Vercel middleware)? |

## Not done

- **gitleaks or trufflehog:** not installed. A pattern scan over all 404 commits found no secrets.
- **Remaining advisories:** Firebase and exceljs can only be "fixed" by going back to older majors. zod is a
  memory-use DoS that needs the zod 4 migration.
- **L6** (a map quiz page load writes a started-quiz row): no change needed.
