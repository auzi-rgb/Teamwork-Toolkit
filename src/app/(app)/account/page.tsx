'use client';
import { Button, Field, Input } from '@fluentui/react-components';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useUser } from '@/components/Shell';
import { Chip } from '@/components/ui';
import { api } from '@/lib/api';

export default function AccountPage() {
  const user = useUser();
  const router = useRouter();
  const qc = useQueryClient();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const forced = user.mustChange;

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/password', { current: cur, password: next });
      await qc.invalidateQueries();
      if (forced) { router.replace(user.role === 'manager' ? '/' : '/overview'); return; }
      setMsg({ ok: true, text: 'Password changed.' }); setCur(''); setNext('');
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
  }

  return (
    <div className="card" style={{ maxWidth: 440 }}>
      <h1>{forced ? 'Choose a new password' : 'Change password'}</h1>
      {forced && <p className="muted">Your supervisor gave you a temporary password. Please choose your own before continuing.</p>}
      <form onSubmit={submit}>
        <Field label="Current password" required><Input type="password" value={cur} onChange={(_, d) => setCur(d.value)} autoComplete="current-password" /></Field>
        <Field label="New password (at least 8 characters)" required><Input type="password" value={next} onChange={(_, d) => setNext(d.value)} autoComplete="new-password" minLength={8} /></Field>
        <p style={{ marginTop: 12 }}><Button type="submit" appearance="primary">Change password</Button></p>
        <div role="status">{msg && (msg.ok ? <Chip status="strong">{msg.text}</Chip> : <div className="error" role="alert">{msg.text}</div>)}</div>
      </form>
    </div>
  );
}
