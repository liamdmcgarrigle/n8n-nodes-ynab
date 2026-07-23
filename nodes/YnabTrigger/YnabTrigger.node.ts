import type {
	IDataObject,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
	IHttpRequestOptions,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

type Milliunits = number;

interface YnabStaticData {
	lastKnowledgeOfServer?: number; // legacy, discarded on first post-upgrade poll
	serverKnowledgeByEvent?: Record<string, number>;
	processedIds?: string[]; // ring buffer for tx/scheduled ids we've already emitted
	accountBalances?: Record<string, Milliunits>;
	categoryBalances?: Record<string, Milliunits>;
}

// Hardened trigger: any poll for a given event/filter key that lacks a delta
// cursor (first poll, or a fresh key from a filter/event change) only seeds
// state instead of emitting the full history as "new"/"changed" items,
// tracks server knowledge per event (since filters change the underlying endpoint),
// and uses a larger dedup buffer to avoid re-firing on budgets with big delta windows.

const BASE_URL = 'https://api.ynab.com/v1';

function asCurrency(milli: Milliunits | undefined | null) {
	return milli == null ? null : milli / 1000;
}

async function apiRequest(
	this: ILoadOptionsFunctions | IPollFunctions,
	method: IHttpRequestOptions['method'],
	endpoint: string,
	qs?: IDataObject,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- response shape varies per YNAB endpoint; existing trigger implementation, not modified per task scope.
): Promise<any> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		qs,
		returnFullResponse: false,
	};
	// Will inject Authorization and handle refresh based on `yNabApi` credentials
	// Do NOT call getCredentials() directly for auth.
	return await this.helpers.httpRequestWithAuthentication.call(this, 'ynabApi', options);
}

