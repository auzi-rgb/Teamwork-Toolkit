// URL prefix when the app is served under a path (e.g. behind nginx at /teamwork/). Empty by default.
// Next adds it to <Link>, router calls and its own assets. Raw fetch() and <img src> need it added by hand.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const withBase = (path: string) => BASE + path;
