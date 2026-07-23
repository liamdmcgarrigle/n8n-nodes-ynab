import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { applyLimit, ynabApiRequest } from '../../GenericFunctions';

export async function executePayee(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'getMany') {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/payees`);
		return applyLimit(response.data.payees as IDataObject[], returnAll, limit);
	}
	if (operation === 'get') {
		const payeeId = this.getNodeParameter('payeeId', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/payees/${payeeId}`,
		);
		return response.data.payee as IDataObject;
	}
	if (operation === 'update') {
		const payeeId = this.getNodeParameter('payeeId', itemIndex) as string;
		const name = this.getNodeParameter('name', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'PATCH',
			`/budgets/${budgetId}/payees/${payeeId}`,
			{ payee: { name } },
		);
		return response.data.payee as IDataObject;
	}
	throw new NodeOperationError(this.getNode(), `Unsupported payee operation "${operation}"`, {
		itemIndex,
	});
}
