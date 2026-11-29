import 'server-only';
import { createHash } from 'node:crypto';
import type { Account } from '../auth-identity';
import type { Spend } from './enrich-failure';
import { withDatabase } from './database';
import { finishMonidSpend, monidSpendSnapshot, releaseMonidSpend, reserveMonidSpend } from './monid-spend-control';

const API = 'https://api.monid.ai/v1';
const TERMINAL = new Set(['COMPLETED', 'FAILED', 'BLOCKED', 'TIMED_OUT', 'STOPPED']);

export type MonidInput = { body?: Record<string, unknown>; queryParams?: Record<string, unknown>; pathParams?: Record<string, unknown> };
type JsonInput = Record<string, unknown>;
type CompanySearchBody = { query: string; mode?: 'fast' | 'ultra'; filters?: { countries?: string[]; employees_min?: number; employees_max?: number }; cursor?: string } & JsonInput;
type PeopleSearchBody = { query: string; mode?: 'fast' | 'ultra'; filters?: { countries?: string[]; years_of_experience_min?: number; years_of_experience_max?: number }; cursor?: string } & JsonInput;
type PeopleEnrichBody = {
	social_urls?: string[];
	name?: { first: string; last: string };
	email?: string;
	company?: { name?: string; domain?: string };
	education?: Array<{ institution?: { name?: string; domain?: string }; degree?: string; field_of_study?: string; graduation_year?: number }>;
	location?: { city?: string; region?: string; country?: string };
	timeoutMS?: number;
} & JsonInput;
type WebSearchBody = {
	query: string;
	numResults?: number;
	includeDomains?: string[];
	excludeDomains?: string[];
	freshness?: 'last_24_hours' | 'last_week' | 'last_month' | 'last_year';
	country?: string;
	languages?: 'all' | string[];
	descriptionMaxCharacters?: number;
	queryFanout?: boolean;
	markdownOptions?: JsonInput;
	timeoutMS?: number;
} & JsonInput;
type WebScrapeBody = {
	url: string;
	formats: JsonInput;
	markdownParams?: JsonInput;
	screenshotParams?: JsonInput;
	imageParams?: JsonInput;
	parseParams?: JsonInput;
	highlightsParams?: JsonInput;
	jsonParams?: JsonInput;
	productParams?: JsonInput;
	sharedParams?: JsonInput;
	maxAgeMs?: number;
	timeoutOpts?: { milliseconds: number; behavior?: 'fail' | 'return-partial' };
} & JsonInput;
type WebUrlsQuery = {
	domain: string;
	includeSubdomains?: boolean;
	maxLinks?: number;
	sitemapUrl?: string;
	urlRegex?: string;
	excludeUrlRegex?: string;
	search?: string;
	timeoutMS?: number;
} & JsonInput;
type BrandLookup = { domain: string } | { name: string } | { ticker: string } | { email: string } | { direct_url: string };

