import type { INodeProperties } from 'n8n-workflow';

export const monthOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many months',
				description: 'Retrieve a list of budget months',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a month',
				description: 'Retrieve a month detail including categories',
			},
		],
		default: 'getMany',
		displayOptions: { show: { resource: ['month'] } },
	},
];

export const monthFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['month'], operation: ['getMany'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['month'], operation: ['getMany'], returnAll: [false] } },
	},
	{
		displayName: 'Month',
		name: 'month',
		type: 'dateTime',
		default: '',
		required: true,
		description: 'Only the year and month are used',
		displayOptions: { show: { resource: ['month'], operation: ['get'] } },
	},
];
