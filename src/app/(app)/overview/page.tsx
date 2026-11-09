'use client';
import { Async } from '@/components/ui';
import { OverviewView } from '@/components/views';
import { useLearn } from '@/lib/api';

export default function OverviewPage() {
  const learn = useLearn();
  return <Async q={learn}>{({ books }) => <OverviewView b={books} />}</Async>;
}
