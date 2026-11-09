'use client';
import { Button, Field, Input } from '@fluentui/react-components';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Banner } from '@/components/ui';
import { api, homeFor, useMe, type Me } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const qc = useQueryClient();
  // An administrator can switch off public supervisor sign-up; then only joining a team with an invite code is offered here.
  const supervisorOpen = useMe().data?.signup?.supervisor !== false;
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [picked, setJoinMode] = useState<'create' | 'join'>('create');
  const joinMode = supervisorOpen ? picked : 'join';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '', teamName: '', code: '' });
  const set = (k: keyof typeof f) => (_: unknown, d: { value: string }) => setF((p) => ({ ...p, [k]: d.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const out = mode === 'login'
        ? await api<{ user: Me }>('/login', { email: f.email, password: f.password })
        : await api<{ user: Me }>('/signup', { ...f, mode: joinMode });
      await qc.invalidateQueries();
      router.replace(homeFor(out.user.role));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="wrap auth">
      <Banner title="TEAMWORK" kicker="Attributes of a Team" />
      <p className="muted" style={{ marginTop: 12 }}>Humble, Hungry and Smart. Appreciation. The Five Dysfunctions. Learn the tools, assess your team, and plan what to work on.</p>
      <div className="card">
        <div className="tabs">
          <Button appearance={mode === 'login' ? 'primary' : 'outline'} onClick={() => { setMode('login'); setError(''); }}>Sign in</Button>
          <Button appearance={mode === 'signup' ? 'primary' : 'outline'} onClick={() => { setMode('signup'); setError(''); }}>Create account</Button>
        </div>
        <form onSubmit={submit}>
          {mode === 'signup' && <Field label="Your name" required><Input value={f.name} onChange={set('name')} autoComplete="name" /></Field>}
          <Field label="Email (this is your user name)" required><Input type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
          <Field label="Password" required><Input type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'signup' ? 8 : undefined} /></Field>
          {mode === 'signup' && (
            <>
              {supervisorOpen && (
                <div className="tabs" style={{ marginTop: 14 }}>
                  <Button type="button" appearance={joinMode === 'create' ? 'primary' : 'outline'} onClick={() => setJoinMode('create')}>I&apos;m a supervisor</Button>
                  <Button type="button" appearance={joinMode === 'join' ? 'primary' : 'outline'} onClick={() => setJoinMode('join')}>I&apos;m on a team</Button>
                </div>)}
              {joinMode === 'create'
                ? <Field label="Team name" required><Input value={f.teamName} onChange={set('teamName')} /></Field>
                : <><Field label="Team invite code from your supervisor" required><Input value={f.code} onChange={set('code')} /></Field>
                  <p className="note">Or ask your supervisor to create your account for you.{!supervisorOpen && ' Supervisor accounts are created by the site administrator.'}</p></>}
            </>
          )}
          {error && <div className="error" role="alert">{error}</div>}
          <p><Button type="submit" appearance="primary" disabled={busy} style={{ marginTop: 16, width: '100%' }}>{mode === 'login' ? 'Sign in' : 'Create account'}</Button></p>
        </form>
      </div>
    </div>
  );
}
