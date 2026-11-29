import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Account } from '../auth-identity';
import { organizationPreferencesSchema } from '../organization-settings';
import { WorkspaceError } from '../workspace';
import { withDatabase, type Sql } from './database';

export type MonidSpendSnapshot = { capUsd: number; spentUsd: number; reservedUsd: number; remainingUsd: number | null; monthStart: number };
const monthStart = (now = new Date()) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
const dollars = (value: unknown) => {
	const parsed = typeof value === 'number' ? value : Number(value ?? 0);
	return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
};

async function readCurrent(sql: Sql, workspace: string, from: number) {
	const settings = (await sql.query('SELECT preferences FROM enrichable.organization_settings WHERE workspace_id=$1', [workspace])).rows[0];
	const preferences = organizationPreferencesSchema.parse(settings?.preferences ?? {});
	const usage = (await sql.query('SELECT COALESCE(SUM(cost_usd),0) AS spent FROM enrichable.monid_runs WHERE workspace_id=$1 AND created_at >= $2', [workspace, from])).rows[0];
	const holds = (await sql.query("SELECT COALESCE(SUM(reserved_usd),0) AS reserved FROM enrichable.monid_spend_reservations WHERE workspace_id=$1 AND created_at >= $2 AND status IN ('held','uncertain')", [workspace, from])).rows[0];
	const spentUsd = dollars(usage?.spent), reservedUsd = dollars(holds?.reserved), capUsd = preferences.monthlyMonidSpendCapUsd;
	return { capUsd, spentUsd, reservedUsd, remainingUsd: capUsd > 0 ? Math.max(0, capUsd - spentUsd - reservedUsd) : null, monthStart: from };
}

export async function monidSpendSnapshot(actor: Account): Promise<MonidSpendSnapshot> {
	const from = monthStart();
	return withDatabase((database) => database.transaction((sql: Sql, workspace: string) => readCurrent(sql, workspace, from), { workspace: actor, readOnly: true }));
}

/** Atomically hold the inspected upper-bound cost while serializing against the workspace row lock. */
export async function reserveMonidSpend(actor: Account, estimateUsd: number | null): Promise<string | null> {
	const now = Date.now(), from = monthStart(), id = randomUUID();
	return withDatabase((database) => database.transaction(async (sql, workspace) => {
		const snapshot = await readCurrent(sql, workspace, from);
		if (snapshot.capUsd <= 0) return null;
		if (estimateUsd === null || !Number.isFinite(estimateUsd)) throw new WorkspaceError('Monid did not provide a reliable current price for this operation. It was not started. Disable the monthly spend cap in Configuration only if you want to run without this guard.', 402);
		const heldUsd = Math.ceil(Math.max(0, estimateUsd) * 1_000_000) / 1_000_000;
		if (snapshot.spentUsd + snapshot.reservedUsd + heldUsd > snapshot.capUsd + 0.0000001) {
			const available = Math.max(0, snapshot.capUsd - snapshot.spentUsd - snapshot.reservedUsd);
			throw new WorkspaceError(`This Monid request is estimated at up to $${heldUsd.toFixed(4)}, but only $${available.toFixed(2)} remains under this organization’s $${snapshot.capUsd.toFixed(2)} monthly spend cap.`, 402);
		}
		await sql.query("INSERT INTO enrichable.monid_spend_reservations (id,workspace_id,reserved_usd,status,created_at,updated_at) VALUES ($1,$2,$3,'held',$4,$4)", [id, workspace, heldUsd, now]);
		await sql.query('DELETE FROM enrichable.monid_spend_reservations WHERE workspace_id=$1 AND created_at < $2 AND status IN (\'settled\',\'released\')', [workspace, from - 90 * 86_400_000]);
		return id;
	}, { workspace: actor }));
}

export async function finishMonidSpend(actor: Account | undefined, reservationId: string | null, outcome: { actualUsd?: number; runId?: string; uncertain?: boolean }) {
	if (!actor || !reservationId) return;
	const status = outcome.uncertain ? 'uncertain' : outcome.actualUsd === undefined ? 'uncertain' : 'settled';
	await withDatabase((database) => database.transaction(async (sql, workspace) => {
		await sql.query('UPDATE enrichable.monid_spend_reservations SET status=$3,actual_usd=$4,run_id=COALESCE($5,run_id),updated_at=$6 WHERE workspace_id=$1 AND id=$2 AND status IN (\'held\',\'uncertain\')', [workspace, reservationId, status, outcome.actualUsd ?? null, outcome.runId ?? null, Date.now()]);
	}, { workspace: actor }));
}

export async function releaseMonidSpend(actor: Account | undefined, reservationId: string | null, runId?: string) {
	if (!actor || !reservationId) return;
	await withDatabase((database) => database.transaction(async (sql, workspace) => {
		await sql.query("UPDATE enrichable.monid_spend_reservations SET status='released',run_id=COALESCE($3,run_id),updated_at=$4 WHERE workspace_id=$1 AND id=$2 AND status IN ('held','uncertain')", [workspace, reservationId, runId ?? null, Date.now()]);
	}, { workspace: actor }));
}

export const monidSpendMonthStart = monthStart;
