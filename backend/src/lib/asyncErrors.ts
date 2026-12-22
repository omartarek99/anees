import express from 'express';

// Express 4 does not catch a rejected promise from an async route handler: the request hangs, and Node stops the whole server
// (everyone is cut off, and the in-memory limits in spendGuard/rateLimit start again). Imported first in index.ts, before any
// router is built, this wraps every route handler once so such an error reaches the error handler at the bottom of index.ts like
// a thrown one. Express 5 does this by itself; drop this file when moving to it.
const Route = (express as unknown as { Route: { prototype: Record<string, (...h: unknown[]) => unknown> } }).Route;
type Handler = (req: express.Request, res: express.Response, next: express.NextFunction) => unknown;

for (const method of ['get', 'post', 'put', 'patch', 'delete', 'all']) {
  const original = Route.prototype[method];
  Route.prototype[method] = function (this: unknown, ...handlers: unknown[]) {
    const wrapped = handlers.flat(Infinity).map((h) =>
      // error handlers (4 arguments) are left alone; the wrapper keeps 3 so Express still treats it as a normal handler
      typeof h === 'function' && h.length < 4
        ? function (req: express.Request, res: express.Response, next: express.NextFunction) {
            const result = (h as Handler)(req, res, next);
            if (result instanceof Promise) result.catch(next);
          }
        : h,
    );
    return original.apply(this, wrapped);
  };
}
