import { route } from '@server/http';
import { teamReport } from '@server/results';
import { requireManager } from '@server/session';

export const GET = route(async () => teamReport(await requireManager()));
