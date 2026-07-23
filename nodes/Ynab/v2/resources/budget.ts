import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { extractRecord, ynabApiRequest } from '../../GenericFunctions';

export async function executeBudget(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'get') {
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}`);
		return extractRecord(response, 'budget');
	}
	if (operation === 'getSettings') {
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/settings`);
		return extractRecord(response, 'settings');
	}
	throw new NodeOperationError(this.getNode(), `Unsupported budget operation "${operation}"`, {
		itemIndex,
	});
}