/** Operations allowed by this app, each tied to a catalog-inspected Monid endpoint and input placement. */
export interface MonidOperationInputs {
	'company.search': { body: CompanySearchBody };
	'company.brand': { queryParams: BrandLookup & JsonInput };
	'people.search': { body: PeopleSearchBody };
	'people.enrich': { body: PeopleEnrichBody };
	'people.mobilePhone': { body: { 'Social Profile URL': string; 'Full Name': string; 'Company Name': string; 'Company Domain'?: string; 'Work Email'?: string; 'Personal Email'?: string } };
	'people.mobilePhone.leadmagic': { body: { profileUrl?: string; workEmail?: string; personalEmail?: string; email?: string; route?: 'leadmagic' } };
	'web.search': { body: WebSearchBody };
	'web.scrape': { body: WebScrapeBody };
	'web.urls': { queryParams: WebUrlsQuery };
	'email.find': { queryParams: JsonInput & { domain: string; full_name?: string; first_name?: string; last_name?: string; linkedin_handle?: string; max_duration?: number } };
	'email.verify': { body: JsonInput & { email: string } };
	'table.1688.search': { body: JsonInput & { query: string; beginPage: number; pageSize: number; language: 'en'; currency: 'USD' } };
	'table.channel3.search': { body: JsonInput & { query: string; limit: number; page_token?: string } };
	'table.shopify.products': { queryParams: JsonInput & { store: string; page: number; limit: number } };
	'table.yelp.search': { body: JsonInput & { keyword: string; location: string; limit: number } };
	'table.yelp.reviews': { body: JsonInput & { url: string; limit: number; page_token?: string } };
	'table.tripadvisor.search': { queryParams: JsonInput & { q: string; num: number; start: number } };
	'table.tripadvisor.reviews': { queryParams: JsonInput & { place_id: string; num: number; start: number } };
	'table.idealist.organizations': { queryParams: JsonInput & { q: string; page: number; location?: string; org_type?: string } };
	'table.wellfound.jobs': { queryParams: JsonInput & { role: string; location?: string; page: number } };
	'table.google.maps': { body: JsonInput & { keyword: string; depth: number; location_name?: string; location_code?: number; location_coordinate?: string; language_name?: string; language_code?: string } };
	'table.greenhouse.jobs': { queryParams: JsonInput & { board: string; q?: string; location?: string; page: number; limit: number; include_content: boolean } };
	'table.lever.jobs': { queryParams: JsonInput & { company: string; skip: number; limit: number } };
	'table.homes.agents': { queryParams: JsonInput & { location: string; page: number } };
	'table.googleplay.search': { body: JsonInput & { keyword: string; depth: number; location_name?: string; language_name?: string } };
	'table.appstore.search': { queryParams: JsonInput & { term: string; country: string; num: number; device: 'mobile' } };
	'table.googleplay.reviews': { body: JsonInput & { app_id: string; depth: number; location_name: string; language_name: string; sort_by: string } };
	'table.appstore.reviews': { queryParams: JsonInput & { product_id: string; country: string; sort: 'mostrecent' | 'mosthelpful'; page: number } };
	'table.fundable.companies': { body: JsonInput & { company: { search_query: string; min_relevance?: number }; page: number; page_size: number; sort_by: string } };
	'table.fundable.investors': { body: JsonInput & { company_investments: { search_query: string; min_relevance?: number }; page: number; page_size: number; sort_by: string } };
	'table.fundable.investor-deals': { queryParams: JsonInput & { domain: string; page: number; page_size: number } };
	'table.zillow.sale': { queryParams: JsonInput & { location: string; page: number } };
	'table.zillow.rent': { queryParams: JsonInput & { location: string; page: number } };
	'table.zillow.agents': { queryParams: JsonInput & { location: string; page: number } };
	'table.fundmomentum.funds': { queryParams: JsonInput & { stage?: string; country?: string; industry?: string; limit: number; offset: number } };
	'table.fundable.deals': { body: JsonInput & { page: number; page_size: number; sort_by?: string } };
	'table.thomasnet.search': { body: JsonInput & { keyword: string; limit: number } };
	'table.tendata.importers': { body: JsonInput & { pageNo: number; pageSize: number; catalog: 'imports' | 'exports'; startDate: string; endDate: string; productDesc: string; hsCode?: string; countryOfOriginCode?: string; countryOfDestinationCode?: string; filterBlankFields?: Array<'importer' | 'exporter'>; filterLogisticFields?: Array<'importer' | 'exporter'> } };
	'table.tendata.exporters': { body: JsonInput & { pageNo: number; pageSize: number; catalog: 'imports' | 'exports'; startDate: string; endDate: string; productDesc: string; hsCode?: string; countryOfOriginCode?: string; countryOfDestinationCode?: string; filterBlankFields?: Array<'importer' | 'exporter'>; filterLogisticFields?: Array<'importer' | 'exporter'> } };
	'table.tendata.hs-code': { body: JsonInput & { pageNo: number; pageSize: number; catalog: 'imports' | 'exports'; startDate: string; endDate: string; productDesc: string; countryOfOriginCode?: string; countryOfDestinationCode?: string } };
	'table.tiktok.search': { body: JsonInput & { keyword: string } };
	'table.g2.search-software': { queryParams: JsonInput & { query: string } };
	'table.g2.reviews': { queryParams: JsonInput & { slug: string; page: number } };
	'table.capterra.search-software': { queryParams: JsonInput & { query: string } };
	'table.capterra.reviews': { queryParams: JsonInput & { product_id: string; product_name: string; page: number } };
	'table.amazon.products': { body: JsonInput & { keyword: string; depth: number; max_crawl_pages: number; location_name: string; language_name: string } };
	'table.amazon.sellers': { body: JsonInput & { asin: string; location_name: string; language_name: string } };
}
export type MonidOperationName = keyof MonidOperationInputs;
const MONID_OPERATIONS = {
	'company.search': { provider: 'context.dev', endpoint: '/company/search' },
	'company.brand': { provider: 'context.dev', endpoint: '/brand/retrieve' },
	'people.search': { provider: 'context.dev', endpoint: '/people/search' },
	'people.enrich': { provider: 'context.dev', endpoint: '/people/enrich' },
	'people.mobilePhone': { provider: 'clay', endpoint: '/enrichment/mobile-phone' },
	'people.mobilePhone.leadmagic': { provider: 'anyapi', endpoint: '/mobile_phone.leadmagic' },
	'web.search': { provider: 'context.dev', endpoint: '/web/search' },
	'web.scrape': { provider: 'context.dev', endpoint: '/web/scrape' },
	'web.urls': { provider: 'context.dev', endpoint: '/web/urls' },
	'email.find': { provider: 'hunterio', endpoint: '/email-finder' },
	'email.verify': { provider: 'anyapi', endpoint: '/email.verify' },
	'table.1688.search': { provider: 'mrscraper', endpoint: '/promo/1688/category' },
	'table.channel3.search': { provider: 'channel3', endpoint: '/v1/search' },
	'table.shopify.products': { provider: 'litescrape', endpoint: '/shopify/products' },
	'table.yelp.search': { provider: 'everyinfra', endpoint: '/yelp/search' },
	'table.yelp.reviews': { provider: 'everyinfra', endpoint: '/yelp/reviews' },
	'table.tripadvisor.search': { provider: 'litescrape', endpoint: '/tripadvisor/search' },
	'table.tripadvisor.reviews': { provider: 'litescrape', endpoint: '/tripadvisor/reviews' },
	'table.idealist.organizations': { provider: 'idealist', endpoint: '/search_organizations' },
	'table.wellfound.jobs': { provider: 'wellfound', endpoint: '/search_jobs' },
	'table.google.maps': { provider: 'dataforseo', endpoint: '/serp/google-maps' },
	'table.greenhouse.jobs': { provider: 'litescrape', endpoint: '/greenhouse/jobs' },
	'table.lever.jobs': { provider: 'litescrape', endpoint: '/lever/jobs' },
	'table.homes.agents': { provider: 'homes.com', endpoint: '/search_agents' },
	'table.googleplay.search': { provider: 'dataforseo', endpoint: '/google-play/search' },
	'table.appstore.search': { provider: 'litescrape', endpoint: '/app-store/search' },
	'table.googleplay.reviews': { provider: 'dataforseo', endpoint: '/google-play/app-reviews' },
	'table.appstore.reviews': { provider: 'litescrape', endpoint: '/app-store/reviews' },
	'table.fundable.deals': { provider: 'fundable', endpoint: '/deals' },
	'table.fundable.companies': { provider: 'fundable', endpoint: '/companies' },
	'table.fundable.investors': { provider: 'fundable', endpoint: '/investors' },
	'table.fundable.investor-deals': { provider: 'fundable', endpoint: '/investor/deals' },
	'table.zillow.sale': { provider: 'zillow', endpoint: '/search_homes_for_sale' },
	'table.zillow.rent': { provider: 'zillow', endpoint: '/search_homes_for_rent' },
	'table.zillow.agents': { provider: 'zillow', endpoint: '/search_agents' },
	'table.fundmomentum.funds': { provider: 'fundmomentum', endpoint: '/funds' },
	'table.thomasnet.search': { provider: 'everyinfra', endpoint: '/thomasnet/search' },
	'table.tendata.importers': { provider: 'tendata', endpoint: '/v2/trade/importers' },
	'table.tendata.exporters': { provider: 'tendata', endpoint: '/v2/trade/exporters' },
	'table.tendata.hs-code': { provider: 'tendata', endpoint: '/v2/trade/hs-code' },
	'table.tiktok.search': { provider: 'everyinfra', endpoint: '/tiktok/user_search' },
	'table.g2.search-software': { provider: 'g2', endpoint: '/search_software' },
	'table.g2.reviews': { provider: 'g2', endpoint: '/get_product_reviews' },
	'table.capterra.search-software': { provider: 'capterra', endpoint: '/search_software' },
	'table.capterra.reviews': { provider: 'capterra', endpoint: '/get_product_reviews' },
	'table.amazon.products': { provider: 'dataforseo', endpoint: '/amazon/products' },
	'table.amazon.sellers': { provider: 'dataforseo', endpoint: '/amazon/sellers' },
} as const satisfies Record<MonidOperationName, { provider: string; endpoint: string }>;
/** The operation names admins may assign to a draft definition. Endpoint paths remain private and code-owned. */
export function registeredMonidOperations(): MonidOperationName[] { return Object.keys(MONID_OPERATIONS) as MonidOperationName[]; }
export function registeredMonidEndpoint(operation: string) { return Object.hasOwn(MONID_OPERATIONS, operation) ? MONID_OPERATIONS[operation as MonidOperationName] : null; }
export type MonidEndpointPrice = { type?: string; amount?: number | { value?: number; currency?: string }; flatFee?: number | { value?: number; currency?: string } | null; per?: number; unit?: string; currency?: string; notes?: string[] };
export type MonidEndpointInspection = { provider?: string; endpoint?: string; description?: string; summary?: string | null; price?: MonidEndpointPrice; inputSchema?: unknown; input?: unknown; [key: string]: unknown };
export interface MonidRun {
	runId: string;
	provider: string;
	endpoint: string;
	status: string;
	output?: unknown;
	providerResponse?: { httpStatus?: number; error?: unknown };
	price?: { type?: string; amount?: number; currency?: string };
	cost?: { value?: number; currency?: string };
	billedUnits?: number;
	resultCount?: number | null;
	createdAt?: string;
	completedAt?: string;
	[key: string]: unknown;
}

