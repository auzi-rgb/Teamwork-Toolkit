import { NextResponse } from 'next/server';
import { z } from 'zod';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wraps a route handler: JSON errors, no stack leaks, and JSON-only POST bodies (CSRF defence with SameSite cookies). */
export function route<A extends unknown[]>(fn: (req: Request, ...a: A) => Promise<unknown>) {
  return async (req: Request, ...a: A) => {
    try {
      if (req.method === 'POST' && !(req.headers.get('content-type') ?? '').startsWith('application/json')) {
        throw new ApiError(415, 'JSON required.');
      }
      return json(await fn(req, ...a));
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong.' }, 500);
    }
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown) => (typeof v === 'string' ? v : '');
export const Email = z.string().trim().toLowerCase().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
