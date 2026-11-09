'use client';
import { Button, Field, Textarea } from '@fluentui/react-components';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AdminOnly } from '@/components/Shell';
import { Async, Chip } from '@/components/ui';
import { api, useAdminDoc, useAdminDocs, type DocField } from '@/lib/api';

const GROUPS = ['Overview', 'Lessons', 'Exercises', 'Assessments'];

export default function AdminContentPage() {
  return <AdminOnly><ContentView /></AdminOnly>;
}

function ContentView() {
  const [key, setKey] = useState<string | null>(null);
  return key ? <Editor docKey={key} onBack={() => setKey(null)} /> : <List onOpen={setKey} />;
}

function List({ onOpen }: { onOpen: (k: string) => void }) {
  const q = useAdminDocs();
  return (
    <Async q={q}>{({ docs }) => (
      <>
        <h1>Page text</h1>
        <p className="muted">
          Choose a page to edit its wording. Only text can change: images, the number of questions and how results are scored stay as they are.
          Every change can be reset to the original text.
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
                    <td style={{ textAlign: 'right' }}><Button appearance="outline" onClick={() => onOpen(d.key)}>Edit</Button></td>
                  </tr>))}
              </tbody></table></div>
            </div>) : null;
        })}
      </>
    )}</Async>
  );
}

function Editor({ docKey, onBack }: { docKey: string; onBack: () => void }) {
  const q = useAdminDoc(docKey);
  const qc = useQueryClient();
  const [dirty, setDirty] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(body: { set: Record<string, string>; reset: string[] }, done: string) {
    setBusy(true); setMsg(null);
    try {
      await api('/admin/content/doc', { key: docKey, ...body });
      setDirty({});
      await qc.invalidateQueries();
      setMsg({ ok: true, text: done });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  }

  return (
    <Async q={q}>{(doc) => {
      const changed = Object.keys(dirty).length;
      const editedCount = doc.fields.filter((f) => f.edited).length;
      return (
        <>
          <p><Button appearance="outline" onClick={onBack}>&lt; All pages</Button></p>
          <h1>{doc.title}</h1>
          <p className="muted">{doc.group}. Edit the text below, then save. Use &quot;Reset&quot; on a field to go back to its original wording.</p>
          <div className="card" style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <div className="row">
              <div role="status">
                {msg ? (msg.ok ? <Chip status="strong">{msg.text}</Chip> : <span className="error" role="alert">{msg.text}</span>)
                  : <span className="note">{changed ? `${changed} unsaved change${changed === 1 ? '' : 's'}` : editedCount ? `${editedCount} field${editedCount === 1 ? '' : 's'} edited from the original` : 'No changes'}</span>}
              </div>
              <span className="actions">
                <Button appearance="primary" disabled={!changed || busy} onClick={() => send({ set: dirty, reset: [] }, 'Saved.')}>Save changes</Button>
                <Button appearance="outline" disabled={!changed || busy} onClick={() => { setDirty({}); setMsg(null); }}>Discard unsaved</Button>
                <Button appearance="outline" disabled={!editedCount || busy}
                  onClick={() => { if (confirm('Put every field on this page back to its original text?')) send({ set: {}, reset: doc.fields.filter((f) => f.edited).map((f) => f.path) }, 'Reset to the original text.'); }}>
                  Reset page
                </Button>
              </span>
            </div>
          </div>
          {doc.fields.map((f) => (
            <FieldEditor key={f.path} f={f} value={dirty[f.path] ?? f.value} busy={busy}
              onChange={(v) => setDirty((d) => (v === f.value ? Object.fromEntries(Object.entries(d).filter(([p]) => p !== f.path)) : { ...d, [f.path]: v }))}
              onReset={() => send({ set: {}, reset: [f.path] }, 'Reset to the original text.')} />
          ))}
        </>
      );
    }}</Async>
  );
}

function FieldEditor({ f, value, busy, onChange, onReset }: { f: DocField; value: string; busy: boolean; onChange: (v: string) => void; onReset: () => void }) {
  const rows = Math.min(10, Math.max(2, Math.ceil(value.length / 85)));
  return (
    <div style={{ margin: '12px 0' }}>
      <Field label={<>{f.label} {f.edited && <Chip status="watch">edited</Chip>}</>}>
        <Textarea value={value} onChange={(_, d) => onChange(d.value)} rows={rows} resize="vertical" style={{ width: '100%' }} />
      </Field>
      {f.edited && (
        <details className="note" style={{ marginTop: 4 }}>
          <summary>Original text</summary>
          <p style={{ margin: '6px 0' }}>{f.original}</p>
          <Button size="small" appearance="outline" disabled={busy} onClick={onReset}>Reset to original</Button>
        </details>)}
    </div>
  );
}
