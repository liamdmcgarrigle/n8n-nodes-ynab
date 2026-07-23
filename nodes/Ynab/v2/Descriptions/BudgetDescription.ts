import type { INodeProperties } from 'n8n-workflow';

export const budgetOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get budget details',
				description: 'Get budget details including accounts and categories',
			},
			{
				name: 'Get Settings',
				value: 'getSettings',
				action: 'Get budget settings',
				description: 'Get budget settings such as currency and date format',
			},
		],
		default: 'get',
		displayOptions: { show: { resource: ['budget'] } },
	},
];

export const budgetFields: INodeProperties[] = [];
