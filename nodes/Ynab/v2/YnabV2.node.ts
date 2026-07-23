import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeBaseDescription,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { getAccounts, getBudgetId, getCategories, getPayees } from '../GenericFunctions';
import { accountFields, accountOperations } from './Descriptions/AccountDescription';
import { budgetFields, budgetOperations } from './Descriptions/BudgetDescription';
import { categoryFields, categoryOperations } from './Descriptions/CategoryDescription';
import { monthFields, monthOperations } from './Descriptions/MonthDescription';
import {
	payeeLocationFields,
	payeeLocationOperations,
} from './Descriptions/PayeeLocationDescription';
import { payeeFields, payeeOperations } from './Descriptions/PayeeDescription';
import {
	scheduledTransactionFields,
	scheduledTransactionOperations,
} from './Descriptions/ScheduledTransactionDescription';
import { transactionFields, transactionOperations } from './Descriptions/TransactionDescription';
import { executeAccount } from './resources/account';
import { executeBudget } from './resources/budget';
import { executeCategory } from './resources/category';
import { executeMonth } from './resources/month';
import { executePayeeLocation } from './resources/payeeLocation';
import { executePayee } from './resources/payee';
import { executeScheduledTransaction } from './resources/scheduledTransaction';
import { executeTransaction } from './resources/transaction';

const versionDescription: INodeTypeDescription = {
	displayName: 'YNAB',
	name: 'ynab',
	group: ['transform'],
	version: 2,
	subtitle: '={{ $parameter["operation"] + ": " + $parameter["resource"] }}',
	description: 'Node for automating YNAB budget',
	defaults: { name: 'YNAB' },
	usableAsTool: true,
	inputs: [NodeConnectionTypes.Main],
	outputs: [NodeConnectionTypes.Main],
	credentials: [{ name: 'ynabApi', required: true }],
	properties: [
		{
			displayName: 'Resource',
			name: 'resource',
			type: 'options',
			noDataExpression: true,
			options: [
				{ name: 'Account', value: 'account' },
				{ name: 'Budget', value: 'budget' },
				{ name: 'Category', value: 'category' },
				{ name: 'Month', value: 'month' },
				{ name: 'Payee', value: 'payee' },
				{ name: 'Payee Location', value: 'payeeLocation' },
				{ name: 'Scheduled Transaction', value: 'scheduledTransaction' },
				{ name: 'Transaction', value: 'transaction' },
			],
			default: 'budget',
		},
		...accountOperations,
		...accountFields,
		...budgetOperations,
		...budgetFields,
		...categoryOperations,
		...categoryFields,
		...monthOperations,
		...monthFields,
		...payeeOperations,
		...payeeFields,
		...payeeLocationOperations,
		...payeeLocationFields,
		...transactionOperations,
		...transactionFields,
		...scheduledTransactionOperations,
		...scheduledTransactionFields,
	],
};

// eslint-disable-next-line @n8n/community-nodes/icon-validation -- icon is supplied by baseDescription and merged in via VersionedNodeType at runtime (see Ynab.node.ts); the linter's static analysis can't follow the constructor-time spread merge.
export class YnabV2 implements INodeType {
	description: INodeTypeDescription;

	constructor(baseDescription: INodeTypeBaseDescription) {
		this.description = { ...baseDescription, ...versionDescription };
	}

	methods = {
		loadOptions: { getAccounts, getCategories, getPayees },
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		const budgetId = await getBudgetId(this);

		for (let i = 0; i < items.length; i++) {
			try {
				let responseData: IDataObject | IDataObject[];
				switch (resource) {
					case 'account':
						responseData = await executeAccount.call(this, operation, i, budgetId);
						break;
					case 'budget':
						responseData = await executeBudget.call(this, operation, i, budgetId);
						break;
					case 'category':
						responseData = await executeCategory.call(this, operation, i, budgetId);
						break;
					case 'month':
						responseData = await executeMonth.call(this, operation, i, budgetId);
						break;
					case 'payee':
						responseData = await executePayee.call(this, operation, i, budgetId);
						break;
					case 'payeeLocation':
						responseData = await executePayeeLocation.call(this, operation, i, budgetId);
						break;
					case 'scheduledTransaction':
						responseData = await executeScheduledTransaction.call(this, operation, i, budgetId);
						break;
					case 'transaction':
						responseData = await executeTransaction.call(this, operation, i, budgetId);
						break;
					default:
						throw new NodeOperationError(this.getNode(), `Unsupported resource "${resource}"`, {
							itemIndex: i,
						});
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(responseData),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					// YNAB's useful error text lands in NodeApiError/NodeOperationError's
					// `description`; `.message` is generic boilerplate, so prefer description.
					const errorDetails = error as {
						message?: string;
						description?: string | null;
						httpCode?: string | null;
					};
					returnData.push({
						json: {
							error: errorDetails.description ?? errorDetails.message,
							...(errorDetails.httpCode ? { httpCode: errorDetails.httpCode } : {}),
						},
						pairedItem: { item: i },
					});
					continue;
				}
				if (error instanceof NodeApiError || error instanceof NodeOperationError) {
					// Attach itemIndex if it wasn't already set at the throw site, so the
					// error can still be traced back to the failing item.
					error.context.itemIndex ??= i;
					// eslint-disable-next-line @n8n/community-nodes/require-node-api-error -- error is already a NodeApiError/NodeOperationError instance (checked above); re-throwing as-is is intentional, not a raw error leak.
					throw error;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
