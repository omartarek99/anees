// Self-check for lib/asyncErrors.ts: a failing async handler answers 500 through the error handler and the server keeps running.
// Run: npx tsx scripts/async-errors-check.ts
import assert from 'node:assert/strict';
import '../src/lib/asyncErrors.js';
import express from 'express';

const router = express.Router();
router.get('/boom', async () => {
  throw new Error('storage is down');
});
router.get('/ok', (_req, res) => {
  res.json({ ok: true });
});
const app = express();
app.use(router);
app.use((_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(500).json({ error: 'handled' });
});

const server = app.listen(0);
const port = (server.address() as { port: number }).port;
const boom = await fetch(`http://127.0.0.1:${port}/boom`);
assert.equal(boom.status, 500, 'a rejected async handler reaches the error handler');
assert.deepEqual(await boom.json(), { error: 'handled' });
const ok = await fetch(`http://127.0.0.1:${port}/ok`);
assert.equal(ok.status, 200, 'the server is still up and normal routes work');
server.close();
console.log('asyncErrors: all checks passed');
