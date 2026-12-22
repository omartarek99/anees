import './lib/asyncErrors.js'; // first: before any router is built
import compression from 'compression';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { seed } from './db/seed.js';
import { ensureSubjects } from './lib/ensureSubjects.js';
import { applyMapQuestions, applyLevelPool, removeDefaultVideos } from './lib/mapQuestions.js';
import { backfillAdminPoints, recountTeacherPoints } from './lib/pointsBackfill.js';
import { issuePendingRankCertificates } from './lib/rankCertificates.js';
import { db } from './db/db.js';
import { startDatabaseBackups } from './lib/dbBackup.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { teacherCertRouter, adminCertRouter } from './routes/teacherCertificate.js';
import { requireAuth, requireRole, requireFeature, requireLevel } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { reelsRouter } from './routes/reels.js';
import { mapRouter } from './routes/map.js';
import { worksheetsRouter } from './routes/worksheets.js';
import { leaderboardRouter } from './routes/leaderboard.js';
import { friendsRouter } from './routes/friends.js';
import { craftRouter } from './routes/craft.js';
import { teacherReelsRouter } from './routes/teacherReels.js';
import { adminRouter } from './routes/admin.js';
import { analyticsRouter } from './routes/analytics.js';
import { certificatesRouter } from './routes/certificates.js';
import { guideRouter } from './routes/guide.js';
import { challengesRouter } from './routes/challenges.js';
import { violationsRouter } from './routes/violations.js';
import { featuresRouter } from './routes/features.js';
import { applyChallengePool } from './lib/challengePool.js';
import { FRONTEND_ORIGIN } from './lib/config.js';
import { securityEvent } from './lib/securityLog.js';

seed();
ensureSubjects();
applyMapQuestions();
applyLevelPool();
removeDefaultVideos();
backfillAdminPoints();
recountTeacherPoints();
issuePendingRankCertificates();
applyChallengePool();
startDatabaseBackups(db);

const app = express();
app.disable('x-powered-by');
// Deliberately not `process.env.PORT` — dev tooling that launches the combined
// `npm run dev` script (backend + frontend via concurrently) may inject a generic
// PORT meant for the frontend, which both child processes would otherwise inherit.
const PORT = Number(process.env.BACKEND_PORT ?? 4000);

app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const isProd = process.env.NODE_ENV === 'production';

// Force HTTPS in production only -- a plain-HTTP redirect on localhost dev (no TLS cert
// exists there) would just break `npm run dev` for every contributor. In production this
// assumes a reverse proxy terminates TLS and forwards `X-Forwarded-Proto` (the standard
// setup for e.g. a Node app behind nginx/Render/Fly/Heroku); `req.secure` alone only sees
// the proxy's own local HTTP connection to this process, not what the browser used.
if (isProd) {
  // Number of reverse proxies in front of this process. 1 = just the host's own (Render/
  // Fly/Railway). Behind Vercel rewriting /api to this server it is 2 -- with 1, every
  // visitor would appear to share Vercel's IP and the per-IP rate limiters (login, signup)
  // would lock everyone out together. Set TRUST_PROXY_HOPS=2 in that setup.
  const hops = Number.parseInt(process.env.TRUST_PROXY_HOPS ?? '1', 10);
  if (!Number.isInteger(hops) || hops < 0) {
    // Number('abc') is NaN, which would silently trust no proxy and put every visitor behind one IP.
    console.warn(`[config] TRUST_PROXY_HOPS=${JSON.stringify(process.env.TRUST_PROXY_HOPS)} is not a whole number -- using 1.`);
  }
  app.set('trust proxy', Number.isInteger(hops) && hops >= 0 ? hops : 1);
  app.use((req, res, next) => {
    if (req.secure || req.get('x-forwarded-proto') === 'https') {
      next();
      return;
    }
    res.redirect(308, `https://${req.get('host')}${req.originalUrl}`);
  });
}

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // Tells browsers to only ever talk to this host over HTTPS for the next year, including
  // subdomains -- only meaningful (and only sent) once the site is actually served over
  // HTTPS, so a browser can't be told to upgrade a connection that doesn't exist yet.
  if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// gzip every text response (JSON, HTML): about 70% smaller on the wire. Already-compressed types (images, video, xlsx) are left alone.
app.use(compression());

app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Students play; teachers make the content. The adventure map, the Builder's Quarry (craft) and friend challenges are for students only. A teacher
// posts reel lessons (the composer, `/api/teacher-reels`, gated per-route inside its own router) and sends worksheets to every student
// (routes/worksheets.ts), and climbs their own ladder of teacher points counted from that (lib/xp.ts). They still watch the reels and use the
// leaderboard, friends and worksheets, but never earn student XP (lib/xp.ts awardXp).
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/reels', requireAuth, requireFeature('reels'), reelsRouter);
app.use('/api/map', requireAuth, requireRole('student'), requireFeature('map'), requireLevel('map', { viewOpen: true }), mapRouter);
app.use('/api/worksheets', requireAuth, requireFeature('worksheets'), worksheetsRouter);
app.use('/api/leaderboard', requireAuth, requireFeature('leaderboard'), requireLevel('leaderboard'), leaderboardRouter);
app.use('/api/friends', requireAuth, requireFeature('friends'), friendsRouter);
app.use('/api/craft', requireAuth, requireRole('student'), requireFeature('craft'), requireLevel('quarry', { viewOpen: true }), craftRouter);
app.use('/api/teacher-reels', requireAuth, requireFeature('teacher_upload'), teacherReelsRouter);
app.use('/api/features', featuresRouter);
app.use('/api/teacher-certificate', teacherCertRouter);
app.use('/api/admin/teacher-certificates', adminCertRouter);
app.use('/api/admin', adminRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/certificates', requireAuth, certificatesRouter);
app.use('/api/guide', requireAuth, guideRouter);
app.use('/api/challenges', requireAuth, requireRole('student'), requireFeature('challenges'), challengesRouter);
app.use('/api/violations', violationsRouter);
// The website's Content-Security-Policy (vercel.json) sends what it blocks here. Each kind of violation is recorded once in the security log
// (lib/securityLog.ts), readable at GET /api/admin/diagnostics. Browsers post these without the CSRF header, and nothing here changes data.
const seenCspReports = new Set<string>();
app.post('/api/csp-report', express.json({ type: ['application/csp-report', 'application/reports+json'], limit: '10kb' }), (req, res) => {
  const body = req.body as any;
  const r = body?.['csp-report'] ?? (Array.isArray(body) ? body[0]?.body : null) ?? {};
  const directive = String(r['violated-directive'] ?? r.effectiveDirective ?? '');
  const key = `${directive} ${String(r['blocked-uri'] ?? r.blockedURL ?? '')}`.slice(0, 160);
  if (directive && !seenCspReports.has(key) && seenCspReports.size < 500) {
    seenCspReports.add(key);
    securityEvent('csp', req.ip, `${key} on ${String(r['document-uri'] ?? r.documentURL ?? '').slice(0, 100)}`);
  }
  res.status(204).end();
});

app.use((_req, res) => {
  res.status(404).json({ error: 'We couldn\'t find what you asked for.' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // body-parser / Express attach a 4xx status to client mistakes (malformed JSON, oversized body,
  // bad URL encoding) -- report those as the client error they are, not a 500.
  const status = Number(err?.status ?? err?.statusCode);
  if (status >= 400 && status < 500) {
    res.status(status).json({ error: status === 413 ? 'That request is too large.' : 'Something in the form is not right. Check it and try again.' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again in a moment.' });
});

app.listen(PORT, () => {
  console.log(`Anees backend running on http://localhost:${PORT}`);
});
