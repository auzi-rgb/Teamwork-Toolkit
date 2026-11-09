'use client';
import Link from 'next/link';
import { Async, Banner } from '@/components/ui';
import { useLearn } from '@/lib/api';
import { withBase } from '@/lib/base';

export default function OverviewPage() {
  const learn = useLearn();
  return (
    <Async q={learn}>{({ books: b }) => (
      <>
        <Banner title="Overview" kicker="Teamwork" />
        <p>{b.intro}</p>
        <div className="grid" style={{ margin: '16px 0' }}>{b.books.map((bk) => (
          <div key={bk.title} className="card book">
            <img className="cover" src={withBase(bk.cover)} alt={`Cover of ${bk.title}`} />
            <div className="muted">{bk.part}: {bk.subtitle}</div>
            <h3>{bk.title}</h3>
            <div className="note">by {bk.author}</div>
            <p style={{ marginTop: 8 }}>{bk.summary}</p>
            <Link href={`/learn/${bk.lessons[0]}`}>Start this part</Link>
          </div>))}</div>
        <div className="card"><h3>How they fit together</h3><p>{b.together}</p></div>
      </>
    )}</Async>
  );
}
