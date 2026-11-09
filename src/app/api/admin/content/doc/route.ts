import { docView, saveDoc } from '@server/content';
import { ApiError, body, route, str } from '@server/http';
import { requireAdmin } from '@server/session';

// One page of text: GET ?key=module:trust returns every editable field; POST { key, set: {path: text}, reset: [path] } saves.
export const GET = route(async (req) => {
  await requireAdmin();
  return docView(new URL(req.url).searchParams.get('key') ?? '');
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const b = await body(req);
  const set = b.set && typeof b.set === 'object' && !Array.isArray(b.set) ? (b.set as Record<string, unknown>) : {};
  const reset = Array.isArray(b.reset) ? b.reset.map(String) : [];
  if (Object.keys(set).length > 500 || reset.length > 500) throw new ApiError(400, 'Too many changes at once.');
  return saveDoc(str(b.key), set, reset, admin.id);
});
