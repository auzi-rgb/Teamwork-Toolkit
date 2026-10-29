'use client';
import { Button, Radio, RadioGroup, Select } from '@fluentui/react-components';
import type { Answers } from '@shared/assessments';
import { use, useState } from 'react';
import { FocusCard, ResultBlock } from '@/components/results';
import { Async, Back, fmtDate, LockBanner } from '@/components/ui';
import { useUser } from '@/components/Shell';
import { api, useAction, useAssessments, useResults } from '@/lib/api';

export default function TakePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const sup = useUser().role === 'manager';
  const q = useAssessments();
  const [retaking, setRetaking] = useState(false);
  const backHref = sup ? '/assess' : '/';

  return (
    <Async q={q}>{({ assessments, gate }) => {
      const a = assessments.find((x) => x.key === key);
      if (!a) return <div className="card">Unknown assessment.</div>;
      if (a.locked) return <><h1>{a.title}</h1><LockBanner gate={gate} what="the assessments" /></>;
      if (a.completedAt && !retaking) return <Finished title={a.title} testKey={key} when={a.completedAt} sup={sup} back={backHref} onRetake={() => setRetaking(true)} />;
      return <Form a={a} back={backHref} sup={sup} onDone={() => setRetaking(false)} />;
    }}</Async>
  );
}

function Finished({ title, testKey, when, sup, back, onRetake }: { title: string; testKey: string; when: number; sup: boolean; back: string; onRetake: () => void }) {
  const q = useResults();
  return (
    <>
      <Back href={back}>{sup ? 'Assessments' : 'Home'}</Back>
      <h1>{title}</h1>
      <p className="muted">Finished {fmtDate(when)}.{sup ? '' : ' Your supervisor can see these results.'}</p>
      <Async q={q}>{({ results, focus }) => {
        const mine = focus.filter((f) => f.test === testKey);
        return (
          <>
            <div className="card"><ResultBlock r={results[testKey]} /></div>
            <h2>Areas to work on</h2>
            {mine.length ? mine.map((f) => <FocusCard key={f.name} f={f} />) : <div className="card">Nothing flagged. Every area is a strength.</div>}
            <Button appearance="outline" onClick={onRetake}>Retake this assessment</Button>
          </>
        );
      }}</Async>
    </>
  );
}

type AView = NonNullable<ReturnType<typeof useAssessments>['data']>['assessments'][number];

function Form({ a, back, sup, onDone }: { a: AView; back: string; sup: boolean; onDone: () => void }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [err, setErr] = useState('');
  const submit = useAction(async () => {
    const out: Answers = {};
    if (a.type === 'likert') {
      for (let i = 1; i <= a.questions!.length; i++) {
        if (!answers[i]) throw new Error(`Please answer question ${i}.`);
        out[i] = answers[i];
      }
    } else {
      a.groups!.forEach((g, gi) => g.forEach((_, li) => { (out[gi + 1] ||= {})[a.letters![li]] = Number(answers[`${gi + 1}${a.letters![li]}`] || 0); }));
    }
    await api(`/assessments/${a.key}`, { answers: out });
  });
  const go = () => { setErr(''); submit.mutate(undefined, { onSuccess: onDone, onError: (e) => setErr((e as Error).message) }); };

  return (
    <>
      <Back href={back}>{sup ? 'Assessments' : 'Home'}</Back>
      <h1>{a.title}</h1>
      <p className="muted">{a.intro}</p>
      {a.type === 'likert' && <p className="note">Usually = 3, Sometimes = 2, Rarely = 1.</p>}
      {a.type === 'likert' ? (
        <div className="card">{a.questions!.map((q, i) => (
          <fieldset key={i} className="q">
            <legend>{i + 1}. {q}</legend>
            <RadioGroup layout="horizontal" value={String(answers[i + 1] ?? '')} onChange={(_, d) => { setErr(''); setAnswers((p) => ({ ...p, [i + 1]: Number(d.value) })); }}>
              {a.scale!.map((s) => <Radio key={s.value} value={String(s.value)} label={s.label} />)}
            </RadioGroup>
          </fieldset>))}</div>
      ) : a.groups!.map((g, gi) => (
        <div key={gi} className="card"><h3>Group {gi + 1}</h3>
          {g.map((text, li) => {
            const k = `${gi + 1}${a.letters![li]}`;
            return (
              <div key={k} className="rank">
                <Select aria-label={`Group ${gi + 1} statement ${a.letters![li]}`} value={String(answers[k] ?? '')} onChange={(_, d) => setAnswers((p) => ({ ...p, [k]: d.value }))}>
                  <option value="">-</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
                <span>{text}</span>
              </div>);
          })}
        </div>))}
      {err && <div className="error" role="alert">{err}</div>}
      <div className="sticky"><Button appearance="primary" disabled={submit.isPending} onClick={go}>Submit</Button></div>
    </>
  );
}
