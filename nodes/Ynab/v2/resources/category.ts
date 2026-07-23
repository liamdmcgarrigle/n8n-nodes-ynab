import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	applyLimit,
	extractArray,
	extractRecord,
	toIsoMonth,
	ynabApiRequest,
} from '../../GenericFunctions';

export async function executeCategory(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'getMany') {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(this, 'GET', `/budgets/${budgetId}/categories`);
		const categories: IDataObject[] = [];
		for (const group of extractArray(response, 'category_groups')) {
			for (const category of (group.categories as IDataObject[]) ?? []) {
				categories.push({ ...category, category_group_name: group.name });
			}
		}
		return applyLimit(categories, returnAll, limit);
	}
	if (operation === 'get') {
		const categoryId = this.getNodeParameter('categoryId', itemIndex) as string;
		const additionalFields = this.getNodeParameter(
			'additionalFields',
			itemIndex,
			{},
		) as IDataObject;
		let endpoint = `/budgets/${budgetId}/categories/${categoryId}`;
		if (additionalFields.month) {
			let month: string;
			try {
				month = toIsoMonth(additionalFields.month as string);
			} catch (error) {
				throw new NodeOperationError(this.getNode(), (error as Error).message, { itemIndex });
			}
			endpoint = `/budgets/${budgetId}/months/${month}/categories/${categoryId}`;
		}
		const response = await ynabApiRequest.call(this, 'GET', endpoint);
		return extractRecord(response, 'category');
	}
	if (operation === 'update') {
		const categoryId = this.getNodeParameter('categoryId', itemIndex) as string;
		const updateFields = this.getNodeParameter('updateFields', itemIndex, {}) as IDataObject;
		const category: IDataObject = {};
		if (updateFields.name) category.name = updateFields.name;
		if (updateFields.note) category.note = updateFields.note;
		if (!Object.keys(category).length) {
			throw new NodeOperationError(
				this.getNode(),
				'Please add at least one update field (Name or Note)',
				{ itemIndex },
			);
		}
		const response = await ynabApiRequest.call(
			this,
			'PATCH',
			`/budgets/${budgetId}/categories/${categoryId}`,
			{ category },
		);
		return extractRecord(response, 'category');
	}
	throw new NodeOperationError(this.getNode(), `Unsupported category operation "${operation}"`, {
		itemIndex,
	});
}
