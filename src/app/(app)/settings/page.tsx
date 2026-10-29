'use client';
import { Button, Field, Input, Switch } from '@fluentui/react-components';
import { useState, type FormEvent } from 'react';
import { ManagerOnly } from '@/components/Shell';
import { Async, fmtWhen } from '@/components/ui';
import { api, useAction, useSettings, useTeam, type Settings } from '@/lib/api';

type Notice = { who: string; pw: string; verb: string } | null;

export default function SettingsPage() {
  return <ManagerOnly><SettingsView /></ManagerOnly>;
}

function SettingsView() {
  const settings = useSettings(), team = useTeam();
  const [notice, setNotice] = useState<Notice>(null);
  const [error, setError] = useState('');
  const run = <V,>(fn: (v: V) => Promise<unknown>) => (v: V) => { setError(''); return fn(v).catch((e) => setError((e as Error).message)); };
  const patch = useAction(run((p: Partial<Settings> & { regenerateCode?: boolean }) => api('/settings', p)));
  const create = useAction(run(async (p: { name: string; email: string; password: string }) => {
    const out = await api<{ member: { name: string }; password: string }>('/members', p);
    setNotice({ who: out.member.name, pw: out.password, verb: 'Account created' });
  }));
  const reset = useAction(run(async (m: { id: number; name: string }) => {
    const out = await api<{ password: string }>(`/members/${m.id}/reset`, {});
    setNotice({ who: m.name, pw: out.password, verb: 'Password reset' });
  }));
  const remove = useAction(run(async (id: number) => { await api(`/members/${id}/remove`, {}); setNotice(null); }));

  return (
    <Async q={settings}>{(s) => (
      <>
        <h1>Settings</h1>
        {notice && (
          <div className="card" style={{ borderColor: 'var(--brand)' }}>
            <b>{notice.verb} for {notice.who}</b>
            <p>Give them this temporary password. It is shown only once. They sign in with their email and will be asked to choose a new password.</p>
            <div className="pw">{notice.pw}</div>
          </div>)}

        <TeamName key={s.teamName} value={s.teamName} onSave={(teamName) => patch.mutate({ teamName })} />

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Joining and access</h2>
          <div className="row">
            <div><div className="muted">Invite code</div><div className="invite">{s.inviteCode}</div></div>
            <Button appearance="outline" onClick={() => { if (confirm('Make a new invite code? The old one will stop working.')) patch.mutate({ regenerateCode: true }); }}>Make a new code</Button>
          </div>
          <Switch checked={s.allowSignup} onChange={(_, d) => patch.mutate({ allowSignup: d.checked })}
            label="Let team members sign up with the invite code" />
          <div className="note" style={{ marginLeft: 8 }}>Turn this off to allow only accounts you create below.</div>
          <Switch checked={s.gateEnabled} onChange={(_, d) => patch.mutate({ gateEnabled: d.checked })}
            label="Supervisors finish all lessons before the assessments and exercises unlock" />
          <div className="note" style={{ marginLeft: 8 }}>Team members are never required to finish the class.</div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Team accounts</h2>
          {error && <div className="error" role="alert">{error}</div>}
          <AddForm onCreate={(p) => create.mutateAsync(p)} />
          <Async q={team}>{({ members }) => (
            <div className="scroll" style={{ marginTop: 12 }}><table>
              <thead><tr><th>Person</th><th>Last sign-in</th><th /></tr></thead>
              <tbody>{members.map((m) => (
                <tr key={m.id}>
                  <td>{m.role === 'manager' ? `${m.name} (you)` : m.name}<div className="note">{m.email}</div></td>
                  <td>{fmtWhen(m.lastLogin)}</td>
                  <td>{m.role === 'member' && (
                    <span className="actions">
                      <Button appearance="outline" onClick={() => { if (confirm(`Reset the password for ${m.name}?`)) reset.mutate(m); }}>Reset password</Button>
                      <Button appearance="outline" onClick={() => { if (confirm(`Remove ${m.name} and all of their results? This cannot be undone.`)) remove.mutate(m.id); }}>Remove</Button>
                    </span>)}</td>
                </tr>))}</tbody>
            </table></div>)}</Async>
        </div>
      </>
    )}</Async>
  );
}

function TeamName({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Team</h2>
      <div className="inline">
        <div><Field label="Team name"><Input value={v} onChange={(_, d) => setV(d.value)} /></Field></div>
        <Button appearance="primary" onClick={() => onSave(v)}>Save name</Button>
      </div>
    </div>
  );
}

function AddForm({ onCreate }: { onCreate: (p: { name: string; email: string; password: string }) => Promise<unknown> }) {
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const set = (k: keyof typeof f) => (_: unknown, d: { value: string }) => setF((p) => ({ ...p, [k]: d.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    await onCreate(f);
    setF({ name: '', email: '', password: '' });
  }
  return (
    <form onSubmit={submit}>
      <div className="inline">
        <div><Field label="Name" required><Input value={f.name} onChange={set('name')} /></Field></div>
        <div><Field label="Email (their user name)" required><Input type="email" value={f.email} onChange={set('email')} /></Field></div>
        <div><Field label="Temporary password (optional)"><Input value={f.password} onChange={set('password')} placeholder="Leave blank to generate" /></Field></div>
        <Button type="submit" appearance="primary">Create account</Button>
      </div>
      <p className="note">Any valid email address works. No verification email is sent.</p>
    </form>
  );
}
