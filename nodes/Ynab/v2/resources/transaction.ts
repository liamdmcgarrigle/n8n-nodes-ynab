import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	applyLimit,
	extractArray,
	extractRecord,
	toIsoDate,
	toIsoMonth,
	toMilliunits,
	ynabApiRequest,
} from '../../GenericFunctions';

function isoDateOrThrow(this: IExecuteFunctions, value: string, itemIndex: number): string {
	try {
		return toIsoDate(value);
	} catch (error) {
		throw new NodeOperationError(this.getNode(), (error as Error).message, { itemIndex });
	}
}

function convertSubtransactions(collection: IDataObject | undefined): IDataObject[] | undefined {
	const subtransactions = (collection as IDataObject | undefined)?.subtransactionFields as
		| IDataObject[]
		| undefined;
	if (!subtransactions?.length) return undefined;
	return subtransactions.map((subtransaction) => ({
		...subtransaction,
		amount: toMilliunits(subtransaction.amount as number),
	}));
}

function buildTransactionFields(
	this: IExecuteFunctions,
	fields: IDataObject,
	itemIndex: number,
): IDataObject {
	const transaction: IDataObject = {};
	if (fields.accountId) transaction.account_id = fields.accountId;
	if (fields.amount !== undefined && fields.amount !== null && fields.amount !== '') {
		transaction.amount = toMilliunits(fields.amount as number);
	}
	if (fields.date) transaction.date = isoDateOrThrow.call(this, fields.date as string, itemIndex);
	if (fields.payeeId) transaction.payee_id = fields.payeeId;
	if (fields.payeeName) transaction.payee_name = fields.payeeName;
	if (fields.categoryId) transaction.category_id = fields.categoryId;
	if (fields.cleared) transaction.cleared = fields.cleared;
	if (fields.memo) transaction.memo = fields.memo;
	const subtransactions = convertSubtransactions(fields.subtransactions as IDataObject);
	if (subtransactions) transaction.subtransactions = subtransactions;
	return transaction;
}

export async function executeTransaction(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	const listEndpoints: Record<string, () => string> = {
		getMany: () => `/budgets/${budgetId}/transactions`,
		getManyByCategory: () =>
			`/budgets/${budgetId}/categories/${this.getNodeParameter('categoryId', itemIndex)}/transactions`,
		getManyByPayee: () =>
			`/budgets/${budgetId}/payees/${this.getNodeParameter('payeeId', itemIndex)}/transactions`,
		getManyByMonth: () =>
			`/budgets/${budgetId}/months/${toIsoMonth(this.getNodeParameter('month', itemIndex) as string)}/transactions`,
	};

	if (operation in listEndpoints) {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const qs: IDataObject = {};
		if (operation !== 'getManyByMonth') {
			const sinceDate = this.getNodeParameter('sinceDate', itemIndex, '') as string;
			if (sinceDate) qs.since_date = isoDateOrThrow.call(this, sinceDate, itemIndex);
		}
		const response = await ynabApiRequest.call(
			this,
			'GET',
			listEndpoints[operation](),
			undefined,
			qs,
		);
		return applyLimit(extractArray(response, 'transactions'), returnAll, limit);
	}

	if (operation === 'get') {
		const transactionId = this.getNodeParameter('transactionId', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/transactions/${transactionId}`,
		);
		return extractRecord(response, 'transaction');
	}

	if (operation === 'create') {
		const additionalFields = this.getNodeParameter(
			'additionalFields',
			itemIndex,
			{},
		) as IDataObject;
		const transaction = buildTransactionFields.call(
			this,
			{
				...additionalFields,
				accountId: this.getNodeParameter('accountId', itemIndex),
				amount: this.getNodeParameter('amount', itemIndex),
				date: this.getNodeParameter('date', itemIndex),
			},
			itemIndex,
		);
		const response = await ynabApiRequest.call(this, 'POST', `/budgets/${budgetId}/transactions`, {
			transaction,
		});
		return extractRecord(response, 'transaction');
	}

	if (operation === 'createMany') {
		const jsonInput = this.getNodeParameter('transactionsJson', itemIndex) as string;
		let parsed: IDataObject[];
		try {
			parsed = JSON.parse(jsonInput);
		} catch {
			throw new NodeOperationError(this.getNode(), 'Transactions JSON is not valid JSON', {
				itemIndex,
			});
		}
		if (!Array.isArray(parsed)) {
			throw new NodeOperationError(this.getNode(), 'Transactions JSON must be an array', {
				itemIndex,
			});
		}
		const transactions = parsed.map((transaction, idx) => {
			if (typeof transaction.amount !== 'number') {
				throw new NodeOperationError(
					this.getNode(),
					`Transaction at index ${idx} is missing a numeric "amount"`,
					{ itemIndex },
				);
			}
			const converted: IDataObject = {
				...transaction,
				amount: toMilliunits(transaction.amount),
			};
			if (Array.isArray(transaction.subtransactions)) {
				converted.subtransactions = (transaction.subtransactions as IDataObject[]).map(
					(subtransaction) => ({
						...subtransaction,
						amount: toMilliunits(subtransaction.amount as number),
					}),
				);
			}
			return converted;
		});
		const response = await ynabApiRequest.call(this, 'POST', `/budgets/${budgetId}/transactions`, {
			transactions,
		});
		return extractArray(response, 'transactions');
	}

	if (operation === 'update') {
		const transactionId = this.getNodeParameter('transactionId', itemIndex) as string;
		const updateFields = this.getNodeParameter('updateFields', itemIndex, {}) as IDataObject;
		const transaction = buildTransactionFields.call(this, updateFields, itemIndex);
		if (!Object.keys(transaction).length) {
			throw new NodeOperationError(this.getNode(), 'Please add at least one update field', {
				itemIndex,
			});
		}
		const response = await ynabApiRequest.call(
			this,
			'PUT',
			`/budgets/${budgetId}/transactions/${transactionId}`,
			{ transaction },
		);
		return extractRecord(response, 'transaction');
	}

	if (operation === 'deleteTransaction') {
		const transactionId = this.getNodeParameter('transactionId', itemIndex) as string;
		const response = await ynabApiRequest.call(
			this,
			'DELETE',
			`/budgets/${budgetId}/transactions/${transactionId}`,
		);
		return extractRecord(response, 'transaction');
	}

	throw new NodeOperationError(this.getNode(), `Unsupported transaction operation "${operation}"`, {
		itemIndex,
	});
}
