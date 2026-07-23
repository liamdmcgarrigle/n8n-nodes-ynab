import type { INodeProperties } from 'n8n-workflow';

export const accountOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many accounts',
				description: 'Retrieve a list of accounts',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get an account',
				description: 'Retrieve a single account',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create an account',
				description: 'Create a new account',
			},
		],
		default: 'getMany',
		displayOptions: { show: { resource: ['account'] } },
	},
];

export const accountFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['account'], operation: ['getMany'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['account'], operation: ['getMany'], returnAll: [false] } },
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
		displayOptions: { show: { resource: ['account'], operation: ['get'] } },
	},
	{
		displayName: 'Account Name',
		name: 'accountName',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['account'], operation: ['create'] } },
	},
	{
		displayName: 'Balance',
		name: 'balance',
		type: 'number',
		default: 0,
		required: true,
		typeOptions: { numberPrecision: 2 },
		description: 'Starting balance of the account in currency units',
		displayOptions: { show: { resource: ['account'], operation: ['create'] } },
	},
	{
		displayName: 'Account Type',
		name: 'accountType',
		type: 'options',
		default: 'checking',
		required: true,
		// eslint-disable-next-line n8n-nodes-base/node-param-options-type-unsorted-items
		options: [
			{
				name: 'Checking',
				value: 'checking',
			},
			{
				name: 'Savings',
				value: 'savings',
			},
			{
				name: 'Cash',
				value: 'cash',
			},
			{
				name: 'Credit Card',
				value: 'creditCard',
			},
			{
				name: 'Line of Credit',
				value: 'lineOfCredit',
			},
			{
				name: 'Other Asset',
				value: 'otherAsset',
			},
			{
				name: 'Other Liability',
				value: 'otherLiability',
			},
			{
				name: 'Mortgage',
				value: 'mortgage',
			},
			{
				name: 'Auto Loan',
				value: 'autoLoan',
			},
			{
				name: 'Student Loan',
				value: 'studentLoan',
			},
			{
				name: 'Personal Loan',
				value: 'personalLoan',
			},
			{
				name: 'Medical Debt',
				value: 'medicalDebt',
			},
			{
				name: 'Other Debt',
				value: 'otherDebt',
			},
		],
		displayOptions: { show: { resource: ['account'], operation: ['create'] } },
	},
];