export class MonidError extends Error {
	constructor(message: string, readonly status?: number, readonly runId?: string, readonly uncertain = false, readonly detail?: unknown) { super(message); this.name = 'MonidError'; }
}

export function runMonidOperation<K extends MonidOperationName>(apiKey: string, operation: K, input: MonidOperationInputs[K], options: { signal?: AbortSignal; spend?: Spend; actor?: Account; timeoutMs?: number } = {}) {
	const endpoint = MONID_OPERATIONS[operation];
	return runMonid(apiKey, endpoint.provider, endpoint.endpoint, input, options);
}

/** Typed request contracts for provider routes inspected in Monid's live catalog. */
export interface MonidWaterfallInputs {
	'email.quickenrich': { body: { linkedinUrl?: string; companyDomain?: string; firstName?: string; lastName?: string } };
	'email.hunter': { queryParams: { domain: string; company?: string; full_name?: string; first_name?: string; last_name?: string; linkedin_handle?: string; max_duration?: number } };
	'email.apollo': { queryParams: { name?: string; first_name?: string; last_name?: string; domain?: string; organization_name?: string; linkedin_url?: string } };
	'email.prospeo': { body: { linkedinUrl?: string; fullName?: string; firstName?: string; lastName?: string; companyWebsite?: string; companyName?: string; onlyVerifiedEmail?: boolean } };
	'email.contactout': { queryParams: { profile: string; email_type?: 'work' | 'none' } };
	'phone.leadmagic': { body: { profileUrl?: string; workEmail?: string; personalEmail?: string; email?: string } };
	'phone.clay': { body: { 'Social Profile URL': string; 'Full Name': string; 'Company Name': string; 'Company Domain'?: string; 'Work Email'?: string; 'Personal Email'?: string } };
	'phone.aiArk': { body: { linkedinUrl?: string; domain?: string; fullName?: string } };
	'phone.reverseContact': { body: { url?: string; fullName?: string; firstName?: string; lastName?: string; companyDomain?: string } };
	'phone.prospeo': { body: { linkedinUrl?: string; email?: string; fullName?: string; firstName?: string; lastName?: string; companyWebsite?: string; companyName?: string; enrichMobile: true } };
	'social.linkedin.apify': { body: { profileScraperMode: 'Short'; firstName: string; lastName: string; strictSearch: true; maxPages: 1; maxItems: 5 } };
	'social.linkedin.ploid': { body: { filters: { keywords: string; currentCompany?: string }; limit: number } };
	'social.linkedin.anyapi': { body: { query: string } };
	'social.instagram.anyapi': { body: { query: string } };
	'social.instagram.tikhub': { queryParams: { query: string; select: 'users' } };
	'social.facebook.litescrape': { queryParams: { query: string; limit: number } };
	'social.x.anyapi': { body: { query: string } };
	'social.tiktok.anyapi': { body: { query: string } };
	'social.tiktok.tikhub': { queryParams: { keyword: string } };
	'social.youtube.tikhub': { queryParams: { keyword: string; need_format: true } };
	'social.youtube.litescrape': { queryParams: { q: string; type: 'channel' } };
}
type MonidWaterfallName = keyof MonidWaterfallInputs;
const MONID_WATERFALL_ROUTES = {
	'email.quickenrich': { provider: 'anyapi', endpoint: '/email_finding.quickenrich' },
	'email.hunter': { provider: 'hunterio', endpoint: '/email-finder' },
	'email.apollo': { provider: 'apollo', endpoint: '/people/match' },
	'email.prospeo': { provider: 'anyapi', endpoint: '/person_enrichment.prospeo' },
	'email.contactout': { provider: 'contactout', endpoint: '/v1/people/linkedin/work-email' },
	'phone.leadmagic': { provider: 'anyapi', endpoint: '/mobile_phone.leadmagic' },
	'phone.clay': { provider: 'clay', endpoint: '/enrichment/mobile-phone' },
	'phone.aiArk': { provider: 'anyapi', endpoint: '/mobile_phone.ai_ark' },
	'phone.reverseContact': { provider: 'reversecontact', endpoint: '/v2/contact/phone' },
	'phone.prospeo': { provider: 'anyapi', endpoint: '/person_enrichment.prospeo' },
	'social.linkedin.apify': { provider: 'apify', endpoint: '/harvestapi/linkedin-profile-search-by-name' },
	'social.linkedin.ploid': { provider: 'ploid', endpoint: '/linkedin/search' },
	'social.linkedin.anyapi': { provider: 'anyapi', endpoint: '/linkedin.search_profiles_thin' },
	'social.instagram.anyapi': { provider: 'anyapi', endpoint: '/instagram.search_profiles' },
	'social.instagram.tikhub': { provider: 'tikhub', endpoint: '/api/v1/instagram/v1/fetch_search' },
	'social.facebook.litescrape': { provider: 'litescrape', endpoint: '/facebook/search-profiles' },
	'social.x.anyapi': { provider: 'anyapi', endpoint: '/twitter.search_users' },
	'social.tiktok.anyapi': { provider: 'anyapi', endpoint: '/tiktok.search_users' },
	'social.tiktok.tikhub': { provider: 'tikhub', endpoint: '/api/v1/tiktok/web/fetch_search_user' },
	'social.youtube.tikhub': { provider: 'tikhub', endpoint: '/api/v1/youtube/web_v2/search_channels' },
	'social.youtube.litescrape': { provider: 'litescrape', endpoint: '/youtube/search' },
} as const satisfies Record<MonidWaterfallName, { provider: string; endpoint: string }>;

