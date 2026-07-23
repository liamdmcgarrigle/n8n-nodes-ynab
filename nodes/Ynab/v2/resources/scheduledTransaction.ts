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

// Note: the YNAB API's SaveScheduledTransaction schema has no subtransactions
// property — split scheduled transactions cannot be created or updated.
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
	// Collection fields are only present when the user added them, so key
	// presence (not truthiness) decides what gets sent: an empty memo clears the
	// memo, and an empty payee/category ID unsets it (both are uuid|null in the
	// API schema, so '' must be converted to null).
	if ('payeeId' in fields) scheduledTransaction.payee_id = fields.payeeId || null;
	if (fields.payeeName) scheduledTransaction.payee_name = fields.payeeName;
	if ('categoryId' in fields) scheduledTransaction.category_id = fields.categoryId || null;
	if ('memo' in fields) scheduledTransaction.memo = fields.memo;
	if (fields.frequency) scheduledTransaction.frequency = fields.frequency;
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
			throw new NodeOperationError(this.getNode(), 'Please set at least one update field', {
				itemIndex,
			});
		}
		// The PUT body (SaveScheduledTransaction) requires account_id and date, so a
		// partial update without them would be rejected with a 400. Pre-fetch the
		// existing record to backfill the required fields the user did not supply.
		// date_next (the next occurrence) is used as the date fallback because
		// date_first may lie in the past, which the API rejects for saves.
		if (!scheduledTransaction.account_id || !scheduledTransaction.date) {
			const existing = extractRecord(
				await ynabApiRequest.call(
					this,
					'GET',
					`/budgets/${budgetId}/scheduled_transactions/${scheduledTransactionId}`,
				),
				'scheduled_transaction',
			);
			if (!scheduledTransaction.account_id) scheduledTransaction.account_id = existing.account_id;
			if (!scheduledTransaction.date) scheduledTransaction.date = existing.date_next;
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
