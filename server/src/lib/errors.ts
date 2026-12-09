export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}
export const bad = (code: string, msg: string, extra?: Record<string, unknown>) => new HttpError(400, code, msg, extra);
export const forbidden = (code: string, msg: string) => new HttpError(403, code, msg);
export const notFound = (msg = 'Ressource introuvable.') => new HttpError(404, 'NOT_FOUND', msg);
export const conflict = (code: string, msg: string) => new HttpError(409, code, msg);
