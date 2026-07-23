import type { INodeProperties } from 'n8n-workflow';

export const payeeLocationOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many payee locations',
				description: 'Retrieve a list of payee locations',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a payee location',
				description: 'Retrieve a single payee location',
			},
			{
				name: 'Get by Payee',
				value: 'getByPayee',
				action: 'Get payee locations for a payee',
				description: 'Get payee locations for a payee',
			},
		],
		default: 'getMany',
		displayOptions: { show: { resource: ['payeeLocation'] } },
	},
];

export const payeeLocationFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['payeeLocation'], operation: ['getMany', 'getByPayee'] } },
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
				resource: ['payeeLocation'],
				operation: ['getMany', 'getByPayee'],
				returnAll: [false],
			},
		},
	},
	{
		displayName: 'Location ID',
		name: 'locationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['payeeLocation'], operation: ['get'] } },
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
		displayOptions: { show: { resource: ['payeeLocation'], operation: ['getByPayee'] } },
	},
];
