'use client';
// Marks a piece of built-in text as editable. For everyone except the administrator's page editor, <T> is just its
// text: no extra element, no cost. In the editor (which provides an EditContext) each one gets a small pencil that opens
// a popover with the text; typing saves automatically, and closing it saves at once.
import { Button, Popover, PopoverSurface, PopoverTrigger, Textarea } from '@fluentui/react-components';
import { DismissRegular, EditRegular } from '@fluentui/react-icons';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

export type SaveState = 'pending' | 'saving' | 'saved' | 'error';

export interface EditApi {
  /** Show the pencils (the editor can hide them to see the plain page). */
  pencils: boolean;
  label: (path: string) => string;
  edited: (path: string) => boolean;
  state: (path: string) => { save?: SaveState; error?: string; draft?: string };
  change: (path: string, value: string) => void;
  close: (path: string) => void;
  reset: (path: string) => void;
  /** Called by each <T> so the editor knows which text is on the page. Must be a stable function. */
  register: (path: string) => () => void;
}

export const EditContext = createContext<EditApi | null>(null);

/** The one line of status shown under an editable box. */
export function saveStatus(s: { save?: SaveState; error?: string }, edited: boolean) {
  return s.save === 'error' ? (s.error ?? 'Not saved.')
    : s.save === 'saving' ? 'Saving…'
      : s.save === 'pending' ? 'Saving as you type…'
        : s.save === 'saved' ? 'Saved'
          : edited ? 'Edited from the original' : 'Original text';
}

export function T({ path, children }: { path: string; children: string }) {
  const ed = useContext(EditContext);
  const register = ed?.register;
  useEffect(() => (register ? register(path) : undefined), [register, path]);
  if (!ed) return <>{children}</>;
  return (
    <span className={`ed${ed.edited(path) ? ' edited' : ''}`}>
      {children}
      {ed.pencils && <Pencil ed={ed} path={path} text={children} />}
    </span>
  );
}

function Pencil({ ed, path, text }: { ed: EditApi; path: string; text: string }) {
  const [open, setOpen] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const s = ed.state(path);
  const value = s.draft ?? text;
  const edited = ed.edited(path);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => area.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  const close = () => { setOpen(false); ed.close(path); };
  const status = saveStatus(s, edited);

  return (
    <Popover open={open} onOpenChange={(_, d) => { if (d.open) setOpen(true); else close(); }} positioning="below-start" withArrow>
      <PopoverTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small" icon={<EditRegular />} aria-label={`Edit: ${ed.label(path)}`}
          style={{ minWidth: 0, width: 22, height: 22, padding: 0, marginLeft: 4, verticalAlign: 'middle' }} />
      </PopoverTrigger>
      <PopoverSurface style={{ width: 'min(520px, 92vw)' }}>
        <div className="ed-pop">
          <div className="row"><b>{ed.label(path)}</b><Button appearance="subtle" size="small" icon={<DismissRegular />} aria-label="Close" onClick={close} /></div>
          <Textarea ref={area} value={value} onChange={(_, d) => ed.change(path, d.value)}
            rows={Math.min(12, Math.max(3, Math.ceil(value.length / 70)))} resize="vertical" style={{ width: '100%' }} />
          <div className="row">
            <span className="note" role="status" style={s.save === 'error' ? { color: 'var(--work)' } : undefined}>{status}</span>
            {edited && <Button size="small" appearance="outline" onClick={() => ed.reset(path)}>Reset to original</Button>}
          </div>
        </div>
      </PopoverSurface>
    </Popover>
  );
}
