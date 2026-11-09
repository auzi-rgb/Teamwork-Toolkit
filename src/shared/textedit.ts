// Admin edits to the built-in text. The code keeps the original content; an edit is just
// { "dotted.path": "new text" } laid over it, so removing an edit restores the original.
//
// Only text fields can change. Ids, keys, image files, scoring and the number of items are
// never editable, and an edit can never add or remove anything: it can only replace an
// existing string whose field name is in EDITABLE_KEYS. Names of dimensions and languages are
// deliberately not editable because they are saved inside each person's stored results.

export const EDITABLE_KEYS = new Set([
  'title', 'subtitle', 'summary', 'intro', 'together', 'blurb',
  'h', 'p', 'list', 't', 'd', 'alt',
  'questions', 'groups', 'label', 'meaning', 'advice', 'how',
]);
export const MAX_TEXT = 5000;

export interface Field { path: string; label: string; value: string }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const isIndex = (s: string) => /^\d+$/.test(s);

/** The field name that decides editability: the nearest non-numeric part of the path. */
function fieldName(parts: string[]) {
  for (let i = parts.length - 1; i >= 0; i--) if (!isIndex(parts[i])) return parts[i];
  return '';
}

const NOUN: Record<string, string> = {
  sections: 'Section', items: 'Item', books: 'Book', questions: 'Question', dimensions: 'Dimension', scale: 'Answer choice',
  groups: 'Group', img: 'Image', languages: 'Language', p: 'paragraph', list: 'bullet', advice: 'advice',
};
const WORD: Record<string, string> = {
  h: 'heading', t: 'title', d: 'text', alt: 'image description', title: 'title', subtitle: 'subtitle', summary: 'summary', intro: 'intro',
  together: 'closing text', blurb: 'short description', label: 'label', meaning: 'meaning', how: 'description',
};

export function labelFor(parts: string[]): string {
  const words: string[] = [];
  for (const p of parts) {
    if (isIndex(p)) { if (words.length) words[words.length - 1] += ` ${Number(p) + 1}`; continue; }
    if (NOUN[p]) words.push(NOUN[p]);
    else if (words.length && words[words.length - 1] === 'Language') words[words.length - 1] += ` ${p}`;
    else words.push(WORD[p] ?? p);
  }
  const s = words.join(' · ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Every editable string in the content, in reading order. */
export function editableFields(base: unknown): Field[] {
  const out: Field[] = [];
  const walk = (v: unknown, parts: string[]) => {
    if (typeof v === 'string') {
      if (EDITABLE_KEYS.has(fieldName(parts))) out.push({ path: parts.join('.'), label: labelFor(parts), value: v });
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...parts, String(i)]));
    else if (isObj(v)) for (const [k, x] of Object.entries(v)) walk(x, [...parts, k]);
  };
  walk(base, []);
  return out;
}

// Copies arrays and plain objects; anything else (numbers, functions such as a test's band()) is shared as is.
function clone<T>(v: T): T {
  if (Array.isArray(v)) return v.map(clone) as unknown as T;
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) as T;
  return v;
}

/** A copy of base with the edits laid over it. Edits for paths that no longer exist, or are not editable text, are ignored. */
export function applyEdits<T>(base: T, edits: Record<string, string>): T {
  const out = clone(base);
  for (const [path, text] of Object.entries(edits)) {
    if (typeof text !== 'string') continue;
    const parts = path.split('.');
    let cur: unknown = out;
    for (let i = 0; i < parts.length - 1 && cur && typeof cur === 'object'; i++) {
      cur = own(cur as object, parts[i]) ? (cur as Record<string, unknown>)[parts[i]] : null;
    }
    const last = parts[parts.length - 1];
    if (cur && typeof cur === 'object' && own(cur, last) && typeof (cur as Record<string, unknown>)[last] === 'string' && EDITABLE_KEYS.has(fieldName(parts))) {
      (cur as Record<string, unknown>)[last] = text;
    }
  }
  return out;
}

/** Checks edits against the original content. Returns the edits to keep (a value equal to the original is dropped). Throws a plain-English Error. */
export function checkEdits(base: unknown, edits: Record<string, unknown>): Record<string, string> {
  const original = new Map(editableFields(base).map((f) => [f.path, f.value]));
  const keep: Record<string, string> = {};
  for (const [path, text] of Object.entries(edits)) {
    if (!original.has(path)) throw new Error(`"${path}" is not editable text.`);
    if (typeof text !== 'string') throw new Error('Text must be a string.');
    if (!text.trim()) throw new Error('Text cannot be empty. Use "Reset to original" to go back to the built-in text.');
    if (text.length > MAX_TEXT) throw new Error(`Text is too long (limit ${MAX_TEXT} characters).`);
    if (text !== original.get(path)) keep[path] = text;
  }
  return keep;
}
