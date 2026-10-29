'use client';
import Link from 'next/link';
import { Async, Banner, Chip, fmtDate, fmtWhen, Progress, StatusTags } from '@/components/ui';
import { useUser } from '@/components/Shell';
import { useAssessments, useLearn, usePlan, useTeam } from '@/lib/api';

export default function HomePage() {
  return useUser().role === 'manager' ? <SupervisorHome /> : <MemberHome />;
}

function SupervisorHome() {
  const user = useUser();
  const learn = useLearn(), team = useTeam(), plan = usePlan();
  return (
    <Async q={learn}>{(l) => (
      <Async q={team}>{({ members }) => {
        const lessons = l.modules.filter((m) => m.kind !== 'exercise'), exercises = l.modules.filter((m) => m.kind === 'exercise');
        const done = lessons.filter((m) => m.completed), left = lessons.filter((m) => !m.completed);
        const exDone = exercises.filter((m) => m.completed).length;
        const finished = left.length === 0;
        const label = finished ? 'Finished' : done.length ? 'In progress' : 'Not started';
        const signed = members.filter((m) => m.lastLogin).length;
        return (
          <>
            <Banner title={`Welcome, ${user.name.split(' ')[0]}`} kicker="Teamwork Toolkit" />
            <div className="card">
              <div className="row"><h2 style={{ margin: 0 }}>Your learning</h2><Chip status={finished ? 'strong' : done.length ? 'watch' : 'todo'}>{label}</Chip></div>
              <div className="stat" style={{ margin: '12px 0' }}>
                <div><div className="big">{done.length}/{lessons.length}</div><div className="muted">lessons finished</div></div>
                <div><div className="big">{left.length}</div><div className="muted">lessons left</div></div>
                <div><div className="big">{exDone}/{exercises.length}</div><div className="muted">exercises done</div></div>
              </div>
              <Progress done={done.length} total={lessons.length} status={finished ? 'strong' : 'watch'} />
              {finished
                ? <p style={{ marginTop: 12 }}>You have finished all of the lessons. The assessments and exercises are unlocked.</p>
                : <div style={{ marginTop: 12 }}><b>Still to go</b><ul>{left.map((m) => <li key={m.id}><Link href={`/learn/${m.id}`}>{m.title}</Link></li>)}</ul></div>}
              <Link className="btn" href={finished ? '/team' : `/learn/${left[0]?.id ?? ''}`}>{finished ? 'Review your team' : done.length ? 'Continue learning' : 'Start learning'}</Link>
            </div>

            <div className="card">
              <div className="row"><h2 style={{ margin: 0 }}>Your team</h2><span className="muted">{signed} of {members.length} have signed in</span></div>
              <p className="note">Invite code: <b className="invite" style={{ fontSize: '1rem' }}>{user.inviteCode}</b>. You can also create accounts for people in Settings.</p>
              <div className="scroll"><table>
                <thead><tr>{['Person', 'Last sign-in', 'Class', 'Assessments'].map((x) => <th key={x}>{x}</th>)}</tr></thead>
                <tbody>{members.map((m) => (
                  <tr key={m.id}>
                    <td>{m.role === 'manager' ? <b>{m.name} (you)</b> : <Link href={`/team/${m.id}`}>{m.name}</Link>}<div className="note">{m.email}</div></td>
                    <td>{fmtWhen(m.lastLogin)}{m.mustChange && <div className="note">Has not changed temporary password</div>}</td>
                    <td>{m.lessonsDone}/{m.lessonsTotal} lessons</td>
                    <td><StatusTags a={m.assessments} /></td>
                  </tr>))}</tbody>
              </table></div>
            </div>

            <div className="card"><div className="row">
              <div><h3 style={{ margin: 0 }}>Team agenda</h3>
                <div className="muted">{plan.data?.plan.length ?? 0} lesson{plan.data?.plan.length === 1 ? '' : 's'} and exercises chosen to go over with the team.</div></div>
              <Link className="btn secondary" href="/agenda">Build agenda</Link>
            </div></div>
          </>
        );
      }}</Async>
    )}</Async>
  );
}

function MemberHome() {
  const user = useUser();
  const assessments = useAssessments(), learn = useLearn(), plan = usePlan();
  return (
    <Async q={assessments}>{({ assessments: list }) => {
      const left = list.filter((a) => !a.completedAt).length;
      const mods = learn.data?.modules ?? [];
      const lessons = mods.filter((m) => m.kind !== 'exercise'), done = lessons.filter((m) => m.completed).length;
      const rec = (plan.data?.plan ?? []).map((id) => mods.find((m) => m.id === id)).filter((m) => !!m);
      return (
        <>
          <Banner title={`Welcome, ${user.name.split(' ')[0]}`} kicker="Teamwork Toolkit" />
          <h2>Your assessments</h2>
          <p className="muted">{left ? `${list.length - left} of ${list.length} finished. Select an assessment to take it.` : 'You have finished all three assessments. Thank you. Your supervisor can see your results.'}</p>
          <div className="grid">{list.map((a) => (
            <Link key={a.key} href={`/assess/${a.key}`} className="card link">
              <div className="row"><h3 style={{ margin: 0 }}>{a.title}</h3>{a.completedAt ? <Chip status="strong">Finished</Chip> : <Chip status="todo">Not taken</Chip>}</div>
              <p className="muted" style={{ margin: '8px 0 0' }}>{a.blurb}</p>
              <p className="note" style={{ margin: '8px 0 0' }}>{a.completedAt ? `Finished ${fmtDate(a.completedAt)}. Select to see your results.` : 'Select to start.'}</p>
            </Link>))}</div>
          {rec.length > 0 && (
            <div className="card"><h3>Recommended by your supervisor</h3>
              <ul>{rec.map((m) => <li key={m!.id}><Link href={`/learn/${m!.id}`}>{m!.title}</Link>{m!.completed && ' (done)'}</li>)}</ul></div>)}
          <div className="card"><div className="row">
            <div><h3 style={{ margin: 0 }}>The class (optional)</h3>
              <div className="muted">You have access to the same lessons and exercises as your supervisor. {done} of {lessons.length} lessons finished. There is no deadline.</div></div>
            <Link className="btn secondary" href="/learn">Open the class</Link>
          </div></div>
        </>
      );
    }}</Async>
  );
}
