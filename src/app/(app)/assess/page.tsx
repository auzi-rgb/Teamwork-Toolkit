'use client';
import { Async, LockBanner } from '@/components/ui';
import { AssessCard } from '@/components/views';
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
          <div className="grid">{assessments.map((a) => <AssessCard key={a.key} a={a} />)}</div>
        </>
      )}</Async>
    </>
  );
}
