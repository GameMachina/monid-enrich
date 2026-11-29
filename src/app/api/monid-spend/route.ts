import { apiRoute } from '@/lib/server/api-route';
import { monidSpendSnapshot } from '@/lib/server/monid-spend-control';

export const GET = apiRoute('monid-spend.get', async ({ account }) => monidSpendSnapshot(account));
