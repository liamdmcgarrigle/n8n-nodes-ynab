import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { applyLimit, toIsoMonth, ynabApiRequest } from '../../GenericFunctions';

export async function executeMonth(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'getMany') {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/months`);
		return applyLimit(response.data.months as IDataObject[], returnAll, limit);
	}
	if (operation === 'get') {
		let month: string;
		try {
			month = toIsoMonth(this.getNodeParameter('month', itemIndex) as string);
		} catch (error) {
			throw new NodeOperationError(this.getNode(), (error as Error).message, { itemIndex });
		}
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/months/${month}`);
		return response.data.month as IDataObject;
	}
	throw new NodeOperationError(this.getNode(), `Unsupported month operation "${operation}"`, {
		itemIndex,
	});
}
