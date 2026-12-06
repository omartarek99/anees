import type { Request } from 'express';
import baseRateLimit, { type Options } from 'express-rate-limit';
import { securityEvent } from '../lib/securityLog.js';

// Every limiter below records each refused request in the security log (lib/securityLog.ts), then answers as express-rate-limit would.
const rateLimit = (options: Partial<Options>) =>
  baseRateLimit({
    handler: (req, res, _next, o) => {
      securityEvent('rate-limited', req.ip, `${req.method} ${req.originalUrl.split('?')[0]}`);
      res.status(o.statusCode).send(o.message);
    },
    ...options,
  });
import { SESSION_COOKIE, getUserIdForToken } from '../lib/session.js';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60, // per address; a class signing up or confirming codes together shares one school address
  standardHeaders: true,
  legacyHeaders: false,
  // load tests only (same switch as apiLimiter below; never honoured in production): 250 test accounts logging in from one machine
  skip: () => process.env.NODE_ENV !== 'production' && process.env.DISABLE_RATE_LIMITS === '1',
  message: { error: 'Too many attempts. Wait a few minutes, then try again.' },
});

// Login has two limits instead of one: per ACCOUNT to stop someone guessing a password, and a roomy one per address so a class logging in
// together from the school network is not locked out (it used to be 20 logins per 15 minutes for the whole address).
const loginLoadTestSkip = () => process.env.NODE_ENV !== 'production' && process.env.DISABLE_RATE_LIMITS === '1';
export const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5, // wrong tries per account name per 15 minutes
  skipSuccessfulRequests: true, // a right password is not a guess: signing in on several devices never locks anyone out
  standardHeaders: true,
  legacyHeaders: false,
  skip: loginLoadTestSkip,
  // by account name only: behind Vercel and Render the visitor's address is not reliable (the live site counts it differently on every call)
  keyGenerator: (req) => `login|${String((req.body as { username?: unknown } | undefined)?.username ?? '').toLowerCase().slice(0, 60)}`,
  message: { error: 'Too many attempts. Wait a few minutes, then try again.' },
});
export const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: true,
  legacyHeaders: false,
  skip: loginLoadTestSkip,
  message: { error: 'Too many attempts. Wait a few minutes, then try again.' },
});

// Signed-in people are counted one by one (by their account), everyone else by address: a whole school sharing one address no longer shares one allowance.
// Only a cookie that belongs to a real session counts as signed in -- otherwise a script could send a new made-up cookie with every request and get a
// fresh allowance each time.
function apiKey(req: Request): string {
  const userId = getUserIdForToken(req.cookies?.[SESSION_COOKIE] as string | undefined);
  return userId ? `u:${userId}` : `ip:${req.ip}`;
}

// For load tests only (loadtest/README.md): one machine firing hundreds of requests a minute would just
// hit this limit and measure the limiter instead of the app. Never honoured in production.
const skipForLoadTest = () => process.env.NODE_ENV !== 'production' && process.env.DISABLE_RATE_LIMITS === '1';

// Requests per minute per IP. Defaults to 200; API_RATE_LIMIT_PER_MIN overrides it (e.g. raised for a short
// load test of the live site, then removed again). Anything that is not a positive whole number is ignored.
const configuredApiLimit = Number.parseInt(process.env.API_RATE_LIMIT_PER_MIN ?? '', 10);
const API_LIMIT_PER_MIN = Number.isInteger(configuredApiLimit) && configuredApiLimit > 0 ? configuredApiLimit : 300;

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: API_LIMIT_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: apiKey,
  // The challenge screen asks "is there a game for me?" every few seconds; that one call has its own per-player limit instead (challengePollLimiter).
  skip: (req) => skipForLoadTest() || (req.method === 'GET' && req.path === '/challenges/current'),
});

// Auto-generating quiz questions calls a paid external API (Gemini) per request -- a
// tighter, dedicated limit keeps that cost bounded regardless of how generous apiLimiter is.
// Per signed-in teacher, not per address: the address can be faked (SECURITY-AUDIT.md M5). Must run after requireAuth.
export const aiGenerationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `user:${(req as any).userId ?? 'anon'}`,
  message: { error: 'Too many attempts. Wait a few minutes, then try again.' },
});

// Everything one person asks the AI for in a day (AI worksheets and teachers' generated questions share it), on top of the
// 15-minute limits: without it one account could keep the AI busy all day. AI_DAILY_PER_USER overrides the 40.
// The whole site also has a daily ceiling on AI calls (lib/spendGuard.ts). Must run after requireAuth.
const configuredAiPerUser = Number.parseInt(process.env.AI_DAILY_PER_USER ?? '', 10);
export const aiDailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: Number.isInteger(configuredAiPerUser) && configuredAiPerUser > 0 ? configuredAiPerUser : 40,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `ai-day:${(req as any).userId ?? 'anon'}`,
  message: { error: "You have used today's AI questions. Try again tomorrow." },
});

// Worksheets built from a video call the AI on EVERY click (a fresh set each time), so this
// is keyed per signed-in user rather than per IP -- a whole class behind one school IP
// shouldn't share a single allowance. Must run after requireAuth.
export const worksheetAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `user:${(req as any).userId ?? 'anon'}`,
  message: { error: 'Too many attempts. Wait a few minutes, then try again.' },
});

// A teacher's video uploads each hold up to 100MB in memory and run a transcode: per signed-in user,
// a handful per quarter hour is plenty for real lesson work. Must run after requireAuth.
export const videoUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `user:${(req as any).userId ?? 'anon'}`,
  message: { error: 'Too many attempts. Wait a few minutes, then try again.' },
});

// One signed-in player may poll for their friend challenge about every second; keyed by user, not IP, so a classroom behind one address is fine.
export const challengePollLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String((req as any).userId ?? "anonymous"),
});
