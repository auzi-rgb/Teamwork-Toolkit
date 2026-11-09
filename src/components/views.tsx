'use client';
// The pages people see, as components that take their data as props. The pages call these with data from the API;
// the administrator's page editor calls the same ones with the same data and an EditContext, so what the admin
// edits is drawn by exactly the code that draws it for everyone else. <T path="..."> marks the editable text.
import { Radio, RadioGroup, Select } from '@fluentui/react-components';
import type { Answers } from '@shared/assessments';
import type { Book, Section } from '@shared/content';
import Link from 'next/link';
import type { AssessmentView, LearnModule } from '@/lib/api';
import { withBase } from '@/lib/base';
import { T } from './editable';
import { Banner, Chip, Figure, fmtDate } from './ui';

export interface BooksData { intro: string; books: Book[]; together: string }

// ---- Overview ----

export function OverviewView({ b }: { b: BooksData }) {
  return (
    <>
      <Banner title="Overview" kicker="Teamwork" />
      <p><T path="intro">{b.intro}</T></p>
      <div className="grid" style={{ margin: '16px 0' }}>{b.books.map((bk, i) => (
        <div key={i} className="card book">
          <img className="cover" src={withBase(bk.cover)} alt={`Cover of ${bk.title}`} />
          <div className="muted">{bk.part}: <T path={`books.${i}.subtitle`}>{bk.subtitle}</T></div>
          <h3><T path={`books.${i}.title`}>{bk.title}</T></h3>
          <div className="note">by {bk.author}</div>
          <p style={{ marginTop: 8 }}><T path={`books.${i}.summary`}>{bk.summary}</T></p>
          <Link href={`/learn/${bk.lessons[0]}`}>Start this part</Link>
        </div>))}</div>
      <div className="card"><h3>How they fit together</h3><p><T path="together">{b.together}</T></p></div>
    </>
  );
}

// ---- Lessons ----

function SectionView({ s, i }: { s: Section; i: number }) {
  return (
    <div className="sec">
      <h3><T path={`sections.${i}.h`}>{s.h}</T></h3>
      {s.p?.map((t, j) => <p key={j}><T path={`sections.${i}.p.${j}`}>{t}</T></p>)}
      {s.img?.map((im, j) => <Figure key={j} src={im.src} alt={im.alt} />)}
      {s.list && <ul>{s.list.map((t, j) => <li key={j}><T path={`sections.${i}.list.${j}`}>{t}</T></li>)}</ul>}
      {s.items?.map((it, j) => (
        <div key={j} className="item">
          <b><T path={`sections.${i}.items.${j}.t`}>{it.t}</T></b><T path={`sections.${i}.items.${j}.d`}>{it.d}</T>
          {it.img && <Figure src={it.img} alt={it.alt} />}
        </div>))}
    </div>
  );
}

export function LessonHead({ m }: { m: LearnModule }) {
  return (
    <>
      <div className="muted">{m.part + (m.kind === 'exercise' ? ` · about ${m.minutes} minutes` : ` · ${m.minutes} min read`)}</div>
      <h1><T path="title">{m.title}</T></h1>
    </>
  );
}

export const LessonBody = ({ m }: { m: LearnModule }) => (
  <div className="card lesson">{m.sections.map((s, i) => <SectionView key={i} s={s} i={i} />)}</div>
);

/** A lesson in the class list. `preview` draws it as a plain box (not a link) for the editor. */
export function LessonCard({ m, agenda, sup, preview }: { m: LearnModule; agenda: boolean; sup: boolean; preview?: boolean }) {
  const inner = (
    <>
      <div className="row">
        <h3 style={{ margin: 0 }}><T path="title">{m.title}</T></h3>
        <span>
          {m.kind === 'exercise' && <Chip status="todo">{m.locked ? 'Exercise (locked)' : 'Exercise'}</Chip>}{' '}
          {agenda && <Chip status="watch">{sup ? 'On agenda' : 'Recommended'}</Chip>}{' '}
          {m.completed ? <Chip status="strong">Done</Chip> : <span className="muted">{m.minutes} min</span>}
        </span>
      </div>
      <p className="muted" style={{ margin: '6px 0 0' }}><T path="summary">{m.summary}</T></p>
    </>
  );
  return preview ? <div className="card link">{inner}</div> : <Link href={`/learn/${m.id}`} className="card link">{inner}</Link>;
}

// ---- Assessments ----

/** The questions of an assessment, with the answers held by the caller. */
export function TestPaper({ a, answers, onLikert, onRank }: {
  a: AssessmentView; answers: Answers; onLikert: (n: number, v: number) => void; onRank: (key: string, v: string) => void;
}) {
  return (
    <>
      <h1><T path="title">{a.title}</T></h1>
      <p className="muted"><T path="intro">{a.intro ?? ''}</T></p>
      {a.type === 'likert' && <p className="note">Usually = 3, Sometimes = 2, Rarely = 1.</p>}
      {a.type === 'likert' ? (
        <div className="card">{a.questions!.map((q, i) => (
          <fieldset key={i} className="q">
            <legend>{i + 1}. <T path={`questions.${i}`}>{q}</T></legend>
            <RadioGroup layout="horizontal" value={String(answers[i + 1] ?? '')} onChange={(_, d) => onLikert(i + 1, Number(d.value))}>
              {/* The answer labels repeat under every question and are one text each, so only the first question carries the pencils. */}
              {a.scale!.map((s, k) => <Radio key={s.value} value={String(s.value)} label={i === 0 ? <T path={`scale.${k}.label`}>{s.label}</T> : s.label} />)}
            </RadioGroup>
          </fieldset>))}</div>
      ) : a.groups!.map((g, gi) => (
        <div key={gi} className="card"><h3>Group {gi + 1}</h3>
          {g.map((text, li) => {
            const k = `${gi + 1}${a.letters![li]}`;
            return (
              <div key={k} className="rank">
                <Select aria-label={`Group ${gi + 1} statement ${a.letters![li]}`} value={String(answers[k] ?? '')} onChange={(_, d) => onRank(k, d.value)}>
                  <option value="">-</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
                <span><T path={`groups.${gi}.${li}`}>{text}</T></span>
              </div>);
          })}
        </div>))}
    </>
  );
}

/** An assessment in the Assessments list. */
export function AssessCard({ a }: { a: AssessmentView }) {
  return (
    <div className="card">
      <h3><T path="title">{a.title}</T></h3>
      <p className="muted"><T path="blurb">{a.blurb}</T></p>
      <p className="note">{a.scope === 'team' ? 'About your team as a whole.' : 'About you.'}</p>
      <p>{a.completedAt ? <><Chip status="strong">Finished</Chip> <span className="muted">{fmtDate(a.completedAt)}</span></> : <Chip status="todo">Not taken</Chip>}</p>
      {a.locked ? <Chip status="todo">Locked</Chip> : <Link className="btn" href={`/assess/${a.key}`}>{a.completedAt ? 'See results' : 'Start'}</Link>}
    </div>
  );
}
