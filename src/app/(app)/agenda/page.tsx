'use client';
import { Button, Checkbox } from '@fluentui/react-components';
import { useState } from 'react';
import { ManagerOnly } from '@/components/Shell';
import { Async, Chip } from '@/components/ui';
import { api, useAction, useLearn, usePlan, useReport, type Report } from '@/lib/api';

// Which lessons the team's combined results point to, and why.
function suggestions(report: Report) {
  const out = new Map<string, string>();
  const add = (id: string, why: string) => { if (!out.has(id)) out.set(id, why); };
  const d = report.tests.dysfunctions;
  if (d?.dimensions) {
    for (const dim of d.dimensions) if (dim.status !== 'strong') add(dim.key, `${dim.name} averaged ${dim.average} of ${dim.max}.`);
    if (d.dimensions.some((x) => x.key === 'trust' && x.status !== 'strong')) add('ex-histories', 'Trust is a low area; this is the first step.');
    if (out.size) add('fivedysfunctions', 'Gives the team the overall model first.');
  }
  const tp = report.tests.teamplayer;
  if (tp?.people.some((p) => p.dimensions.some((x) => x.status === 'work'))) add('developing', 'One or more people scored low on a virtue.');
  if ((report.tests.appreciation?.responded ?? 0) >= 2) add('appreciation', "Helps the team learn each other's languages.");
  return out;
}

export default function AgendaPage() {
  return <ManagerOnly><Agenda /></ManagerOnly>;
}

function Agenda() {
  const learn = useLearn(), plan = usePlan(), report = useReport();
  const [saved, setSaved] = useState('');
  const save = useAction(async (ids: string[]) => { await api('/plan', { modules: ids }); setSaved(`Saved. ${ids.length} on the agenda.`); });
  return (
    <Async q={learn}>{({ modules }) => (
      <Async q={report}>{(r) => {
        const suggested = suggestions(r);
        const picked = new Set(plan.data?.plan ?? []);
        const parts = [...new Set(modules.map((m) => m.part))];
        const write = (next: Set<string>) => save.mutate(modules.map((m) => m.id).filter((id) => next.has(id)));
        const toggle = (id: string, on: boolean) => { const n = new Set(picked); if (on) n.add(id); else n.delete(id); write(n); };
        return (
          <>
            <h1>Build the team agenda</h1>
            <p className="muted">Pick the lessons and exercises you want to go over with your team. Team members can open the whole class, and will see your picks highlighted as recommended. Changes save as you tick.</p>
            <div className="card"><div className="row">
              <div><b>{suggested.size} suggested from your team&apos;s results</b>
                <div className="muted">{suggested.size ? 'Based on the combined team results so far.' : 'Suggestions appear once team members have taken the assessments.'}</div></div>
              {suggested.size > 0 && <Button appearance="primary" onClick={() => write(new Set([...picked, ...suggested.keys()]))}>Tick the suggested ones</Button>}
            </div></div>
            <span className="muted" role="status">{saved}</span>
            {parts.map((p) => (
              <div key={p} className="card"><h3>{p}</h3>
                {modules.filter((m) => m.part === p).map((m) => (
                  <div key={m.id} style={{ padding: '6px 0' }}>
                    <Checkbox checked={picked.has(m.id)} onChange={(_, d) => toggle(m.id, !!d.checked)} label={
                      <span><b>{m.title} </b>{m.kind === 'exercise' && <Chip status="todo">Exercise</Chip>} {suggested.has(m.id) && <Chip status="watch">Suggested</Chip>}
                        <div className="muted">{m.summary}{suggested.get(m.id) ? ` Why: ${suggested.get(m.id)}` : ''}</div></span>} />
                  </div>))}
              </div>))}
          </>
        );
      }}</Async>
    )}</Async>
  );
}
