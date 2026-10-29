import { route } from '@server/http';
import { memberList } from '@server/results';
import { requireManager } from '@server/session';

export const GET = route(async () => ({ members: await memberList(await requireManager()) }));
