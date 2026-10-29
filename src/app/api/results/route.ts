import { route } from '@server/http';
import { ownResults } from '@server/results';
import { requireUser } from '@server/session';

export const GET = route(async () => ownResults((await requireUser()).id));
