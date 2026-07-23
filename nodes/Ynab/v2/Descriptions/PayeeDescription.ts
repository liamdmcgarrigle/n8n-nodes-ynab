import type { INodeProperties } from 'n8n-workflow';

export const payeeOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many payees',
				description: 'Retrieve a list of payees',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a payee',
				description: 'Retrieve a single payee',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a payee',
				description: 'Update a payee',
			},
		],
		default: 'getMany',
		displayOptions: { show: { resource: ['payee'] } },
	},
];

export const payeeFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['payee'], operation: ['getMany'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['payee'], operation: ['getMany'], returnAll: [false] } },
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
		displayOptions: { show: { resource: ['payee'], operation: ['get', 'update'] } },
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		default: '',
		required: true,
		description: 'Payee name (YNAB only supports renaming)',
		displayOptions: { show: { resource: ['payee'], operation: ['update'] } },
	},
];
