import { INodeProperties } from "n8n-workflow";

export const budgetOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Budget Details',
				value: 'budgetDetails',
				action: 'Budget details',
				description: 'View authenticated budgets details including all accounts and categories',
			},
			{
				name: 'Budget Settings',
				value: 'budgetSettings',
				action: 'List budget settings',

			},

		],
		default: 'budgetDetails',
		displayOptions: {
			show: {
				resource: [
					'budget',
				]
			},
		},
	},
]