export class YnabTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'YNAB Trigger',
		name: 'ynabTrigger',
		icon: 'file:ynabLogo.svg',
		group: ['trigger'],
		version: 1,
		description: 'Trigger n8n with YNAB events using polling',
		subtitle: '={{$parameter["event"]}}',
		defaults: { name: 'YNAB Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'ynabApi', required: true }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				default: 'transactionAdded',
				required: true,
				// eslint-disable-next-line n8n-nodes-base/node-param-options-type-unsorted-items
				options: [
					{ name: 'Transaction Added', value: 'transactionAdded', description: 'New transaction created' },
					{ name: 'Transaction Updated', value: 'transactionUpdated', description: 'Existing transaction changed' },
					{ name: 'Account Balance Changed', value: 'accountBalanceChanged', description: 'Account balance delta' },
					{ name: 'Category Balance Changed', value: 'categoryBalanceChanged', description: 'Category balance delta' },
					{ name: 'Scheduled Transaction Created', value: 'scheduledTransactionCreated', description: 'New scheduled tx' },
					{ name: 'Scheduled Transaction Updated', value: 'scheduledTransactionUpdated', description: 'Scheduled tx changed' },
				],
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: { show: { event: ['transactionAdded', 'transactionUpdated'] } },
				// eslint-disable-next-line n8n-nodes-base/node-param-collection-type-unsorted-items
				options: [
					{
						displayName: 'Account Name or ID',
						name: 'accountId',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getAccounts' },
						default: '',
						description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'Category Name or ID',
						name: 'categoryId',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getCategories' },
						default: '',
						description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'Payee Name or ID',
						name: 'payeeId',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getPayees' },
						default: '',
						description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'Minimum Amount',
						name: 'minAmount',
						type: 'number',
						default: 0,
						description: 'Trigger only if |amount| ≥ this value (currency units)',
					},
					{
						displayName: 'Transaction Type',
						name: 'transactionType',
						type: 'options',
						options: [
							{ name: 'All', value: 'all' },
							{ name: 'Uncategorized', value: 'uncategorized' },
							{ name: 'Unapproved', value: 'unapproved' },
						],
						default: 'all',
						description: 'Filter by transaction type',
					},
					{
						displayName: 'Include Transfers',
						name: 'includeTransfers',
						type: 'boolean',
						default: true,
						description: 'Whether to include transfer transactions',
					},
				],
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Whether Subtransactions Are Included',
						name: 'includeSubtransactions',
						type: 'boolean',
						default: false,
						description: 'Whether to include subtransactions for splits',
						displayOptions: { show: { '/event': ['transactionAdded', 'transactionUpdated'] } },
					},
					{
						displayName: 'Whether Deleted Are Included',
						name: 'includeDeleted',
						type: 'boolean',
						default: false,
						description: 'Whether to trigger for deleted items too',
					},
				],
			},
		],
		usableAsTool: true,
	};

	methods = {
		loadOptions: {
			async getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const { budgetId } = (await this.getCredentials('ynabApi')) as IDataObject;
				const res = await apiRequest.call(this, 'GET', `/budgets/${budgetId}/accounts`);
				const out: INodePropertyOptions[] = [{ name: 'All Accounts', value: '' }];
				for (const a of res?.data?.accounts ?? []) {
					if (!a.deleted && !a.closed) out.push({ name: a.name, value: a.id });
				}
				return out;
			},
			async getCategories(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const { budgetId } = (await this.getCredentials('ynabApi')) as IDataObject;
				const res = await apiRequest.call(this, 'GET', `/budgets/${budgetId}/categories`);
				const out: INodePropertyOptions[] = [{ name: 'All Categories', value: '' }];
				for (const g of res?.data?.category_groups ?? []) {
					if (g.hidden || g.deleted) continue;
					for (const c of g.categories ?? []) {
						if (!c.hidden && !c.deleted) out.push({ name: `${g.name}: ${c.name}`, value: c.id });
					}
				}
				return out;
			},
			async getPayees(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const { budgetId } = (await this.getCredentials('ynabApi')) as IDataObject;
				const res = await apiRequest.call(this, 'GET', `/budgets/${budgetId}/payees`);
				const out: INodePropertyOptions[] = [{ name: 'All Payees', value: '' }];
				for (const p of res?.data?.payees ?? []) if (!p.deleted) out.push({ name: p.name, value: p.id });
				// Keep "All Payees" on top
				return out.sort((a, b) => (a.name === 'All Payees' ? -1 : b.name === 'All Payees' ? 1 : a.name.localeCompare(b.name)));
			},
		},
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const state = this.getWorkflowStaticData('node') as YnabStaticData;
		const { budgetId } = (await this.getCredentials('ynabApi')) as IDataObject;
		// The trigger swallows errors outside manual mode (see the catch below), so
		// this mostly helps manual runs surface a clear message; it's still logged
		// in production.
		if (!budgetId || typeof budgetId !== 'string') {
			throw new NodeOperationError(
				this.getNode(),
				'Budget ID is missing from the YNAB credential. Edit the credential and set the Budget ID.',
			);
		}

		const event = this.getNodeParameter('event') as string;
		const filters = this.getNodeParameter('filters', {}) as IDataObject;
		const options = this.getNodeParameter('options', {}) as IDataObject;

		const items: INodeExecutionData[] = [];

		// Ensure ring buffer exists
		state.processedIds ??= [];

		// Discard the legacy shared cursor rather than migrating it: pre-hardening
		// code shared one `lastKnowledgeOfServer` across all event types/filters,
		// so its endpoint provenance is unknowable and it cannot be safely mapped
		// onto any single per-event/per-filter knowledge key without risking
		// cross-endpoint cursor poisoning (or, for transactions specifically,
		// landing under the wrong filter-qualified key and never being read back).
		state.serverKnowledgeByEvent ??= {};
		if (state.lastKnowledgeOfServer !== undefined) delete state.lastKnowledgeOfServer;

		const includeDeleted = Boolean(options.includeDeleted);

		const pushAndTrim = (id: string) => {
			state.processedIds!.push(id);
			// Larger buffer to reduce the chance old ids age out and get re-marked
			// as "new" on budgets that return large delta windows (residual limit:
			// still bounded, so extremely large single-poll deltas can still exceed it).
			if (state.processedIds!.length > 5000) state.processedIds = state.processedIds!.slice(-4000);
		};

		try {
			// ---------- Transactions (added/updated) ----------
			if (event === 'transactionAdded' || event === 'transactionUpdated') {
				// Endpoint shape (and thus server knowledge) varies with these filters.
				const knowledgeKey = `${event}:${filters.accountId ?? ''}:${filters.categoryId ?? ''}:${filters.payeeId ?? ''}`;
				// Without a delta cursor for this key (first poll, or a fresh key from a
				// filter/event change), YNAB returns the full history rather than a
				// delta, so this poll must only seed state, not emit — otherwise a
				// filter/event switch mid-life would flood downstream with the entire
				// history as "added"/"updated". Manual runs still emit so users get
				// sample output when testing.
				const hasCursor = state.serverKnowledgeByEvent[knowledgeKey] !== undefined;
				const seedOnly = !hasCursor && this.getMode() !== 'manual';
				const qs: IDataObject = {};
				if (state.serverKnowledgeByEvent[knowledgeKey] != null)
					qs.last_knowledge_of_server = state.serverKnowledgeByEvent[knowledgeKey];

				if (filters.transactionType && filters.transactionType !== 'all') qs.type = filters.transactionType;

				let endpoint = `/budgets/${budgetId}/transactions`;
				if (filters.accountId) endpoint = `/budgets/${budgetId}/accounts/${filters.accountId}/transactions`;
				else if (filters.categoryId) endpoint = `/budgets/${budgetId}/categories/${filters.categoryId}/transactions`;
				else if (filters.payeeId) endpoint = `/budgets/${budgetId}/payees/${filters.payeeId}/transactions`;

				const res = await apiRequest.call(this, 'GET', endpoint, qs);
				const txs = res?.data?.transactions ?? [];
				const serverKnowledge = res?.data?.server_knowledge as number | undefined;
				for (const t of txs) {
					if (!includeDeleted && t.deleted) continue;
					if (filters.includeTransfers === false && t.transfer_account_id) continue;
					if (filters.minAmount && Math.abs(t.amount / 1000) < (filters.minAmount as number)) continue;

					const isNew = !state.processedIds!.includes(t.id);
					const fire = event === 'transactionAdded' ? isNew : !isNew;

					if (fire && !seedOnly) {
						t.amount_currency = asCurrency(t.amount);
						t.event_type = isNew ? 'added' : 'updated';
						items.push({ json: t });

						if (options.includeSubtransactions && t.subtransactions?.length) {
							for (const s of t.subtransactions) {
								s.amount_currency = asCurrency(s.amount);
								s.parent_transaction_id = t.id;
								items.push({ json: s });
							}
						}
					}
					if (isNew) pushAndTrim(t.id);
				}
				if (serverKnowledge != null) state.serverKnowledgeByEvent[knowledgeKey] = serverKnowledge;
			}

			// ---------- Account balance changes ----------
			else if (event === 'accountBalanceChanged') {
				const qs: IDataObject = {};
				if (state.serverKnowledgeByEvent[event] != null) qs.last_knowledge_of_server = state.serverKnowledgeByEvent[event];

				const res = await apiRequest.call(this, 'GET', `/budgets/${budgetId}/accounts`, qs);
				const accounts = res?.data?.accounts ?? [];
				const serverKnowledge = res?.data?.server_knowledge as number | undefined;

				state.accountBalances ??= {};
				for (const a of accounts) {
					if (!includeDeleted && a.deleted) continue;
					const prev = state.accountBalances[a.id];
					const changed = prev !== undefined && prev !== a.balance;

					// Update snapshot first so next loop is correct
					state.accountBalances[a.id] = a.balance;

					if (changed) {
						a.previous_balance_currency = asCurrency(prev ?? null);
						a.balance_change = prev != null ? asCurrency(a.balance - prev) : null;
						a.balance_currency = asCurrency(a.balance);
						a.cleared_balance_currency = asCurrency(a.cleared_balance);
						a.uncleared_balance_currency = asCurrency(a.uncleared_balance);
						items.push({ json: a });
					}
				}
				if (serverKnowledge != null) state.serverKnowledgeByEvent[event] = serverKnowledge;
			}

			// ---------- Category balance changes ----------
			else if (event === 'categoryBalanceChanged') {
				const res = await apiRequest.call(this, 'GET', `/budgets/${budgetId}/categories`);
				state.categoryBalances ??= {};

				for (const g of res?.data?.category_groups ?? []) {
					if (g.deleted) continue;
					for (const c of g.categories ?? []) {
						if (!includeDeleted && c.deleted) continue;
						const prev = state.categoryBalances[c.id];
						const changed = prev !== undefined && prev !== c.balance;

						// Update snapshot first
						state.categoryBalances[c.id] = c.balance;

						if (changed) {
							c.category_group_name = g.name;
							c.previous_balance_currency = asCurrency(prev ?? null);
							c.balance_change = prev != null ? asCurrency(c.balance - prev) : null;
							c.balance_currency = asCurrency(c.balance);
							c.activity_currency = asCurrency(c.activity);
							c.budgeted_currency = asCurrency(c.budgeted);
							items.push({ json: c });
						}
					}
				}
			}

			// ---------- Scheduled transactions (created/updated) ----------
			else if (event === 'scheduledTransactionCreated' || event === 'scheduledTransactionUpdated') {
				// Same rule as transactions above: a poll with no prior cursor for this
				// key sees the full history and must only seed state, not emit it.
				const hasCursor = state.serverKnowledgeByEvent[event] !== undefined;
				const seedOnly = !hasCursor && this.getMode() !== 'manual';
				const qs: IDataObject = {};
				if (state.serverKnowledgeByEvent[event] != null) qs.last_knowledge_of_server = state.serverKnowledgeByEvent[event];

				const res = await apiRequest.call(this, 'GET', `/budgets/${budgetId}/scheduled_transactions`, qs);
				const sched = res?.data?.scheduled_transactions ?? [];
				const serverKnowledge = res?.data?.server_knowledge as number | undefined;

				for (const st of sched) {
					if (!includeDeleted && st.deleted) continue;

					const isNew = !state.processedIds!.includes(st.id);
					const fire = event === 'scheduledTransactionCreated' ? isNew : !isNew;

					if (fire && !seedOnly) {
						st.amount_currency = asCurrency(st.amount);
						st.event_type = isNew ? 'created' : 'updated';
						items.push({ json: st });
					}
					if (isNew) pushAndTrim(st.id);
				}
				if (serverKnowledge != null) state.serverKnowledgeByEvent[event] = serverKnowledge;
			}
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- existing trigger implementation, not modified per task scope.
		} catch (error: any) {
			// In manual mode surface the error; in production log & swallow
			// eslint-disable-next-line @n8n/community-nodes/require-node-api-error -- existing trigger behavior: manual-mode debug rethrow, preserved as-is (not modified by the tooling migration).
			if (this.getMode() === 'manual') throw error;
			this.logger.error(`YNAB Trigger error (event=${event}): ${error?.message ?? error}`, {
				error,
				event,
			});
			// Discard any partial items collected before the failure: the cursor for
			// this event/key was never advanced and the dedup buffer wasn't updated
			// for this batch, so the next poll re-covers the same window from
			// scratch. Returning the partial batch here would look identical to a
			// successful poll while silently dropping whatever wasn't reached yet.
			return null;
		}

		return items.length ? [items] : null;
	}
}

