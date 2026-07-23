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
import { NodeApiError } from 'n8n-workflow';

type YnabContext = IExecuteFunctions | ILoadOptionsFunctions | IPollFunctions;

const BASE_URL = 'https://api.ynab.com/v1';

export async function ynabApiRequest(
	this: YnabContext,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	qs?: IDataObject,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- response shape varies per YNAB endpoint; callers (v1, v2, trigger) destructure it dynamically, so a precise return type isn't practical here without a broader refactor out of scope for this tooling migration.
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
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

export async function getBudgetId(ctx: YnabContext): Promise<string> {
	const credentials = await ctx.getCredentials('ynabApi');
	return credentials.budgetId as string;
}

export function toMilliunits(amount: number): number {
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
	return returnAll ? records : records.slice(0, limit);
}

export async function getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const budgetId = await getBudgetId(this);
	const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/accounts`);
	const options: INodePropertyOptions[] = [];
	for (const account of response?.data?.accounts ?? []) {
		if (!account.deleted && !account.closed) options.push({ name: account.name, value: account.id });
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
