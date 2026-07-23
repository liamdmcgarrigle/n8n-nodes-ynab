import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { applyLimit, extractArray, extractRecord, ynabApiRequest } from '../../GenericFunctions';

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
		return applyLimit(extractArray(response, 'payees'), returnAll, limit);
	}
	if (operation === 'get') {
		const payeeId = this.getNodeParameter('payeeId', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/payees/${payeeId}`,
		);
		return extractRecord(response, 'payee');
	}
	if (operation === 'update') {
		const payeeId = this.getNodeParameter('payeeId', itemIndex) as string;
		const name = this.getNodeParameter('name', itemIndex) as string;
		if (!name || !name.trim()) {
			throw new NodeOperationError(this.getNode(), 'Payee Name cannot be empty', { itemIndex });
		}
		const response = await ynabApiRequest.call(
			this,
			'PATCH',
			`/budgets/${budgetId}/payees/${payeeId}`,
			{ payee: { name } },
		);
		return extractRecord(response, 'payee');
	}
	throw new NodeOperationError(this.getNode(), `Unsupported payee operation "${operation}"`, {
		itemIndex,
	});
}
