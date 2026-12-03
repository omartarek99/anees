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
| Testing | `9979d81` | `npm run security:check --prefix backend` runs 16 attack checks against localhost only (see the script header). | All 16 pass. With the old rate-limit code put back, the made-up-cookie check fails, as it should. |

## To do after deploying

1. **Watch the CSP reports** for a few days: `GET /api/admin/diagnostics`, entries with `kind: "csp"`. Google sign-in
   could not be tried locally (there are no Firebase keys here), so this is where a missing address would show. Once only
   expected reports appear, rename the header in `vercel.json` from `Content-Security-Policy-Report-Only` to
   `Content-Security-Policy` to enforce it.
2. **Check `TRUST_PROXY_HOPS=2` on Render** (audit N1).
3. **Confirm a backup restore has been tested** (audit N2).

## Waiting for your decision

| Item | Question |
|---|---|
| M3 | Ask admins for an emailed 6-digit code after their password? |
| M5 | Make the Render server accept only traffic that comes through Vercel (a secret header from a small Vercel middleware)? |
| L1 | Minimum 12 characters for teachers and admins (8 for students)? Check new passwords against known leaks (an outside call to Have I Been Pwned)? |
| L2 | Lower the login limit from 10 to 5 tries per 15 minutes? |
| L5 | Show a student's school only to the student, their friends, teachers and admins? |

## Not done

- **OWASP ZAP baseline scan:** needs ZAP installed (about 200 MB). Waiting for your OK; it would run against localhost
  only.
- **gitleaks or trufflehog:** not installed. A pattern scan over all 404 commits found no secrets.
- **Remaining advisories:** Firebase and exceljs can only be "fixed" by going back to older majors. zod is a
  memory-use DoS that needs the zod 4 migration.
- **L6** (a map quiz page load writes a started-quiz row): no change needed.
