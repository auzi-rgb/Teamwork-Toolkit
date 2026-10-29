'use client';
import { Button } from '@fluentui/react-components';
import type { Section } from '@shared/content';
import Link from 'next/link';
import { use } from 'react';
import { Async, Back, Chip, Figure, LockBanner } from '@/components/ui';
import { useUser } from '@/components/Shell';
import { api, useAction, useLearn, usePlan } from '@/lib/api';

function SectionView({ s }: { s: Section }) {
  return (
    <div className="sec">
      <h3>{s.h}</h3>
      {s.p?.map((t) => <p key={t}>{t}</p>)}
      {s.img?.map((i) => <Figure key={i.src} src={i.src} alt={i.alt} />)}
      {s.list && <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
      {s.items?.map((i) => <div key={i.t} className="item"><b>{i.t}</b>{i.d}{i.img && <Figure src={i.img} alt={i.alt} />}</div>)}
    </div>
  );
}

export default function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sup = useUser().role === 'manager';
  const learn = useLearn(), plan = usePlan();
  const toggle = useAction((m: { id: string; completed: boolean }) => api(`/learn/${m.id}/${m.completed ? 'reset' : 'complete'}`, {}));
  const setPlan = useAction((modules: string[]) => api('/plan', { modules }));

  return (
    <Async q={learn}>{({ modules, gate }) => {
      const m = modules.find((x) => x.id === id);
      if (!m) return <><div className="card">That lesson is not available.</div><Back href="/learn">All lessons</Back></>;
      if (m.locked) return <><Back href="/learn">All lessons</Back><h1>{m.title}</h1><LockBanner gate={gate} what="the exercises" /></>;
      const next = modules[modules.indexOf(m) + 1];
      const ids = plan.data?.plan ?? [];
      const onPlan = ids.includes(m.id);
      const reorder = (list: string[]) => modules.map((x) => x.id).filter((x) => list.includes(x));
      return (
        <>
          <Back href="/learn">All lessons</Back>
          <div className="muted">{m.part + (m.kind === 'exercise' ? ` · about ${m.minutes} minutes` : ` · ${m.minutes} min read`)}</div>
          <h1>{m.title}</h1>
          {onPlan && !sup && <p><Chip status="watch">Recommended by your supervisor</Chip></p>}
          <div className="card lesson">{m.sections.map((s) => <SectionView key={s.h} s={s} />)}</div>
          <div className="row">
            <div className="actions">
              <Button appearance="primary" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: m.id, completed: m.completed })}>{m.completed ? 'Mark as not done' : 'Mark as done'}</Button>
              {m.tool && !gate.locked && <Link className="btn secondary" href={`/assess/${m.tool}`}>Go to the related assessment</Link>}
              {sup && <Button appearance="outline" onClick={() => setPlan.mutate(reorder(onPlan ? ids.filter((x) => x !== m.id) : [...ids, m.id]))}>{onPlan ? 'Remove from team agenda' : 'Add to team agenda'}</Button>}
            </div>
            {next && <Link className="btn" href={`/learn/${next.id}`}>Next: {next.title}</Link>}
          </div>
        </>
      );
    }}</Async>
  );
}
