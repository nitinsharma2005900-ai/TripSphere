import { Request, Response, NextFunction } from 'express';
import { db } from '../db/postgres';

// A successful HTTP response must wait for the PostgreSQL commit.
export function unitOfWork(req: Request, res: Response, next: NextFunction) {
  const end = res.end;
  let args: any[] = [];
  let completed!: () => void;
  const done = new Promise<void>(resolve => { completed = resolve; });
  (res as any).end = (...values: any[]) => { args = values; completed(); return res; };
  db.transaction(async () => {
    next();
    await done;
    if (res.statusCode >= 500) throw new Error('Request rolled back');
  }).then(() => {
    res.end = end;
    (end as any).apply(res, args);
  }).catch(error => {
    res.end = end;
    if (error?.message === 'Request rolled back' && args.length > 0) {
      (end as any).apply(res, args);
      return;
    }
    res.removeHeader('Content-Length');
    res.removeHeader('Content-Disposition');
    res.type('application/json').status(503).json({ success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'The request could not be committed. Please retry.', requestId: res.getHeader('x-request-id') } });
    console.error('[unit-of-work]', error.message);
  });
}
