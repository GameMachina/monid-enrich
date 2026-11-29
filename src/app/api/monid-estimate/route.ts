import { z } from 'zod';
import { WorkspaceError } from '@/lib/workspace';
import { apiRoute, readJson } from '@/lib/server/api-route';
import { browserAccess } from '@/lib/server/provider-access';
import { estimateMonidTableRun } from '@/lib/server/monid-estimates';
import { monidSpendSnapshot } from '@/lib/server/monid-spend-control';
import { TableTypeStore } from '@/lib/server/table-type-store';
import { MAX_POPULATE_LIMIT } from '@/lib/populate-limit';

const EstimateRequest = z.strictObject({
	tableTypeId: z.string().trim().min(1).max(100),
	target: z.number().int().min(1).max(MAX_POPULATE_LIMIT),
	inputs: z.record(z.string(), z.string().max(1000)).default({}),
});

export const POST = apiRoute('monid-estimate.post', async ({ account, database, request }) => {
	const parsed = EstimateRequest.safeParse(await readJson(request));
	if (!parsed.success) throw new WorkspaceError(parsed.error.issues[0]?.message ?? 'Invalid estimate request.', 400);
	const access = await browserAccess(request);
	if (access instanceof Response) return access;
	const type = (await new TableTypeStore(database).listRunnablePublished()).find((candidate) => candidate.id === parsed.data.tableTypeId);
	if (!type) throw new WorkspaceError('This table type is not available for search.', 404);
	const key = access.key('monid');
	if (!key) throw new WorkspaceError('Connect Monid in Configuration to estimate this search.', 401);
	const [estimate, spend] = await Promise.all([
		estimateMonidTableRun(key, type, parsed.data.target, parsed.data.inputs),
		monidSpendSnapshot(account),
	]);
	return { ...estimate, capUsd: spend.capUsd, spentUsd: spend.spentUsd, reservedUsd: spend.reservedUsd, remainingUsd: spend.remainingUsd };
});
