'use client';
import type { Focus, Result } from '@shared/assessments';
import Link from 'next/link';
import { useLearn } from '@/lib/api';
import { BarRow, Chip } from './ui';

export function ResultBlock({ r }: { r: Result }) {
  if (r.dimensions) return <>{r.dimensions.map((d) => <BarRow key={d.key} name={d.name} score={d.score} max={d.max} status={d.status} />)}</>;
  const langs = r.languages;
  return (
    <>
      <p><b>Primary: </b>{langs[0].name} · <b>Second: </b>{langs[1].name} · <b>Blind spot: </b>{langs[langs.length - 1].name}</p>
      {langs.map((l) => <BarRow key={l.key} name={l.name} score={l.score} max={l.max} status={l.key === r.blindSpot ? 'watch' : 'strong'} />)}
    </>
  );
}

export function FocusCard({ f }: { f: Focus }) {
  const learn = useLearn();
  const lesson = learn.data?.modules.find((m) => m.id === f.learn);
  return (
    <div className="card">
      <div className="row"><h3 style={{ margin: 0 }}>{f.name}</h3><Chip status={f.status} /></div>
      <div className="muted">{f.testTitle} · {f.score} / {f.max}</div>
      <p style={{ marginTop: 8 }}>{f.meaning}</p>
      <b>What to try</b>
      <ul>{f.advice.map((t) => <li key={t}>{t}</li>)}</ul>
      {lesson && !lesson.locked && <Link href={`/learn/${lesson.id}`}>Open the lesson: {lesson.title}</Link>}
    </div>
  );
}
