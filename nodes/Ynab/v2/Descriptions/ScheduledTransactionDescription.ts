import type { INodeProperties } from 'n8n-workflow';

export const scheduledTransactionOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a scheduled transaction',
				description: 'Create a new scheduled transaction',
			},
			{
				name: 'Delete',
				value: 'deleteScheduledTransaction',
				action: 'Delete a scheduled transaction',
				description: 'Delete a scheduled transaction',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a scheduled transaction',
				description: 'Retrieve a single scheduled transaction',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many scheduled transactions',
				description: 'Retrieve a list of scheduled transactions',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a scheduled transaction',
				description: 'Update a scheduled transaction',
			},
		],
		default: 'getMany',
		displayOptions: { show: { resource: ['scheduledTransaction'] } },
	},
];

const subtransactionsField: INodeProperties = {
	displayName: 'Sub Transactions',
	name: 'subtransactions',
	placeholder: 'Add Sub Transaction',
	type: 'fixedCollection',
	default: {},
	description:
		'Sum of subtransaction amounts must equal the transaction amount, otherwise subtransactions will be ignored by the API',
	typeOptions: { multipleValues: true },
	options: [
		{
			name: 'subtransactionFields',
			displayName: 'Sub Transaction',
			values: [
				{
					displayName: 'Amount',
					name: 'amount',
					type: 'number',
					required: true,
					typeOptions: { numberPrecision: 3 },
					default: 0,
					description:
						'Transaction amount in currency units. Negative for outflow, positive for inflow.',
				},
				{
					displayName: 'Category ID',
					name: 'category_id',
					type: 'string',
					default: '',
					description:
						'The category for the subtransaction. Credit Card Payment categories are not permitted and will be ignored if supplied.',
				},
				{
					displayName: 'Memo',
					name: 'memo',
					type: 'string',
					default: '',
				},
				{
					displayName: 'Payee ID',
					name: 'payee_id',
					type: 'string',
					default: '',
				},
				{
					displayName: 'Payee Name',
					name: 'payee_name',
					type: 'string',
					default: '',
					description:
						'If a payee name value is provided and payee ID has a null value, the payee name value will be used to resolve the payee by either (1) a payee with the same name or (2) creation of a new payee',
				},
			],
		},
	],
};

const frequencyOptions: INodeProperties['options'] = [
	{ name: 'Never', value: 'never' },
	{ name: 'Daily', value: 'daily' },
	{ name: 'Weekly', value: 'weekly' },
	{ name: 'Every Other Week', value: 'everyOtherWeek' },
	{ name: 'Twice a Month', value: 'twiceAMonth' },
	{ name: 'Every 4 Weeks', value: 'every4Weeks' },
	{ name: 'Monthly', value: 'monthly' },
	{ name: 'Every Other Month', value: 'everyOtherMonth' },
	{ name: 'Every 3 Months', value: 'every3Months' },
	{ name: 'Every 4 Months', value: 'every4Months' },
	{ name: 'Twice a Year', value: 'twiceAYear' },
	{ name: 'Yearly', value: 'yearly' },
	{ name: 'Every Other Year', value: 'everyOtherYear' },
];

export const scheduledTransactionFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: {
			show: { resource: ['scheduledTransaction'], operation: ['getMany'] },
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: ['scheduledTransaction'], operation: ['getMany'], returnAll: [false] },
		},
	},
	{
		displayName: 'Scheduled Transaction ID',
		name: 'scheduledTransactionId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: {
			show: {
				resource: ['scheduledTransaction'],
				operation: ['get', 'update', 'deleteScheduledTransaction'],
			},
		},
	},
	{
		displayName: 'Account Name or ID',
		name: 'accountId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getAccounts' },
		default: '',
		required: true,
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show: { resource: ['scheduledTransaction'], operation: ['create'] } },
	},
	{
		displayName: 'Amount',
		name: 'amount',
		type: 'number',
		required: true,
		typeOptions: { numberPrecision: 3 },
		default: 0,
		description: 'Transaction amount in currency units. Negative for outflow, positive for inflow.',
		displayOptions: { show: { resource: ['scheduledTransaction'], operation: ['create'] } },
	},
	{
		displayName: 'Date',
		name: 'date',
		type: 'dateTime',
		required: true,
		default: '',
		description: 'First occurrence date. Must be today or up to 5 years in the future.',
		displayOptions: { show: { resource: ['scheduledTransaction'], operation: ['create'] } },
	},
	{
		displayName: 'Frequency',
		name: 'frequency',
		type: 'options',
		required: true,
		default: 'never',
		// eslint-disable-next-line n8n-nodes-base/node-param-options-type-unsorted-items
		options: frequencyOptions,
		displayOptions: { show: { resource: ['scheduledTransaction'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		default: {},
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['scheduledTransaction'], operation: ['create'] } },
		options: [
			{
				displayName: 'Category ID',
				name: 'categoryId',
				type: 'string',
				default: '',
				description:
					'To configure a split transaction, leave Category ID empty and provide subtransactions under additional fields',
			},
			{
				displayName: 'Memo',
				name: 'memo',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Payee ID',
				name: 'payeeId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Payee Name',
				name: 'payeeName',
				type: 'string',
				default: '',
				description:
					'If a payee name value is provided and payee ID has a null value, the payee name value will be used to resolve the payee by either (1) a payee with the same name or (2) creation of a new payee',
			},
			subtransactionsField,
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		default: {},
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['scheduledTransaction'], operation: ['update'] } },
		options: [
			{
				displayName: 'Account ID',
				name: 'accountId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Amount',
				name: 'amount',
				type: 'number',
				typeOptions: { numberPrecision: 3 },
				default: 0,
				description:
					'Transaction amount in currency units. Negative for outflow, positive for inflow.',
			},
			{
				displayName: 'Category ID',
				name: 'categoryId',
				type: 'string',
				default: '',
				description:
					'To configure a split transaction, leave Category ID empty and provide subtransactions under additional fields',
			},
			{
				displayName: 'Date',
				name: 'date',
				type: 'dateTime',
				default: '',
				description: 'First occurrence date. Must be today or up to 5 years in the future.',
			},
			{
				displayName: 'Frequency',
				name: 'frequency',
				type: 'options',
				default: 'never',
				// eslint-disable-next-line n8n-nodes-base/node-param-options-type-unsorted-items
				options: frequencyOptions,
			},
			{
				displayName: 'Memo',
				name: 'memo',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Payee ID',
				name: 'payeeId',
				type: 'string',
				default: '',
			},
			{
				displayName: 'Payee Name',
				name: 'payeeName',
				type: 'string',
				default: '',
				description:
					'If a payee name value is provided and payee ID has a null value, the payee name value will be used to resolve the payee by either (1) a payee with the same name or (2) creation of a new payee',
			},
			subtransactionsField,
		],
	},
];
