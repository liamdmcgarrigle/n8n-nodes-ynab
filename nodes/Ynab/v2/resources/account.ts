import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { applyLimit, toMilliunits, ynabApiRequest } from '../../GenericFunctions';

export async function executeAccount(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'getMany') {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/accounts`);
		return applyLimit(response.data.accounts as IDataObject[], returnAll, limit);
	}
	if (operation === 'get') {
		const accountId = this.getNodeParameter('accountId', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/accounts/${accountId}`,
		);
		return response.data.account as IDataObject;
	}
	if (operation === 'create') {
		const body = {
			account: {
				name: this.getNodeParameter('accountName', itemIndex) as string,
				type: this.getNodeParameter('accountType', itemIndex) as string,
				balance: toMilliunits(this.getNodeParameter('balance', itemIndex) as number),
			},
		};
		const response = await ynabApiRequest.call(this, 'POST', `/budgets/${budgetId}/accounts`, body);
		return response.data.account as IDataObject;
	}
	throw new NodeOperationError(this.getNode(), `Unsupported account operation "${operation}"`, {
		itemIndex,
	});
}
