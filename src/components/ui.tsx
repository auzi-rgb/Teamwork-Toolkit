'use client';
import type { UseQueryResult } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Gate } from '@/lib/api';
import { withBase } from '@/lib/base';

export const STATUS_LABEL: Record<string, string> = { strong: 'Strength', watch: 'Watch', work: 'Needs work' };
export const fmtDate = (t: number) => new Date(t).toLocaleDateString();
export const fmtWhen = (t: number | null) => (t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');

export const Chip = ({ status, children }: { status: string; children?: ReactNode }) => (
  <span className={`chip ${status}`}>{children ?? STATUS_LABEL[status] ?? status}</span>
);

export function Progress({ done, total, status = 'strong' }: { done: number; total: number; status?: string }) {
  return (
    <div className={`bar ${status}`} role="img" aria-label={`${done} of ${total}`}>
      <i style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
    </div>
  );
}

export function BarRow({ name, score, max, status, extra }: { name: string; score: number; max: number; status: string; extra?: ReactNode }) {
  return (
    <div className="dim">
      <div className="row"><b>{name}</b><span>{score} / {max} <Chip status={status} /></span></div>
      <div className={`bar ${status}`} role="img" aria-label={`${name}: ${score} of ${max}`}>
        <i style={{ width: `${Math.round((score / max) * 100)}%` }} />
      </div>
      {extra}
    </div>
  );
}

// Page title bar in the style of the guide: red band, white Tahoma text, banner photo above.
export function Banner({ title, kicker }: { title: string; kicker?: string }) {
  return (
    <div className="banner">
      <img src={withBase('/img/teamwork_banner.jpg')} alt="" />
      <div className="bar-title">{kicker && <small>{kicker}</small>}<h1>{title}</h1></div>
    </div>
  );
}

export function Async<T>({ q, children }: { q: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (q.isLoading) return <p className="muted" role="status">Loading…</p>;
  if (q.error) return <div className="error" role="alert">{(q.error as Error).message}</div>;
  return <>{children(q.data as T)}</>;
}

export function LockBanner({ gate, what }: { gate: Gate; what: string }) {
  return (
    <div className="card">
      <h3>Finish the lessons to unlock {what}</h3>
      <p>Review all of the material first so you understand it. You have finished {gate.done} of {gate.total} lessons.</p>
      <Progress done={gate.done} total={gate.total} status="watch" />
      <p style={{ marginTop: 12 }}><Link className="btn" href="/learn">{gate.done ? 'Continue the lessons' : 'Start the lessons'}</Link></p>
    </div>
  );
}

export const TEST_SHORT: Record<string, string> = { dysfunctions: 'Dysfunctions', teamplayer: 'Team player', appreciation: 'Appreciation' };

export function StatusTags({ a }: { a: Record<string, number | null> }) {
  return <>{Object.keys(a).map((k) => <span key={k} className={`tag ${a[k] ? 'done' : ''}`}>{TEST_SHORT[k]}: {a[k] ? 'done' : 'not yet'}</span>)}</>;
}

export const Figure = ({ src, alt }: { src: string; alt?: string }) => (
  <figure className="fig" style={{ margin: 0 }}><img src={withBase(src)} alt={alt ?? ''} loading="lazy" /></figure>
);

export const Back = ({ href, children }: { href: string; children: ReactNode }) => <p><Link href={href}>&lt; {children}</Link></p>;
