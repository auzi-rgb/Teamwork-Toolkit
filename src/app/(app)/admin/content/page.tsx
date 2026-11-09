'use client';
// Page text, edited on the real page: the page is drawn by the same components people see, with a pencil by each piece of
// text. Click a pencil, type, and it saves on its own (after a short pause, and again when the box is closed).
import { Button, Field, Switch, Textarea } from '@fluentui/react-components';
import type { Answers } from '@shared/assessments';
import { applyEdits } from '@shared/textedit';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { EditContext, saveStatus, type EditApi, type SaveState } from '@/components/editable';
import { AdminOnly } from '@/components/Shell';
import { Async, Back, Chip } from '@/components/ui';
import { AssessCard, LessonBody, LessonCard, LessonHead, OverviewView, TestPaper, type BooksData } from '@/components/views';
import { api, useAdminDoc, useAdminDocs, type AssessmentView, type DocField, type DocView, type LearnModule } from '@/lib/api';

const GROUPS = ['Overview', 'Lessons', 'Exercises', 'Assessments'];

export default function AdminContentPage() {
  return <AdminOnly><ContentView /></AdminOnly>;
}

function ContentView() {
  const [key, setKey] = useState<string | null>(null);
  return key ? <DocPage key={key} docKey={key} onBack={() => setKey(null)} /> : <List onOpen={setKey} />;
}

function List({ onOpen }: { onOpen: (k: string) => void }) {
  const q = useAdminDocs();
  return (
    <Async q={q}>{({ docs }) => (
      <>
        <h1>Page text</h1>
        <p className="muted">
          Choose a page to see it as people see it and edit its wording right on the page. Only text can change: images, the number of
          questions and how results are scored stay as they are. Every change can be reset to the original text.
        </p>
        {GROUPS.map((g) => {
          const items = docs.filter((d) => d.group === g);
          return items.length ? (
            <div className="card" key={g}>
              <h2 style={{ marginTop: 0 }}>{g}</h2>
              <div className="scroll"><table><tbody>
                {items.map((d) => (
                  <tr key={d.key}>
                    <td>{d.title}</td>
                    <td>{d.edited ? <Chip status="watch">{d.edited} edited</Chip> : <span className="note">Original text</span>}</td>
                    <td style={{ textAlign: 'right' }}><Button appearance="outline" onClick={() => onOpen(d.key)}>Open</Button></td>
                  </tr>))}
              </tbody></table></div>
            </div>) : null;
        })}
      </>
    )}</Async>
  );
}

function DocPage({ docKey, onBack }: { docKey: string; onBack: () => void }) {
  const q = useAdminDoc(docKey);
  return <Async q={q}>{(doc) => <Session doc={doc} onBack={onBack} />}</Async>;
}

// ---- the editing session: drafts, autosave, reset ----

type SaveInfo = { save: SaveState; error?: string };
const SAVE_DELAY = 700;

