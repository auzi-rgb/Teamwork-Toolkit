'use client';
import { Switch } from '@fluentui/react-components';
import { useState } from 'react';
import { AdminOnly } from '@/components/Shell';
import { Async } from '@/components/ui';
import { api, useAction, useAdminSettings } from '@/lib/api';

export default function AdminSettingsPage() {
  return <AdminOnly><SettingsView /></AdminOnly>;
}

function SettingsView() {
  const q = useAdminSettings();
  const [error, setError] = useState('');
  const save = useAction((p: { supervisorSignup: boolean }) => { setError(''); return api('/admin/settings', p).catch((e) => setError((e as Error).message)); });

  return (
    <Async q={q}>{(s) => (
      <>
        <h1>Site settings</h1>
        <p className="muted">These apply to the whole site. Each supervisor still manages their own team's settings.</p>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Signing up</h2>
          <Switch checked={s.supervisorSignup} onChange={(_, d) => save.mutate({ supervisorSignup: d.checked })}
            label="Let anyone create their own supervisor account from the login page" />
          <div className="note" style={{ marginLeft: 8 }}>
            Turn this off so that only you can create supervisors (on the People page). People can still join an existing team with its invite code.
            Accounts that already exist are not affected.
          </div>
          {error && <div className="error" role="alert">{error}</div>}
        </div>
      </>
    )}</Async>
  );
}
