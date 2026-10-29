import { ApiError } from './http';

// Per-IP sliding window on sign-in, sign-up and password routes: 10 attempts / 15 min.
// In memory, so it resets on restart and is per instance; fine for one App Service instance.
// AUTH_ATTEMPTS overrides the limit (used by the tests).
const WINDOW = 15 * 60_000;
const attempts = new Map<string, number[]>();

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().replace(/:\d+$/, '') || 'local';
}

/** Records an attempt; true when the caller is over the limit. */
export function isThrottled(req: Request): boolean {
  const max = Number(process.env.AUTH_ATTEMPTS) || 10;
  const ip = clientIp(req);
  const now = Date.now();
  const list = (attempts.get(ip) ?? []).filter((t) => now - t < WINDOW);
  const over = list.length >= max;
  if (!over) list.push(now);
  attempts.set(ip, list);
  return over;
}

export function throttle(req: Request) {
  if (isThrottled(req)) throw new ApiError(429, 'Too many attempts. Try again in a few minutes.');
}
