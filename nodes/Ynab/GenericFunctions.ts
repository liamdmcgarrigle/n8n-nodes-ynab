import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

type YnabContext = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

// YNAB renamed /budgets to /plans in API v1.79.0. The legacy /budgets paths and
// response keys used throughout this package remain supported as permanent
// aliases per the YNAB API changelog; migrating to /plans would also require
// switching the response envelope keys (e.g. data.budgets -> data.plans).
const BASE_URL = 'https://api.ynab.com/v1';

export async function ynabApiRequest(
	this: YnabContext,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	qs?: IDataObject,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- response shape varies per YNAB endpoint; callers (v2 resources and this file's loadOptions functions) destructure it dynamically, so a precise return type isn't practical here without a broader refactor out of scope for this tooling migration.
): Promise<any> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		json: true,
	};
	if (body && Object.keys(body).length) options.body = body;
	if (qs && Object.keys(qs).length) options.qs = qs;
	try {
		return await this.helpers.httpRequestWithAuthentication.call(this, 'ynabApi', options);
	} catch (error) {
		// YNAB's human-readable failure reason lives at error.response.data.error.detail,
		// which NodeApiError's generic mapping does not surface as the message (it only
		// lands in context.data). Passing it as `message` overrides the generic
		// boilerplate so both normal throws and the router's continueOnFail path
		// surface the real reason.
		const detail = (error as { response?: { data?: { error?: { detail?: string } } } })?.response
			?.data?.error?.detail;
		throw new NodeApiError(
			this.getNode(),
			error as JsonObject,
			detail ? { message: detail } : undefined,
		);
	}
}

export async function getBudgetId(ctx: YnabContext): Promise<string> {
	const credentials = await ctx.getCredentials('ynabApi');
	const budgetId = credentials.budgetId;
	if (!budgetId || typeof budgetId !== 'string') {
		throw new NodeOperationError(
			ctx.getNode(),
			'Budget ID is missing from the YNAB credential. Edit the credential and set the Budget ID.',
		);
	}
	return budgetId;
}

/**
 * Extracts a single record from a YNAB API response, e.g. `response.data.account`.
 * Throws if the key is missing so callers fail loudly on an unexpected response
 * shape instead of propagating `undefined` deeper into the node.
 */
export function extractRecord(
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- response shape varies per YNAB endpoint; validated at runtime below.
	response: any,
	key: string,
): IDataObject {
	const record = response?.data?.[key];
	if (record === undefined || record === null) {
		throw new Error(`Unexpected YNAB API response: missing "${key}" in response data`);
	}
	return record as IDataObject;
}

/**
 * Extracts an array of records from a YNAB API response, e.g. `response.data.accounts`.
 * Throws if the key isn't an array so callers fail loudly on an unexpected response
 * shape instead of propagating `undefined` deeper into the node.
 */
export function extractArray(
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- response shape varies per YNAB endpoint; validated at runtime below.
	response: any,
	key: string,
): IDataObject[] {
	const records = response?.data?.[key];
	if (!Array.isArray(records)) {
		throw new Error(`Unexpected YNAB API response: expected "${key}" to be an array`);
	}
	return records as IDataObject[];
}

export function toMilliunits(amount: number): number {
	if (!Number.isFinite(amount)) {
		throw new Error(`Amount must be a finite number, got ${String(amount)}`);
	}
	return Math.round(amount * 1000);
}

export function toIsoDate(value: string): string {
	const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
	if (!match) {
		throw new Error(`The date "${value}" is not a valid ISO 8601 date`);
	}
	return match[1];
}

export function toIsoMonth(value: string): string {
	return `${toIsoDate(value).slice(0, 7)}-01`;
}

export function applyLimit<T>(records: T[], returnAll: boolean, limit: number): T[] {
	if (returnAll) return records;
	// Expressions can bypass the UI's minValue, and slice(0, -1) would silently
	// drop data, so validate the limit explicitly.
	if (!Number.isFinite(limit) || limit < 1) {
		throw new Error(`Limit must be a positive integer, got ${String(limit)}`);
	}
	return records.slice(0, limit);
}

export async function getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const budgetId = await getBudgetId(this);
	const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/accounts`);
	const options: INodePropertyOptions[] = [];
	for (const account of response?.data?.accounts ?? []) {
		if (!account.deleted && !account.closed)
			options.push({ name: account.name, value: account.id });
	}
	return options.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCategories(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const budgetId = await getBudgetId(this);
	const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/categories`);
	const options: INodePropertyOptions[] = [];
	for (const group of response?.data?.category_groups ?? []) {
		if (group.hidden || group.deleted) continue;
		for (const category of group.categories ?? []) {
			if (!category.hidden && !category.deleted) {
				options.push({ name: `${group.name}: ${category.name}`, value: category.id });
			}
		}
	}
	return options.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getPayees(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const budgetId = await getBudgetId(this);
	const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/payees`);
	const options: INodePropertyOptions[] = [];
	for (const payee of response?.data?.payees ?? []) {
		if (!payee.deleted) options.push({ name: payee.name, value: payee.id });
	}
	return options.sort((a, b) => a.name.localeCompare(b.name));
}
