import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	applyLimit,
	extractArray,
	extractRecord,
	toIsoDate,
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

function buildScheduledTransactionFields(
	this: IExecuteFunctions,
	fields: IDataObject,
	itemIndex: number,
): IDataObject {
	const scheduledTransaction: IDataObject = {};
	if (fields.accountId) scheduledTransaction.account_id = fields.accountId;
	if (fields.amount !== undefined && fields.amount !== null && fields.amount !== '') {
		scheduledTransaction.amount = toMilliunits(fields.amount as number);
	}
	if (fields.date) {
		scheduledTransaction.date = isoDateOrThrow.call(this, fields.date as string, itemIndex);
	}
	if (fields.payeeId) scheduledTransaction.payee_id = fields.payeeId;
	if (fields.payeeName) scheduledTransaction.payee_name = fields.payeeName;
	if (fields.categoryId) scheduledTransaction.category_id = fields.categoryId;
	if (fields.memo) scheduledTransaction.memo = fields.memo;
	if (fields.frequency) scheduledTransaction.frequency = fields.frequency;
	const subtransactions = convertSubtransactions(fields.subtransactions as IDataObject);
	if (subtransactions) scheduledTransaction.subtransactions = subtransactions;
	return scheduledTransaction;
}

export async function executeScheduledTransaction(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
	budgetId: string,
): Promise<IDataObject | IDataObject[]> {
	if (operation === 'getMany') {
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		const limit = returnAll ? 0 : (this.getNodeParameter('limit', itemIndex) as number);
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/scheduled_transactions`,
		);
		return applyLimit(extractArray(response, 'scheduled_transactions'), returnAll, limit);
	}

	if (operation === 'get') {
		const scheduledTransactionId = this.getNodeParameter(
			'scheduledTransactionId',
			itemIndex,
		) as string;
		const response = await ynabApiRequest.call(
			this,
			'GET',
			`/budgets/${budgetId}/scheduled_transactions/${scheduledTransactionId}`,
		);
		return extractRecord(response, 'scheduled_transaction');
	}

	if (operation === 'create') {
		const additionalFields = this.getNodeParameter(
			'additionalFields',
			itemIndex,
			{},
		) as IDataObject;
		const scheduledTransaction = buildScheduledTransactionFields.call(
			this,
			{
				...additionalFields,
				accountId: this.getNodeParameter('accountId', itemIndex),
				amount: this.getNodeParameter('amount', itemIndex),
				date: this.getNodeParameter('date', itemIndex),
				frequency: this.getNodeParameter('frequency', itemIndex),
			},
			itemIndex,
		);
		const response = await ynabApiRequest.call(
			this,
			'POST',
			`/budgets/${budgetId}/scheduled_transactions`,
			{ scheduled_transaction: scheduledTransaction },
		);
		return extractRecord(response, 'scheduled_transaction');
	}

	if (operation === 'update') {
		const scheduledTransactionId = this.getNodeParameter(
			'scheduledTransactionId',
			itemIndex,
		) as string;
		const updateFields = this.getNodeParameter('updateFields', itemIndex, {}) as IDataObject;
		const scheduledTransaction = buildScheduledTransactionFields.call(
			this,
			updateFields,
			itemIndex,
		);
		if (!Object.keys(scheduledTransaction).length) {
			throw new NodeOperationError(this.getNode(), 'Please add at least one update field', {
				itemIndex,
			});
		}
		const response = await ynabApiRequest.call(
			this,
			'PUT',
			`/budgets/${budgetId}/scheduled_transactions/${scheduledTransactionId}`,
			{ scheduled_transaction: scheduledTransaction },
		);
		return extractRecord(response, 'scheduled_transaction');
	}

	if (operation === 'deleteScheduledTransaction') {
		const scheduledTransactionId = this.getNodeParameter(
			'scheduledTransactionId',
			itemIndex,
		) as string;
		const response = await ynabApiRequest.call(
			this,
			'DELETE',
			`/budgets/${budgetId}/scheduled_transactions/${scheduledTransactionId}`,
		);
		return extractRecord(response, 'scheduled_transaction');
	}

	throw new NodeOperationError(
		this.getNode(),
		`Unsupported scheduledTransaction operation "${operation}"`,
		{ itemIndex },
	);
}
