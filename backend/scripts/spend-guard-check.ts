// Self-check for lib/spendGuard.ts (the daily ceilings on Gemini calls and emails). Run: npx tsx scripts/spend-guard-check.ts
import assert from 'node:assert/strict';

process.env.AI_DAILY_LIMIT = '3';
process.env.EMAIL_DAILY_LIMIT = '7';
const { takeAiCall, takeEmail } = await import('../src/lib/spendGuard.js');

assert.deepEqual([takeAiCall(), takeAiCall(), takeAiCall(), takeAiCall()], [true, true, true, false], 'AI: 3 a day, then refused');

const five = Array.from({ length: 5 }, () => takeEmail('Kid@Example.com'));
assert.ok(five.every(Boolean), 'email: 5 to one address go out');
assert.equal(takeEmail('kid@example.com '), false, 'email: the 6th to the same address (any case or spacing) is refused');
assert.equal(takeEmail('a@x.qa'), true);
assert.equal(takeEmail('b@x.qa'), true, 'email: 7 for the site so far');
assert.equal(takeEmail('c@x.qa'), false, 'email: the 8th for the site is refused');
assert.equal(takeEmail('admin@x.qa', true), true, "email: an admin's sign-in code still goes out when the day's emails are used up");
console.log('spendGuard: all checks passed');
