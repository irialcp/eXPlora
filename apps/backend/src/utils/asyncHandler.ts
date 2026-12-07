import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Inoltra al middleware errori di Express 4 eventuali reject delle route async.
 */
export function asyncHandler<TReq extends Request = Request>(
  fn: (req: TReq, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as TReq, res, next)).catch(next);
  };
}
