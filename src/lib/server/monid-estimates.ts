import 'server-only';
import type { TableTypeDefinition } from '../types';
import { TABLE_TYPE_ADAPTERS } from '../table-types';
import { estimateMonidCallCost, inspectMonidEndpoint, registeredMonidEndpoint, type MonidInput } from './monid';

export type MonidRunEstimate = { lowUsd: number; highUsd: number; complete: boolean; note: string; operations: Array<{ provider: string; endpoint: string; lowCalls: number; highCalls: number; perCallUsd: number | null }> };

function object(value: unknown): Record<string, unknown> { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
function inspectedPageSize(value: unknown, depth = 0): number | undefined {
	if (depth > 8 || !value || typeof value !== 'object') return undefined;
	if (Array.isArray(value)) { for (const item of value) { const found = inspectedPageSize(item, depth + 1); if (found) return found; } return undefined; }
	const record = value as Record<string, unknown>;
	const properties = object(record.properties);
	for (const [name, propertyValue] of Object.entries(properties)) {
		if (!/^(?:limit|page_?size|num_?results|depth|count|max_?results|num|size)$/i.test(name)) continue;
		const property = object(propertyValue);
		const max = property.maximum ?? property.max ?? property.default;
		if (typeof max === 'number' && Number.isFinite(max) && max > 0) return Math.min(1000, Math.floor(max));
	}
	for (const child of Object.values(record)) { const found = inspectedPageSize(child, depth + 1); if (found) return found; }
	return undefined;
}
function pricedPageSize(notes: string[] | undefined): number | undefined {
	const match = (notes ?? []).join(' ').match(/per page of\s+(\d+)\s+(?:returned\s+)?results?/i);
	return match ? Math.max(1, Number(match[1])) : undefined;
}

function operationPlan(type: TableTypeDefinition, inputs: Record<string, string>) {
	const adapter = TABLE_TYPE_ADAPTERS[type.id];
	if (!adapter) return null;
	let selected = [...adapter.operations];
	if (type.id === 'local-business-search') selected = [inputs.source === 'yelp' ? 'table.yelp.search' : 'table.google.maps'];
	if (type.id === 'software-reviews') selected = inputs.source === 'capterra' ? ['table.capterra.search-software', 'table.capterra.reviews'] : ['table.g2.search-software', 'table.g2.reviews'];
	if (type.id === 'mobile-app-reviews') selected = inputs.storefront === 'google' ? ['table.googleplay.search', 'table.googleplay.reviews'] : ['table.appstore.search', 'table.appstore.reviews'];
	if (type.id === 'mobile-app-search') selected = inputs.storefront === 'google' ? ['table.googleplay.search'] : ['table.appstore.search'];
	if (type.id === 'yelp-reviews') selected = [ ...(inputs['business-url']?.trim() ? [] : ['table.yelp.search']), 'table.yelp.reviews' ];
	if (type.id === 'tripadvisor-reviews') selected = [ ...(inputs['place-id']?.trim() ? [] : ['table.tripadvisor.search']), 'table.tripadvisor.reviews' ];
	if (type.id === 'tripadvisor-places') selected = ['table.tripadvisor.search'];
	if (type.id === 'real-estate-agents') selected = ['table.homes.agents'];
	if (type.id === 'funding-rounds') selected = ['table.fundable.deals'];
	return { adapter, operations: [...new Set(selected)] };
}

function representativeInput(operation: string, target: number, inputs: Record<string, string>, pageSize?: number): MonidInput {
	if (operation === 'company.search') return { body: { query: 'estimate', mode: 'fast' } };
	if (operation === 'people.search') return { body: { query: 'estimate', mode: 'fast' } };
	if (operation === 'web.search') return { body: { query: 'estimate', numResults: Math.min(target, 100) } };
	if (operation === 'table.1688.search') return { body: { query: 'estimate', pageSize: Math.min(target, 60) } };
	if (operation === 'table.yelp.search') return { body: { keyword: 'estimate', location: inputs.location || 'US', limit: Math.min(target, 50) } };
	if (operation === 'table.yelp.reviews') return { body: { url: inputs['business-url'] || 'https://www.yelp.com/biz/example', limit: Math.min(target, 10) } };
	const size = Math.min(target, pageSize ?? target, 1000);
	return { body: { limit: size, depth: size, numResults: size, pageSize: size }, queryParams: { limit: size, depth: size, num: size, pageSize: size } };
}

export async function estimateMonidTableRun(apiKey: string, type: TableTypeDefinition, target: number, inputs: Record<string, string>): Promise<MonidRunEstimate> {
	const plan = operationPlan(type, inputs);
	if (!plan) return { lowUsd: 0, highUsd: 0, complete: false, note: 'This table type has no trusted Monid pricing adapter yet.', operations: [] };
	const calls = await Promise.all(plan.operations.map(async (operation) => {
		const route = registeredMonidEndpoint(operation);
		if (!route) return { provider: 'unknown', endpoint: operation, lowCalls: 0, highCalls: 0, perCallUsd: null, unknown: true };
		try {
			const inspection = await inspectMonidEndpoint(apiKey, route.provider, route.endpoint);
			const pageSize = operation === 'table.1688.search' ? 60
				: operation === 'table.yelp.reviews' ? 10
				: operation === 'table.yelp.search' ? 50
				: operation === 'web.search' ? 100
				: pricedPageSize(inspection.price?.notes) ?? inspectedPageSize(inspection.inputSchema ?? inspection.input);
			const input = representativeInput(operation, target, inputs, pageSize);
			const perCallUsd = estimateMonidCallCost(route.provider, route.endpoint, input, inspection);
			let lowCalls = plan.adapter.pagination === 'none' ? 1 : pageSize ? Math.max(1, Math.ceil(target / pageSize)) : 1;
			let highCalls = plan.adapter.pagination === 'none' ? 1 : pageSize ? lowCalls : Math.min(Math.max(1, target), plan.adapter.maxCalls);
			if (operation === 'table.yelp.search' && type.id === 'yelp-reviews') { lowCalls = highCalls = 1; }
			if (operation === 'table.yelp.reviews' && type.id === 'yelp-reviews') lowCalls = highCalls = Math.ceil(target / 10);
			const callsCap = Math.max(1, Math.min(plan.adapter.maxCalls, type.pagination.maxCalls));
			lowCalls = Math.min(callsCap, lowCalls); highCalls = Math.min(callsCap, Math.max(lowCalls, highCalls));
			return { provider: route.provider, endpoint: route.endpoint, lowCalls, highCalls, perCallUsd, unknown: perCallUsd === null };
		} catch {
			return { provider: route.provider, endpoint: route.endpoint, lowCalls: 1, highCalls: 1, perCallUsd: null, unknown: true };
		}
	}));
	const complete = calls.every((call) => !call.unknown);
	return {
		lowUsd: calls.reduce((total, call) => total + (call.perCallUsd ?? 0) * call.lowCalls, 0),
		highUsd: calls.reduce((total, call) => total + (call.perCallUsd ?? 0) * call.highCalls, 0),
		complete,
		note: complete ? 'Estimate uses current Monid endpoint pricing and bounded page counts. Actual billing can vary with results and provider billing.' : 'Monid could not provide a reliable price for every operation in this run. The monthly cap will block an operation whose maximum cost cannot be estimated.',
		operations: calls.map(({ provider, endpoint, lowCalls, highCalls, perCallUsd }) => ({ provider, endpoint, lowCalls, highCalls, perCallUsd })),
	};
}
