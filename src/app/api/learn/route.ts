import { BOOKS, MODULES } from '@shared/content';
import { route } from '@server/http';
import { doneModules, gateFor } from '@server/learning';
import { requireUser } from '@server/session';

export const GET = route(async () => {
  const user = await requireUser();
  const done = await doneModules(user.id);
  const gate = await gateFor(user);
  return {
    gate, books: BOOKS,
    modules: MODULES.map((m) => (gate.locked && m.kind === 'exercise'
      ? { ...m, sections: [], locked: true, completed: false }
      : { ...m, completed: done.has(m.id) })),
  };
});
