import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { applyLimit, extractArray, extractRecord, ynabApiRequest } from '../../GenericFunctions';

export async function executePayeeLocation(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'getMany') {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/payee_locations`);
		return applyLimit(extractArray(response, 'payee_locations'), returnAll, limit);
	}
	if (operation === 'get') {
		const locationId = this.getNodeParameter('locationId', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/payee_locations/${locationId}`,
		);
		return extractRecord(response, 'payee_location');
	}
	if (operation === 'getByPayee') {
		const payeeId = this.getNodeParameter('payeeId', itemIndex) as string;
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/payees/${payeeId}/payee_locations`,
		);
		return applyLimit(extractArray(response, 'payee_locations'), returnAll, limit);
	}
	throw new NodeOperationError(
		this.getNode(),
		`Unsupported payee location operation "${operation}"`,
		{ itemIndex },
	);
}
