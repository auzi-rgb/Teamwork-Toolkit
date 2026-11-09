// The built-in lessons, books and assessments, with the administrator's text edits laid over them.
// The code keeps the original; content_overrides holds { path: text } per document. Everything that
// shows content to a person goes through getModules / getBooks / getTests, never the raw constants.
import { ASSESSMENTS, type Test } from '@shared/assessments';
import { BOOKS, MODULES, type Module } from '@shared/content';
import { applyEdits, checkEdits, editableFields } from '@shared/textedit';
import { db } from './db';
import { ApiError } from './http';

type Edits = Record<string, string>;

interface Doc { key: string; title: string; group: string; base: unknown }

export const DOCS: Doc[] = [
  { key: 'books', title: 'Overview: the three books', group: 'Overview', base: BOOKS },
  ...MODULES.map((m) => ({ key: `module:${m.id}`, title: m.title, group: m.kind === 'exercise' ? 'Exercises' : 'Lessons', base: m as unknown })),
  ...Object.values(ASSESSMENTS).map((t) => ({ key: `test:${t.key}`, title: t.title, group: 'Assessments', base: t as unknown })),
];

async function allEdits(): Promise<Record<string, Edits>> {
  const rows = await db.query<{ doc_key: string; edits: string }>('SELECT doc_key, edits FROM content_overrides');
  const out: Record<string, Edits> = {};
  for (const r of rows) { try { out[r.doc_key] = JSON.parse(r.edits); } catch { /* a damaged row is ignored: the original text shows */ } }
  return out;
}

export async function getModules(): Promise<Module[]> {
  const e = await allEdits();
  return MODULES.map((m) => applyEdits(m, e[`module:${m.id}`] ?? {}));
}

export async function getBooks(): Promise<typeof BOOKS> {
  return applyEdits(BOOKS, (await allEdits()).books ?? {});
}

export async function getTests() {
  const e = await allEdits();
  const tests = Object.fromEntries(Object.entries(ASSESSMENTS).map(([k, t]) => [k, applyEdits(t, e[`test:${k}`] ?? {})])) as Record<string, Test>;
  return { tests, languages: tests.appreciation.languages! };
}

// ---- for the administrator's editor ----

export async function listDocs() {
  const e = await allEdits();
  return DOCS.map((d) => ({ key: d.key, title: d.title, group: d.group, edited: Object.keys(e[d.key] ?? {}).length }));
}

function docFor(key: string) {
  const d = DOCS.find((x) => x.key === key);
  if (!d) throw new ApiError(404, 'That page was not found.');
  return d;
}

export async function docView(key: string) {
  const d = docFor(key);
  const edits = (await allEdits())[key] ?? {};
  const original = editableFields(d.base);
  const content = applyEdits(d.base, edits);
  const current = new Map(editableFields(content).map((f) => [f.path, f.value]));
  return {
    key: d.key, title: d.title, group: d.group,
    // The page as people see it (edits applied), so the editor can draw the real page. Functions such as a test's band() drop out of the JSON.
    content,
    fields: original.map((f) => ({ path: f.path, label: f.label, original: f.value, value: current.get(f.path) ?? f.value, edited: f.path in edits })),
  };
}

/** set: new text by path. reset: paths to put back to the original. Returns the refreshed view. */
export async function saveDoc(key: string, set: Record<string, unknown>, reset: string[], userId: number) {
  const d = docFor(key);
  const edits: Edits = { ...((await allEdits())[key] ?? {}) };
  let changes: Edits;
  try { changes = checkEdits(d.base, set); } catch (e) { throw new ApiError(400, (e as Error).message); }
  // Anything in `set` that now equals the original is a reset too.
  const sent = new Set(Object.keys(set));
  for (const p of sent) { if (p in changes) edits[p] = changes[p]; else delete edits[p]; }
  for (const p of reset) delete edits[p];
  if (Object.keys(edits).length) {
    await db.query(
      `IF EXISTS (SELECT 1 FROM content_overrides WHERE doc_key = ?) UPDATE content_overrides SET edits = ?, updated_by = ?, updated_at = SYSUTCDATETIME() WHERE doc_key = ?
       ELSE INSERT INTO content_overrides (doc_key, edits, updated_by) VALUES (?, ?, ?)`,
      [key, JSON.stringify(edits), userId, key, key, JSON.stringify(edits), userId]);
  } else {
    await db.query('DELETE FROM content_overrides WHERE doc_key = ?', [key]);
  }
  return docView(key);
}
