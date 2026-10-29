'use client';
import Link from 'next/link';
import { Async, Chip, LockBanner } from '@/components/ui';
import { useUser } from '@/components/Shell';
import { useLearn, usePlan, type LearnModule } from '@/lib/api';

export default function LearnPage() {
  const sup = useUser().role === 'manager';
  const learn = useLearn(), plan = usePlan();
  const ids = plan.data?.plan ?? [];
  return (
    <Async q={learn}>{({ modules, gate }) => {
      const parts = [...new Set(modules.map((m) => m.part))];
      const rec = sup ? [] : ids.map((id) => modules.find((m) => m.id === id)).filter((m): m is LearnModule => !!m);
      const card = (m: LearnModule) => (
        <Link key={m.id} href={`/learn/${m.id}`} className="card link">
          <div className="row">
            <h3 style={{ margin: 0 }}>{m.title}</h3>
            <span>
              {m.kind === 'exercise' && <Chip status="todo">{m.locked ? 'Exercise (locked)' : 'Exercise'}</Chip>}{' '}
              {ids.includes(m.id) && <Chip status="watch">{sup ? 'On agenda' : 'Recommended'}</Chip>}{' '}
              {m.completed ? <Chip status="strong">Done</Chip> : <span className="muted">{m.minutes} min</span>}
            </span>
          </div>
          <p className="muted" style={{ margin: '6px 0 0' }}>{m.summary}</p>
        </Link>
      );
      return (
        <>
          <h1>{sup ? 'Learn' : 'The class'}</h1>
          {sup && gate.locked && <LockBanner gate={gate} what="the assessments and exercises" />}
          {!sup && <p className="muted">The same lessons and exercises your supervisor works through. Read what helps; nothing here is required.</p>}
          {rec.length > 0 && <><h2>Recommended by your supervisor</h2>{rec.map(card)}</>}
          {parts.map((part) => <div key={part}><h2>{part}</h2>{modules.filter((m) => m.part === part).map(card)}</div>)}
        </>
      );
    }}</Async>
  );
}
