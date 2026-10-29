'use client';
import Link from 'next/link';
import { use } from 'react';
import { FocusCard, ResultBlock } from '@/components/results';
import { ManagerOnly } from '@/components/Shell';
import { Async, Back, fmtDate } from '@/components/ui';
import { useAssessments, useMember } from '@/lib/api';

export default function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ManagerOnly><Member id={id} /></ManagerOnly>;
}

function Member({ id }: { id: string }) {
  const q = useMember(id), assessments = useAssessments();
  return (
    <Async q={q}>{(d) => (
      <>
        <Back href="/team">My team</Back>
        <h1>{d.member.name}</h1>
        <p className="muted">{d.member.email}</p>
        {(assessments.data?.assessments ?? []).map((a) => {
          const r = d.results[a.key];
          return (
            <div key={a.key} className="card">
              <div className="row"><h3>{a.title}</h3>{r && <span className="muted">{fmtDate(r.completedAt)}</span>}</div>
              {r ? <ResultBlock r={r} /> : <p className="muted">Not finished yet.</p>}
            </div>);
        })}
        <h2>Areas to work on</h2>
        {d.focus.length ? d.focus.map((f) => <FocusCard key={f.test + f.name} f={f} />) : <div className="card">Nothing flagged yet.</div>}
        {d.member.role === 'member' && <Link className="btn secondary" href="/settings">Reset password or remove (Settings)</Link>}
      </>
    )}</Async>
  );
}
