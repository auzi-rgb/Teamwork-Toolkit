'use client';
import { Button, Field, Input, Select } from '@fluentui/react-components';
import { useState, type FormEvent } from 'react';
import { AdminOnly, useUser } from '@/components/Shell';
import { Async, fmtWhen } from '@/components/ui';
import { api, useAction, useAdminUsers, type AdminUser } from '@/lib/api';

type Notice = { who: string; pw: string; verb: string } | null;
const ROLE_LABEL: Record<string, string> = { admin: 'Administrator', manager: 'Supervisor', member: 'Standard user' };

export default function AdminUsersPage() {
  return <AdminOnly><UsersView /></AdminOnly>;
}

function UsersView() {
  const me = useUser();
  const data = useAdminUsers();
  const [notice, setNotice] = useState<Notice>(null);
  const [error, setError] = useState('');
  const run = <V,>(fn: (v: V) => Promise<unknown>) => (v: V) => { setError(''); return fn(v).catch((e) => setError((e as Error).message)); };
  const create = useAction(run(async (p: Record<string, unknown>) => {
    const out = await api<{ user: { name: string }; password: string }>('/admin/users', p);
    setNotice({ who: out.user.name, pw: out.password, verb: 'Account created' });
  }));
  const reset = useAction(run(async (u: AdminUser) => {
    const out = await api<{ password: string }>(`/admin/users/${u.id}/reset`, {});
    setNotice({ who: u.name, pw: out.password, verb: 'Password reset' });
  }));

  return (
    <Async q={data}>{({ users, teams }) => (
      <>
        <h1>People</h1>
        <p className="muted">Create supervisors and standard users, and reset passwords. Everyone you create must choose a new password at first sign-in.</p>
        {notice && (
          <div className="card" style={{ borderColor: 'var(--brand)' }}>
            <b>{notice.verb} for {notice.who}</b>
            <p>Give them this temporary password. It is shown only once. They sign in with their email and will be asked to choose a new password.</p>
            <div className="pw">{notice.pw}</div>
          </div>)}
        {error && <div className="error" role="alert">{error}</div>}

        <CreateForm teams={teams} onCreate={(p) => create.mutateAsync(p)} />

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Everyone on the site</h2>
          <div className="scroll"><table>
            <thead><tr><th>Person</th><th>Role</th><th>Team</th><th>Last sign-in</th><th /></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}>
                <td>{u.id === me.id ? `${u.name} (you)` : u.name}<div className="note">{u.email}{u.mustChange ? ' · has not chosen a password yet' : ''}</div></td>
                <td>{ROLE_LABEL[u.role] ?? u.role}</td>
                <td>{u.team || '-'}</td>
                <td>{fmtWhen(u.lastLogin)}</td>
                <td>{u.id !== me.id && (
                  <Button appearance="outline" onClick={() => { if (confirm(`Reset the password for ${u.name}? They will be signed out and must choose a new one.`)) reset.mutate(u); }}>Reset password</Button>)}</td>
              </tr>))}</tbody>
          </table></div>
        </div>
      </>
    )}</Async>
  );
}

function CreateForm({ teams, onCreate }: { teams: { id: number; name: string }[]; onCreate: (p: Record<string, unknown>) => Promise<unknown> }) {
  const [role, setRole] = useState<'manager' | 'member'>('manager');
  const [f, setF] = useState({ name: '', email: '', password: '', teamName: '', teamId: '' });
  const set = (k: keyof typeof f) => (_: unknown, d: { value: string }) => setF((p) => ({ ...p, [k]: d.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    await onCreate({ ...f, role, teamId: f.teamId ? Number(f.teamId) : undefined });
    setF({ name: '', email: '', password: '', teamName: '', teamId: '' });
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Create an account</h2>
      <div className="tabs">
        <Button type="button" appearance={role === 'manager' ? 'primary' : 'outline'} onClick={() => setRole('manager')}>Supervisor</Button>
        <Button type="button" appearance={role === 'member' ? 'primary' : 'outline'} onClick={() => setRole('member')}>Standard user</Button>
      </div>
      <p className="note">
        {role === 'manager'
          ? 'A supervisor gets a new team. They can rename it, invite their own people, and see what each person is working on.'
          : 'A standard user joins an existing team. They take the class and their own assessments, and can change their own password.'}
      </p>
      <form onSubmit={submit}>
        <Field label="Name" required><Input value={f.name} onChange={set('name')} autoComplete="off" /></Field>
        <Field label="Email (this is their user name)" required><Input type="email" value={f.email} onChange={set('email')} autoComplete="off" /></Field>
        {role === 'manager'
          ? <Field label="Team name" required><Input value={f.teamName} onChange={set('teamName')} /></Field>
          : <Field label="Team" required>
            <Select value={f.teamId} onChange={(_, d) => setF((p) => ({ ...p, teamId: d.value }))}>
              <option value="">{teams.length ? 'Choose a team' : 'No teams yet: create a supervisor first'}</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>}
        <Field label="Temporary password (leave blank to make one)"><Input value={f.password} onChange={set('password')} autoComplete="off" /></Field>
        <p style={{ marginTop: 12 }}><Button type="submit" appearance="primary">Create account</Button></p>
      </form>
    </div>
  );
}
