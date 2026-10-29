'use client';
import Link from 'next/link';
import { FocusCard, ResultBlock } from '@/components/results';
import { Async, Chip, fmtDate } from '@/components/ui';
import { useAssessments, useResults } from '@/lib/api';

export default function ResultsPage() {
  const assessments = useAssessments(), results = useResults();
  return (
    <>
      <h1>My results</h1>
      <p className="note">The standards are high. The numbers matter less than the conversation, so look at the individual statements where you scored low.</p>
      <Async q={assessments}>{({ assessments: list }) => (
        <Async q={results}>{({ results: res, focus }) => (
          <>
            {list.map((a) => {
              const r = res[a.key];
              return r
                ? <div key={a.key} className="card"><div className="row"><h3>{a.title}</h3><span className="muted">{fmtDate(r.completedAt)}</span></div><ResultBlock r={r} /></div>
                : <div key={a.key} className="card"><h3>{a.title}</h3><p className="muted">Not taken yet.</p>{a.locked ? <Chip status="todo">Locked</Chip> : <Link className="btn" href={`/assess/${a.key}`}>Take it</Link>}</div>;
            })}
            <h2>Areas to work on</h2>
            {focus.length ? focus.map((f) => <FocusCard key={f.test + f.name} f={f} />) : <div className="card">Take an assessment to see your focus areas.</div>}
          </>
        )}</Async>
      )}</Async>
    </>
  );
}
