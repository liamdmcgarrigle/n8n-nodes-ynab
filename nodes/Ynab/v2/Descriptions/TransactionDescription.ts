import type { INodeProperties } from 'n8n-workflow';

export const transactionOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a transaction',
				description: 'Create a new transaction',
			},
			{
				name: 'Create Many',
				value: 'createMany',
				action: 'Create many transactions',
				description: 'Create multiple transactions from a JSON array',
			},
			{
				name: 'Delete',
				value: 'deleteTransaction',
				action: 'Delete a transaction',
				description: 'Delete a transaction',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a transaction',
				description: 'Retrieve a single transaction',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many transactions',
				description: 'Retrieve a list of transactions',
			},
			{
				name: 'Get Many by Category',
				value: 'getManyByCategory',
				action: 'Get many transactions by category',
				description: 'Retrieve a list of transactions for a category',
			},
			{
				name: 'Get Many by Month',
				value: 'getManyByMonth',
				action: 'Get many transactions by month',
				description: 'Retrieve a list of transactions for a month',
			},
			{
				name: 'Get Many by Payee',
				value: 'getManyByPayee',
				action: 'Get many transactions by payee',
				description: 'Retrieve a list of transactions for a payee',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a transaction',
				description: 'Update a transaction',
			},
		],
		default: 'getMany',
		displayOptions: { show: { resource: ['transaction'] } },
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

export const transactionFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: {
			show: {
				resource: ['transaction'],
				operation: ['getMany', 'getManyByCategory', 'getManyByPayee', 'getManyByMonth'],
			},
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
			show: {
				resource: ['transaction'],
				operation: ['getMany', 'getManyByCategory', 'getManyByPayee', 'getManyByMonth'],
				returnAll: [false],
			},
		},
	},
	{
		displayName: 'Transaction ID',
		name: 'transactionId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: {
			show: { resource: ['transaction'], operation: ['get', 'update', 'deleteTransaction'] },
		},
	},
	{
		displayName: 'Category Name or ID',
		name: 'categoryId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getCategories' },
		default: '',
		required: true,
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show: { resource: ['transaction'], operation: ['getManyByCategory'] } },
	},
	{
		displayName: 'Payee Name or ID',
		name: 'payeeId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getPayees' },
		default: '',
		required: true,
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show: { resource: ['transaction'], operation: ['getManyByPayee'] } },
	},
	{
		displayName: 'Month',
		name: 'month',
		type: 'dateTime',
		default: '',
		required: true,
		description: 'Only the year and month are used',
		displayOptions: { show: { resource: ['transaction'], operation: ['getManyByMonth'] } },
	},
	{
		displayName: 'Since',
		name: 'sinceDate',
		type: 'dateTime',
		default: '',
		description: 'Only return transactions on or after this date',
		displayOptions: {
			show: {
				resource: ['transaction'],
				operation: ['getMany', 'getManyByCategory', 'getManyByPayee'],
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
		displayOptions: { show: { resource: ['transaction'], operation: ['create'] } },
	},
	{
		displayName: 'Amount',
		name: 'amount',
		type: 'number',
		required: true,
		typeOptions: { numberPrecision: 3 },
		default: 0,
		description: 'Transaction amount in currency units. Negative for outflow, positive for inflow.',
		displayOptions: { show: { resource: ['transaction'], operation: ['create'] } },
	},
	{
		displayName: 'Date',
		name: 'date',
		type: 'dateTime',
		required: true,
		default: '',
		description: 'Date of the transaction. Cannot be in the future.',
		displayOptions: { show: { resource: ['transaction'], operation: ['create'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		default: {},
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['transaction'], operation: ['create'] } },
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
				displayName: 'Cleared',
				name: 'cleared',
				type: 'options',
				options: [
					{ name: 'Cleared', value: 'cleared' },
					{ name: 'Uncleared', value: 'uncleared' },
					{ name: 'Reconciled', value: 'reconciled' },
				],
				default: 'uncleared',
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
		displayOptions: { show: { resource: ['transaction'], operation: ['update'] } },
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
				displayName: 'Cleared',
				name: 'cleared',
				type: 'options',
				options: [
					{ name: 'Cleared', value: 'cleared' },
					{ name: 'Uncleared', value: 'uncleared' },
					{ name: 'Reconciled', value: 'reconciled' },
				],
				default: 'uncleared',
			},
			{
				displayName: 'Date',
				name: 'date',
				type: 'dateTime',
				default: '',
				description: 'Date of the transaction. Cannot be in the future.',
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
		displayName: 'Transactions JSON',
		name: 'transactionsJson',
		type: 'json',
		default:
			'[\n  {\n    "date": "2025-08-31",\n    "amount": 0,\n    "account_id": "account id",\n    "memo": "Memo text",\n    "cleared": "cleared",\n    "payee_id": "payee id",\n    "category_id": "category id",\n    "payee_name": "payee name"\n  },\n  {\n    "date": "2025-08-31",\n    "amount": 0,\n    "account_id": "account id",\n    "memo": "Memo text",\n    "cleared": "cleared",\n    "payee_id": "payee id",\n    "category_id": "category id",\n    "payee_name": "payee name"\n  }\n]',
		description:
			'Array of transaction objects. Amounts are in currency units and converted to milliunits automatically.',
		displayOptions: { show: { resource: ['transaction'], operation: ['createMany'] } },
	},
];
