import { listDocs } from '@server/content';
import { route } from '@server/http';
import { requireAdmin } from '@server/session';

export const GET = route(async () => { await requireAdmin(); return { docs: await listDocs() }; });
