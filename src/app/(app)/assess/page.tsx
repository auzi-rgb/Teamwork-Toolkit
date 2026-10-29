'use client';
import Link from 'next/link';
import { Async, Chip, fmtDate, LockBanner } from '@/components/ui';
import { useAssessments } from '@/lib/api';

export default function AssessListPage() {
  const q = useAssessments();
  return (
    <>
      <h1>Assessments</h1>
      <Async q={q}>{({ assessments, gate }) => (
        <>
          {gate.locked && <LockBanner gate={gate} what="the assessments" />}
          <p className="muted">Answer honestly. You can retake any of them, and your latest answers are the ones that count.</p>
          <div className="grid">{assessments.map((a) => (
            <div key={a.key} className="card">
              <h3>{a.title}</h3>
              <p className="muted">{a.blurb}</p>
              <p className="note">{a.scope === 'team' ? 'About your team as a whole.' : 'About you.'}</p>
              <p>{a.completedAt ? <><Chip status="strong">Finished</Chip> <span className="muted">{fmtDate(a.completedAt)}</span></> : <Chip status="todo">Not taken</Chip>}</p>
              {a.locked ? <Chip status="todo">Locked</Chip> : <Link className="btn" href={`/assess/${a.key}`}>{a.completedAt ? 'See results' : 'Start'}</Link>}
            </div>))}</div>
        </>
      )}</Async>
    </>
  );
}
