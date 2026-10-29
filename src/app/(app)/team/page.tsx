'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ManagerOnly, useUser } from '@/components/Shell';
import { Async, BarRow, Chip, fmtWhen, StatusTags } from '@/components/ui';
import { useReport, useTeam, type ReportTest } from '@/lib/api';

function ListBlock<T>({ title, items, render }: { title: string; items: T[]; render: (i: T) => ReactNode }) {
  return <div><b>{title}</b><ul>{items.map((i, n) => <li key={n}>{render(i)}</li>)}</ul></div>;
}

function ReportCard({ t }: { t: ReportTest }) {
  const head = <div className="row"><h2 style={{ margin: 0 }}>{t.title}</h2><span className="muted">{t.responded} of {t.teamSize} finished</span></div>;
  if (!t.responded) return <div className="card">{head}<p className="muted">No one has finished this assessment yet.</p></div>;
  const summary = <ul>{t.summary.map((s) => <li key={s}>{s}</li>)}</ul>;

  if (t.dimensions) {
    const max = t.dimensions[0].max;
    return (
      <div className="card">
        {head}
        <p className="note">Combined score for everyone who finished. Out of {max} for each area.</p>
        {summary}
        {t.dimensions.map((d) => (
          <BarRow key={d.key} name={d.name} score={d.average} max={d.max} status={d.status} extra={
            <div className="note">{d.counts.strong} strength, {d.counts.watch} watch, {d.counts.work} needs work
              {d.status !== 'strong' && <div><ul>{d.advice.map((a) => <li key={a}>{a}</li>)}</ul><Link href={`/learn/${d.learn}`}>Open the lesson</Link></div>}
            </div>} />))}
        <div className="grid" style={{ marginTop: 12 }}>
          <ListBlock title="High points (highest-rated statements)" items={t.highPoints!} render={(s) => `${s.text} (${s.average} of 3)`} />
          <ListBlock title="Low points (lowest-rated statements)" items={t.lowPoints!} render={(s) => `${s.text} (${s.average} of 3)`} />
        </div>
        <details style={{ marginTop: 12 }}>
          <summary>Each person&apos;s scores</summary>
          <div className="scroll"><table>
            <thead><tr><th>Person</th>{t.dimensions.map((d) => <th key={d.key}>{d.name}</th>)}</tr></thead>
            <tbody>{t.people.map((p) => (
              <tr key={p.id}><td><Link href={`/team/${p.id}`}>{p.name}</Link></td>{p.dimensions.map((d) => <td key={d.key}>{d.score} <Chip status={d.status} /></td>)}</tr>))}</tbody>
          </table></div>
        </details>
      </div>
    );
  }
  return (
    <div className="card">
      {head}{summary}
      <div className="scroll"><table>
        <thead><tr>{['Language', 'Average points (of 25)', 'Primary for', 'Blind spot for'].map((x) => <th key={x}>{x}</th>)}</tr></thead>
        <tbody>{t.languages!.map((l) => (
          <tr key={l.key}><td><b>{l.name}</b><div className="note">{l.how}</div></td><td>{l.averagePoints}</td><td>{l.primaryCount} of {t.responded}</td><td>{l.blindSpotCount} of {t.responded}</td></tr>))}</tbody>
      </table></div>
      <h3 style={{ marginTop: 16 }}>How each person wants to be appreciated</h3>
      <div className="scroll"><table>
        <thead><tr>{['Person', 'Primary', 'Second', 'Blind spot', 'Show it by'].map((x) => <th key={x}>{x}</th>)}</tr></thead>
        <tbody>{t.people.map((p) => (
          <tr key={p.id}><td><Link href={`/team/${p.id}`}>{p.name}</Link></td><td>{p.primaryName}</td><td>{p.secondary}</td><td>{p.blindSpot}</td><td>{p.how}</td></tr>))}</tbody>
      </table></div>
    </div>
  );
}

export default function TeamPage() {
  return <ManagerOnly><Team /></ManagerOnly>;
}

function Team() {
  const user = useUser();
  const team = useTeam(), report = useReport();
  return (
    <>
      <h1>My team: {user.team}</h1>
      <p className="muted">Each assessment is combined into one report with the high and low points. Select a name to see one person&apos;s full results.</p>
      <Async q={report}>{(r) => <>{Object.values(r.tests).map((t) => <ReportCard key={t.key} t={t} />)}</>}</Async>
      <h2>Individual results</h2>
      <Async q={team}>{({ members }) => (
        <div className="card"><div className="scroll"><table>
          <thead><tr>{['Person', 'Last sign-in', 'Assessments'].map((x) => <th key={x}>{x}</th>)}</tr></thead>
          <tbody>{members.map((m) => (
            <tr key={m.id}>
              <td><Link href={`/team/${m.id}`}>{m.name}</Link>{m.role === 'manager' && ' (you)'}<div className="note">{m.email}</div></td>
              <td>{fmtWhen(m.lastLogin)}</td><td><StatusTags a={m.assessments} /></td>
            </tr>))}</tbody>
        </table></div></div>
      )}</Async>
    </>
  );
}