function useEditSession(doc: DocView, pencils: boolean) {
  const docKey = doc.key;
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saves, setSaves] = useState<Record<string, SaveInfo>>({});
  const [onPage, setOnPage] = useState<Set<string>>(new Set());
  const latest = useRef<Record<string, string>>({});               // the newest text typed for each path, readable at once
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const chain = useRef<Promise<unknown>>(Promise.resolve());       // saves go one after another, never overlapping
  const counts = useRef(new Map<string, number>());                // which paths are drawn on the page right now
  const fields = useMemo(() => new Map(doc.fields.map((f) => [f.path, f])), [doc.fields]);

  const mark = (path: string, save: SaveState, error?: string) => setSaves((s) => ({ ...s, [path]: { save, error } }));
  const dropDraft = (path: string) => {
    delete latest.current[path];
    setDrafts((d) => { const { [path]: _gone, ...rest } = d; return rest; });
  };
  const post = (set: Record<string, string>, reset: string[]) =>
    api<DocView>('/admin/content/doc', { key: docKey, set, reset }).then((d) => {
      qc.setQueryData(['admin-doc', docKey], d);
      void qc.invalidateQueries({ queryKey: ['admin-docs'] });
    });
  const queue = (job: () => Promise<void>) => { chain.current = chain.current.then(job); };

  const send = (path: string) => queue(async () => {
    const value = latest.current[path];
    if (value === undefined) return;
    mark(path, 'saving');
    try {
      await post({ [path]: value }, []);
      if (latest.current[path] === value) dropDraft(path);   // nothing newer was typed meanwhile
      mark(path, 'saved');
    } catch (e) { mark(path, 'error', (e as Error).message); }
  });

  const change = (path: string, value: string) => {
    latest.current[path] = value;
    setDrafts((d) => ({ ...d, [path]: value }));
    mark(path, 'pending');
    clearTimeout(timers.current[path]);
    timers.current[path] = setTimeout(() => send(path), SAVE_DELAY);
  };
  const close = (path: string) => {
    clearTimeout(timers.current[path]);
    const v = latest.current[path];
    if (v === undefined) return;
    if (!v.trim()) { dropDraft(path); setSaves((s) => { const { [path]: _gone, ...rest } = s; return rest; }); return; }   // empty: keep the last saved text
    send(path);
  };
  const reset = (paths: string[]) => {
    paths.forEach((p) => { clearTimeout(timers.current[p]); dropDraft(p); mark(p, 'saving'); });
    queue(async () => {
      try { await post({}, paths); paths.forEach((p) => mark(p, 'saved')); }
      catch (e) { paths.forEach((p) => mark(p, 'error', (e as Error).message)); }
    });
  };

  // Anything still waiting to save when the editor is left is saved, not lost.
  useEffect(() => () => {
    Object.values(timers.current).forEach(clearTimeout);
    Object.keys(latest.current).forEach((p) => { if (latest.current[p].trim()) send(p); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const register = useCallback((path: string) => {
    counts.current.set(path, (counts.current.get(path) ?? 0) + 1);
    return () => {
      const n = (counts.current.get(path) ?? 1) - 1;
      if (n <= 0) counts.current.delete(path); else counts.current.set(path, n);
    };
  }, []);
  // Runs after the page's <T>s have registered: the text that has no pencil on the page goes in "other text".
  useEffect(() => { setOnPage(new Set(counts.current.keys())); }, [doc]);

  const edited = (path: string) => {
    const f = fields.get(path), d = drafts[path];
    return d !== undefined ? d !== f?.original : !!f?.edited;
  };
  const apiObj: EditApi = {
    pencils, register, change, close, edited,
    reset: (path) => reset([path]),
    label: (path) => fields.get(path)?.label ?? path,
    state: (path) => ({ ...(saves[path] ?? {}), draft: drafts[path] }),
  };

  const content = useMemo(() => applyEdits(doc.content as object, drafts), [doc.content, drafts]);
  const infos = Object.values(saves);
  return {
    api: apiObj, content,
    other: doc.fields.filter((f) => !onPage.has(f.path)),
    editedPaths: doc.fields.filter((f) => edited(f.path)).map((f) => f.path),
    busy: infos.some((s) => s.save === 'saving' || s.save === 'pending'),
    error: infos.find((s) => s.save === 'error')?.error,
    resetAll: (paths: string[]) => reset(paths),
  };
}

function Session({ doc, onBack }: { doc: DocView; onBack: () => void }) {
  const [pencils, setPencils] = useState(true);
  const s = useEditSession(doc, pencils);
  // Links on the preview must not take the admin away from the editor.
  const noLinks = (e: MouseEvent) => { if ((e.target as HTMLElement).closest?.('a')) e.preventDefault(); };
  const n = s.editedPaths.length;

  return (
    <EditContext.Provider value={s.api}>
      <p><Button appearance="outline" onClick={onBack}>&lt; All pages</Button></p>
      <h1>{doc.title}</h1>
      <p className="muted">
        This is how the page looks to people. Click a pencil to edit that text. It saves as you type, and again when you close the box.
      </p>
      <div className="card" style={{ position: 'sticky', top: 0, zIndex: 5 }}>
        <div className="row">
          <div role="status">
            {s.error ? <span className="error" role="alert">Not saved: {s.error}</span>
              : s.busy ? <Chip status="watch">Saving…</Chip>
                : <Chip status="strong">All changes saved</Chip>}
            {' '}<span className="note">{n ? `${n} piece${n === 1 ? '' : 's'} of text edited from the original` : 'No edits yet'}</span>
          </div>
          <span className="actions">
            <Switch checked={pencils} onChange={(_, d) => setPencils(d.checked)} label="Show pencils" />
            <Button appearance="outline" disabled={!n}
              onClick={() => { if (confirm('Put every piece of text on this page back to its original wording?')) s.resetAll(s.editedPaths); }}>
              Reset page
            </Button>
          </span>
        </div>
      </div>

      <div className="preview" onClickCapture={noLinks}>
        <PreviewDoc docKey={doc.key} content={s.content} />
      </div>

      {s.other.length > 0 && (
        <details className="card">
          <summary><b>Other text for this page</b> <span className="note">({s.other.length}: wording that is not drawn directly on the page above)</span></summary>
          {s.other.map((f) => <OtherField key={f.path} f={f} ed={s.api} />)}
        </details>)}
    </EditContext.Provider>
  );
}

// ---- the page as people see it ----

function PreviewDoc({ docKey, content }: { docKey: string; content: unknown }) {
  if (docKey === 'books') return <OverviewView b={content as BooksData} />;
  if (docKey.startsWith('module:')) return <LessonPreview m={{ ...(content as LearnModule), completed: false }} />;
  if (docKey.startsWith('test:')) return <TestPreview a={{ ...(content as AssessmentView), completedAt: null }} />;
  return null;
}

function LessonPreview({ m }: { m: LearnModule }) {
  return (
    <>
      <Back href="/learn">All lessons</Back>
      <LessonHead m={m} />
      <LessonBody m={m} />
      <div className="row">
        <div className="actions"><Button appearance="primary" disabled>Mark as done</Button></div>
      </div>
      <h2>In the class list</h2>
      <LessonCard m={m} agenda={false} sup={false} preview />
    </>
  );
}

function TestPreview({ a }: { a: AssessmentView }) {
  const [answers, setAnswers] = useState<Answers>({});   // you can click through the answers; nothing is submitted
  return (
    <>
      <TestPaper a={a} answers={answers}
        onLikert={(n, v) => setAnswers((p) => ({ ...p, [n]: v }))}
        onRank={(k, v) => setAnswers((p) => ({ ...p, [k]: v }))} />
      <h2>In the Assessments list</h2>
      <div className="grid"><AssessCard a={a} /></div>
    </>
  );
}

function OtherField({ f, ed }: { f: DocField; ed: EditApi }) {
  const s = ed.state(f.path);
  const value = s.draft ?? f.value;
  const edited = ed.edited(f.path);
  return (
    <div style={{ margin: '12px 0' }}>
      <Field label={<>{f.label}{edited && <> <Chip status="watch">edited</Chip></>}</>}>
        <Textarea value={value} onChange={(_, d) => ed.change(f.path, d.value)} onBlur={() => ed.close(f.path)}
          rows={Math.min(10, Math.max(2, Math.ceil(value.length / 85)))} resize="vertical" style={{ width: '100%' }} />
      </Field>
      <div className="row">
        <span className="note" role="status">{saveStatus(s, edited)}</span>
        {edited && <Button size="small" appearance="outline" onClick={() => ed.reset(f.path)}>Reset to original</Button>}
      </div>
    </div>
  );
}
