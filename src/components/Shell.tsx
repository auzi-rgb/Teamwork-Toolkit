'use client';
import { Button } from '@fluentui/react-components';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { api, useMe, type Me } from '@/lib/api';

const UserContext = createContext<Me | null>(null);
/** The signed-in person. Only valid below <Shell>, which sends signed-out visitors to /login. */
export const useUser = () => useContext(UserContext)!;

const SUPERVISOR_LINKS = [['/', 'Home'], ['/overview', 'Overview'], ['/learn', 'Learn'], ['/assess', 'Assessments'], ['/team', 'My team'], ['/agenda', 'Build agenda'], ['/settings', 'Settings']];
const MEMBER_LINKS = [['/overview', 'Overview'], ['/', 'Home'], ['/learn', 'Class'], ['/results', 'My results']];

export function Shell({ children }: { children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const user = me.data?.user ?? null;

  useEffect(() => {
    if (me.isSuccess && !user) router.replace('/login');
    else if (user?.mustChange && pathname !== '/account') router.replace('/account');
  }, [me.isSuccess, user, pathname, router]);

  if (!user) return <p className="muted wrap" role="status">Loading…</p>;
  // A temporary password has to be replaced before anything else; show the form without the menu.
  if (user.mustChange) return <UserContext.Provider value={user}><div className="wrap auth">{children}</div></UserContext.Provider>;

  const sup = user.role === 'manager';
  const links = sup ? SUPERVISOR_LINKS : MEMBER_LINKS;
  const on = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/'));

  return (
    <UserContext.Provider value={user}>
      <div className="layout">
        <aside className="side">
          <Link className="brand" href={sup ? '/' : '/overview'}><small>Attributes of a Team</small>TEAMWORK</Link>
          <div className="who">{user.name}<br />{sup ? `Supervisor, ${user.team}` : `Team: ${user.team}`}</div>
          <nav aria-label="Main">
            {links.map(([href, label]) => <Link key={href} href={href} className={on(href) ? 'on' : ''}>{label}</Link>)}
          </nav>
          <div className="spacer" />
          <nav><Link href="/account" className={on('/account') ? 'on' : ''}>Change password</Link></nav>
          <div className="signout">
            <Button appearance="outline" onClick={async () => { await api('/logout', {}); qc.clear(); router.replace('/login'); }}>Sign out</Button>
          </div>
        </aside>
        <main className="content"><div className="wrap">{children}</div></main>
      </div>
    </UserContext.Provider>
  );
}

/** Wraps supervisor-only pages. The API refuses non-supervisors too; this just avoids showing them an error. */
export function ManagerOnly({ children }: { children: ReactNode }) {
  const user = useUser();
  const router = useRouter();
  useEffect(() => { if (user.role !== 'manager') router.replace('/'); }, [user.role, router]);
  return user.role === 'manager' ? <>{children}</> : null;
}
