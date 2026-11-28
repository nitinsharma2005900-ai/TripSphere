import { Request, Response, NextFunction } from 'express';
import { randomUUID as uuidv4 } from 'node:crypto';

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const reqId = (req.headers['x-request-id'] as string) || uuidv4();
  req.headers['x-request-id'] = reqId;
  res.setHeader('x-request-id', reqId);
  next();
}

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const requestId = res.getHeader('x-request-id') || 'req-unknown';
  console.error(`[Error] [RequestID: ${requestId}]:`, err);

  const statusCode = err.name === 'ZodError' ? 400 : err.status || err.statusCode || 500;
  const errorCode = err.code || (statusCode === 400 ? 'BAD_REQUEST' : statusCode === 404 ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR');
  const message = err.name === 'ZodError' ? err.issues.map((i: any) => `${i.path.join('.')}: ${i.message}`).join('; ') : statusCode >= 500 ? 'Service temporarily unavailable. Please retry.' : err.message;

  // Never expose raw stack traces in responses
  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: message,
      requestId: requestId,
      details: process.env.NODE_ENV === 'development' ? err.details : undefined
    }
  });
}