/** Routes a typed waterfall operation through Monid's authenticated run and polling layer. */
export function runMonidWaterfall<K extends MonidWaterfallName>(apiKey: string, operation: K, input: MonidWaterfallInputs[K], options: { signal?: AbortSignal; spend?: Spend; actor?: Account; timeoutMs?: number } = {}) {
	const route = MONID_WATERFALL_ROUTES[operation];
	return runMonid(apiKey, route.provider, route.endpoint, input as MonidInput, options);
}

function jsonObject(value: unknown): Record<string, unknown> {
	return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

const inspectCache = new Map<string, { until: number; pending: Promise<MonidEndpointInspection> }>();
function moneyValue(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	const amount = jsonObject(value).value;
	return typeof amount === 'number' && Number.isFinite(amount) ? amount : undefined;
}

/** Free Monid catalog inspection. The short cache avoids adding a catalog round trip to every page in a run. */
export async function inspectMonidEndpoint(apiKey: string, provider: string, endpoint: string): Promise<MonidEndpointInspection> {
	const key = `${createHash('sha256').update(apiKey).digest('hex').slice(0, 16)}:${provider}:${endpoint}`;
	const cached = inspectCache.get(key);
	if (cached && cached.until > Date.now()) return cached.pending;
	const pending = monidRequest(apiKey, '/inspect', { method: 'POST', body: JSON.stringify({ provider, endpoint }) }).then((value) => {
		const inspection = jsonObject(value) as MonidEndpointInspection;
		if (!inspection.price) throw new MonidError(`Monid did not return current pricing for ${provider} ${endpoint}.`);
		return inspection;
	}).catch((error: unknown) => { inspectCache.delete(key); throw error; });
	inspectCache.set(key, { until: Date.now() + 5 * 60_000, pending });
	return pending;
}

const numericInput = (input: MonidInput, names: string[]) => {
	for (const key of names) for (const source of [input.body, input.queryParams, input.pathParams]) {
		const value = source?.[key];
		if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
	}
	return undefined;
};
function inspectedPriceAmount(price: MonidEndpointPrice) { return moneyValue(price.amount); }
function priceUsesUsd(price: MonidEndpointPrice) {
	const currencies = [price.currency, jsonObject(price.amount).currency, jsonObject(price.flatFee).currency].filter((value): value is string => typeof value === 'string' && Boolean(value.trim()));
	return currencies.every((currency) => currency.toUpperCase() === 'USD');
}
function requestedResults(input: MonidInput) {
	return numericInput(input, ['limit', 'pageSize', 'page_size', 'depth', 'numResults', 'num_results', 'count', 'maxResults', 'max_results']);
}

/** Conservative cost of one request, based only on Monid's free inspect response and bounded request inputs. */
export function estimateMonidCallCost(provider: string, endpoint: string, input: MonidInput, inspection: MonidEndpointInspection): number | null {
	const price = inspection.price;
	if (!price) return null;
	if (!priceUsesUsd(price)) return null;
	const amount = inspectedPriceAmount(price);
	if (amount === undefined || amount < 0) return null;
	const flatFee = moneyValue(price.flatFee) ?? 0;
	if (price.type === 'PER_CALL') {
		const pageSize = (price.notes ?? []).join(' ').match(/per page of\s+(\d+)\s+(?:returned\s+)?results?/i);
		const requested = requestedResults(input);
		if (pageSize && requested === undefined) return null;
		return flatFee + amount * (pageSize && requested ? Math.ceil(requested / Number(pageSize[1])) : 1);
	}
	const values = [input.body, input.queryParams, input.pathParams].map(jsonObject);
	if (price.type === 'PER_RESULT') {
		const count = requestedResults(input);
		return count === undefined ? null : flatFee + amount * count;
	}
	if (price.type !== 'PER_UNIT') return null;
	const unit = (price.unit ?? '').toLowerCase();
	const per = typeof price.per === 'number' && price.per > 0 ? price.per : 1;
	const rate = amount / per;
	const notes = (price.notes ?? []).join(' ');
	if (provider === 'context.dev' && endpoint === '/company/search') {
		const mode = values[0].mode === 'ultra' ? 'ultra' : 'fast';
		const match = notes.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s+credits?\\s+per\\s+page[^.]*?${mode}`, 'i')) ?? notes.match(new RegExp(`${mode}[^.]*?(\\d+(?:\\.\\d+)?)\\s+credits?\\s+per\\s+page`, 'i'));
		return match ? flatFee + rate * Number(match[1]) : null;
	}
	if (provider === 'context.dev' && endpoint === '/people/search') {
		const mode = values[0].mode === 'ultra' ? 'ultra' : 'fast';
		const match = notes.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s+credits?\\s+per\\s+page[^.]*?${mode}`, 'i')) ?? notes.match(new RegExp(`${mode}[^.]*?(\\d+(?:\\.\\d+)?)\\s+credits?\\s+per\\s+page`, 'i'));
		return match ? flatFee + rate * Number(match[1]) : null;
	}
	if (provider === 'context.dev' && endpoint === '/web/search') {
		const results = numericInput(input, ['numResults', 'num_results', 'limit']) ?? 10;
		const base = notes.match(/(\d+(?:\.\d+)?)\s+credit\w*\s+per\s+(\d+)\s+returned results/i);
		if (!base) return null;
		const credits = Math.ceil(results / Number(base[2])) * Number(base[1]);
		const markdown = Boolean(values[0].markdownOptions && typeof values[0].markdownOptions === 'object');
		const markdownRate = notes.match(/adds?\s+(\d+(?:\.\d+)?)\s+credit\w*\s+per\s+result/i);
	return flatFee + rate * (credits + (markdown && markdownRate ? results * Number(markdownRate[1]) : 0));
	}
	if (provider === 'mrscraper' && endpoint === '/promo/1688/category' && /per result page/i.test(notes)) return flatFee + rate;
	const requested = requestedResults(input);
	if (/^(?:result|results|record|records|row|rows|item|items)$/.test(unit)) return requested === undefined ? null : flatFee + rate * requested;
	if (/^(?:call|calls|page|pages|request|requests)$/.test(unit)) {
		const perAction = notes.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s+${unit.replace(/s$/, '')}s?\\s+per\\s+(?:page|call|request)`, 'i'));
		if (perAction) return flatFee + rate * Number(perAction[1]);
		if (/per result page/i.test(notes)) return flatFee + rate;
		return flatFee + rate;
	}
	if (/^(?:token|tokens)$/.test(unit)) return /per result page/i.test(notes) ? flatFee + rate : null;
	if (unit === 'credit' || unit === 'credits') {
		const match = notes.match(/(\d+(?:\.\d+)?)\s+credits?\s+per\s+(?:page|call|request)/i);
		return match ? flatFee + rate * Number(match[1]) : null;
	}
	return null;
}

function costOf(run: MonidRun): number | undefined {
	if (typeof run.cost?.value === 'number' && (!run.cost.currency || run.cost.currency.toUpperCase() === 'USD')) return run.cost.value;
	const billing = jsonObject(run.billing);
	const actual = jsonObject(billing.actualCost);
	const reported = jsonObject(billing.reportedCost);
	const selected = typeof actual.value === 'number' ? actual : reported;
	const value = selected.value;
	if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
	const unit = selected.unit;
	return unit === 'MICRO_DOLLAR' ? value / 1_000_000 : value;
}

function responseMessage(body: unknown, fallback: string): string {
	const visit = (value: unknown, depth: number): string | undefined => {
		if (depth > 4) return undefined;
		if (typeof value === 'string') return value.trim() || undefined;
		if (Array.isArray(value)) {
			const messages = value.map((entry) => visit(entry, depth + 1)).filter((entry): entry is string => Boolean(entry));
			return messages.length ? messages.join('; ') : undefined;
		}
		if (!value || typeof value !== 'object') return undefined;
		const object = value as Record<string, unknown>;
		for (const key of ['message', 'reason', 'error_description', 'description']) {
			const message = visit(object[key], depth + 1);
			if (message) return message;
		}
		for (const key of ['error', 'detail', 'details', 'errors', 'cause', 'data']) {
			const message = visit(object[key], depth + 1);
			if (message) return message;
		}
		const code = object.error_code ?? object.code;
		return typeof code === 'string' && code.trim() ? `Provider error: ${code.trim()}` : undefined;
	};
	return visit(body, 0)?.slice(0, 1000) ?? fallback;
}

function monidFailureMessage(status: number) {
	if (status === 504) return 'Monid timed out before returning a run receipt. Check Monid run history before retrying.';
	return status >= 500 ? 'Monid could not complete the request.' : 'Monid request failed.';
}

async function parseResponse(response: Response): Promise<MonidRun> {
	const body: unknown = await response.json().catch(() => ({}));
	if (!response.ok && response.status !== 202) {
		const message = response.status === 504 ? monidFailureMessage(response.status) : responseMessage(body, monidFailureMessage(response.status));
		throw new MonidError(message, response.status, undefined, response.status >= 500, body);
	}
	return body as MonidRun;
}

async function persistRun(actor: Account | undefined, run: MonidRun, input: MonidInput, apiKey: string, costUsd?: number, attribution?: { actorId?: string; sheetId?: string; rowId?: string; columnId?: string }) {
	if (!actor || !run.runId) return;
	const inputHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
	const now = Date.now();
	const reportedCreatedAt = run.createdAt ? Date.parse(run.createdAt) : NaN;
	const createdAt = Number.isFinite(reportedCreatedAt) ? reportedCreatedAt : now;
	const error = run.providerResponse?.error === undefined ? null : (JSON.stringify(run.providerResponse.error) ?? String(run.providerResponse.error)).replaceAll(apiKey, '[redacted]').slice(0, 2000);
	await withDatabase((database) => database.transaction(async (sql, workspace) => {
		await sql.query(`INSERT INTO enrichable.monid_runs (workspace_id,run_id,provider,endpoint,status,input_hash,cost_usd,billed_units,price,result_count,error,created_at,updated_at,actor_id,sheet_id,row_id,column_id)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::jsonb,$12,$13,$14,$15,$16,$17)
			ON CONFLICT (workspace_id,run_id) DO UPDATE SET status=excluded.status,cost_usd=excluded.cost_usd,billed_units=excluded.billed_units,price=excluded.price,result_count=excluded.result_count,error=excluded.error,updated_at=excluded.updated_at,actor_id=COALESCE(excluded.actor_id,enrichable.monid_runs.actor_id),sheet_id=COALESCE(excluded.sheet_id,enrichable.monid_runs.sheet_id),row_id=COALESCE(excluded.row_id,enrichable.monid_runs.row_id),column_id=COALESCE(excluded.column_id,enrichable.monid_runs.column_id)`,
		[workspace, run.runId, run.provider, run.endpoint, run.status, inputHash, costUsd ?? null, run.billedUnits ?? null, JSON.stringify(run.price ?? null), run.resultCount ?? null, JSON.stringify(error), createdAt, now, attribution?.actorId ?? actor.user.id, attribution?.sheetId ?? null, attribution?.rowId ?? null, attribution?.columnId ?? null]);
	}, { workspace: actor }));
}

export async function monidRequest(apiKey: string, path: string, init: RequestInit = {}) {
	if (!path.startsWith('/')) throw new Error('Invalid Monid API path.');
	const response = await fetch(`${API}${path}`, {
		...init,
		headers: { authorization: `Bearer ${apiKey}`, ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
		cache: 'no-store',
		signal: init.signal ?? AbortSignal.timeout(30_000),
	});
	const body: unknown = await response.json().catch(() => ({}));
	if (!response.ok) throw new MonidError(responseMessage(body, monidFailureMessage(response.status)), response.status, undefined, response.status >= 500, body);
	return body;
}

/** Submit once and, when Monid returns 202, poll only the returned run ID. We never resubmit an uncertain run. */
export async function runMonid(apiKey: string, provider: string, endpoint: string, input: MonidInput, options: { signal?: AbortSignal; spend?: Spend; actor?: Account; timeoutMs?: number } = {}): Promise<MonidRun> {
	let reservationId: string | null = null;
	if (options.actor) {
		const spendSnapshot = await monidSpendSnapshot(options.actor);
		let estimate: number | null = null;
		if (spendSnapshot.capUsd > 0) {
			const inspected = await inspectMonidEndpoint(apiKey, provider, endpoint);
			estimate = estimateMonidCallCost(provider, endpoint, input, inspected);
		}
		// Recheck the cap under the workspace lock even when the initial snapshot was disabled, so a concurrent cap change
		// can never let this call bypass the newly enabled guard.
		reservationId = await reserveMonidSpend(options.actor, estimate);
	}
	const retainReservation = async (runId?: string) => finishMonidSpend(options.actor, reservationId, { runId, uncertain: true }).catch(() => {});
	const settleReservation = async (costUsd: number | undefined, runId?: string) => finishMonidSpend(options.actor, reservationId, { runId, actualUsd: costUsd }).catch(() => {});
	const releaseReservation = async (runId?: string) => releaseMonidSpend(options.actor, reservationId, runId).catch(() => {});
	let response: Response;
	try {
		response = await fetch(`${API}/run`, { method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' }, body: JSON.stringify({ provider, endpoint, input }), cache: 'no-store', signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(options.timeoutMs ?? 120_000)]) : AbortSignal.timeout(options.timeoutMs ?? 120_000) });
	} catch (cause) {
		options.spend?.recordMonid({ provider, endpoint, status: 'UNCERTAIN' });
		await retainReservation();
		throw new MonidError('Monid did not return a run receipt. The operation was not retried; check Monid run history before trying again.', undefined, undefined, true, cause);
	}
	let run: MonidRun;
	try { run = await parseResponse(response); }
	catch (error) {
		if (error instanceof MonidError && error.uncertain) { options.spend?.recordMonid({ provider, endpoint, status: 'UNCERTAIN' }); await retainReservation(); }
		else await releaseReservation();
		throw error;
	}
	if (!run.runId) {
		options.spend?.recordMonid({ provider, endpoint, status: 'UNCERTAIN' });
		await retainReservation();
		throw new MonidError('Monid returned no run ID. The result could not be confirmed; it was not retried.', response.status, undefined, true, run);
	}
	options.spend?.recordMonid({ runId: run.runId, provider, endpoint, status: run.status, costUsd: costOf(run), billedUnits: run.billedUnits, price: run.price, resultCount: run.resultCount ?? undefined, completedAt: run.completedAt });
	try { await persistRun(options.actor, run, input, apiKey, costOf(run), options.spend?.attribution); }
	catch (cause) { await retainReservation(run.runId); throw new MonidError(`Monid created run ${run.runId}, but its receipt could not be saved. It was not resubmitted; check this run in Monid before retrying.`, undefined, run.runId, true, cause); }
	const started = Date.now();
	while (response.status === 202 || !TERMINAL.has(run.status)) {
		if (options.signal?.aborted) { await retainReservation(run.runId); throw new MonidError('The Monid run is still active. Resume by checking this run in Monid; it was not submitted again.', undefined, run.runId, true); }
		if (Date.now() - started >= (options.timeoutMs ?? 120_000)) { await retainReservation(run.runId); throw new MonidError('Monid is still processing this run. It was left running and was not resubmitted.', 408, run.runId, true); }
		await new Promise((resolve) => setTimeout(resolve, 1500));
		let poll: Response;
		try {
			poll = await fetch(`${API}/runs/${encodeURIComponent(run.runId)}`, { headers: { authorization: `Bearer ${apiKey}` }, cache: 'no-store', signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000) });
			run = await parseResponse(poll);
		} catch (cause) {
			await retainReservation(run.runId);
			throw new MonidError(`Could not check Monid run ${run.runId}. Its status is uncertain; it was not submitted again.`, (cause as { status?: number }).status, run.runId, true, cause);
		}
		response = poll;
		options.spend?.recordMonid({ runId: run.runId, provider, endpoint, status: run.status, costUsd: costOf(run), billedUnits: run.billedUnits, price: run.price, resultCount: run.resultCount ?? undefined, completedAt: run.completedAt });
		await persistRun(options.actor, run, input, apiKey, costOf(run), options.spend?.attribution).catch(() => {});
	}
	const costUsd = costOf(run);
	options.spend?.recordMonid({ runId: run.runId, provider, endpoint, status: run.status, costUsd, billedUnits: run.billedUnits, price: run.price, resultCount: run.resultCount ?? undefined, completedAt: run.completedAt });
	try { await persistRun(options.actor, run, input, apiKey, costUsd, options.spend?.attribution); }
	catch (cause) {
		await retainReservation(run.runId);
		throw new MonidError(`Monid created run ${run.runId}, but its final receipt could not be saved. It was not resubmitted; check this run in Monid before retrying.`, undefined, run.runId, true, cause);
	}
	if (run.status === 'BLOCKED') { await releaseReservation(run.runId); throw new MonidError(responseMessage(run.providerResponse?.error ?? run, 'Monid blocked this run. Check the workspace wallet or controls.'), 402, run.runId, false, run); }
	if (run.status === 'FAILED' || run.status === 'TIMED_OUT' || run.status === 'STOPPED') { await settleReservation(costUsd, run.runId); throw new MonidError(responseMessage(run.providerResponse?.error ?? run, `Monid run ${run.status.toLowerCase()}.`), run.status === 'TIMED_OUT' ? 408 : 502, run.runId, false, run); }
	const providerStatus = run.providerResponse?.httpStatus;
	if (typeof providerStatus === 'number' && (providerStatus < 200 || providerStatus >= 300)) { await settleReservation(costUsd, run.runId); throw new MonidError(responseMessage(run.providerResponse?.error, `Monid provider endpoint returned ${providerStatus}.`), providerStatus, run.runId, false, run); }
	await settleReservation(costUsd, run.runId);
	return run;
}

export async function monidHealth(apiKey: string) {
	const data = jsonObject(await monidRequest(apiKey, '/wallet/balance'));
	const balance = jsonObject(data.balance);
	if (typeof balance.value !== 'number' || balance.currency !== 'USD') throw new MonidError('Monid returned an unexpected wallet balance response.');
	return { ok: true as const, balanceUsd: balance.value, currency: 'USD' as const };
}
