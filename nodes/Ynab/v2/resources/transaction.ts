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

function isoMonthOrThrow(this: IExecuteFunctions, value: string, itemIndex: number): string {
	try {
		return toIsoMonth(value);
	} catch (error) {
		throw new NodeOperationError(this.getNode(), (error as Error).message, { itemIndex });
	}
}

function convertSubtransactions(collection: IDataObject | undefined): IDataObject[] | undefined {
	const subtransactions = (collection as IDataObject | undefined)?.subtransactionFields as
		| IDataObject[]
		| undefined;
	if (!subtransactions?.length) return undefined;
	return subtransactions.map((subtransaction, index) => {
		if (!Number.isFinite(subtransaction.amount)) {
			// Plain Error: the router wraps it in a NodeOperationError with the itemIndex.
			throw new Error(`Sub transaction at index ${index} must have a finite numeric amount`);
		}
		const converted: IDataObject = {
			...subtransaction,
			amount: toMilliunits(subtransaction.amount as number),
		};
		// payee_id/category_id are typed uuid|null in the API schema, so an empty
		// string is invalid; drop empty optional fields instead of sending ''.
		for (const key of ['payee_id', 'payee_name', 'category_id', 'memo']) {
			if (converted[key] === '') delete converted[key];
		}
		return converted;
	});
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
	// Collection fields are only present when the user added them, so key
	// presence (not truthiness) decides what gets sent: an empty memo clears the
	// memo, and an empty payee/category ID unsets it (both are uuid|null in the
	// API schema, so '' must be converted to null).
	if ('payeeId' in fields) transaction.payee_id = fields.payeeId || null;
	if (fields.payeeName) transaction.payee_name = fields.payeeName;
	if ('categoryId' in fields) transaction.category_id = fields.categoryId || null;
	if (fields.cleared) transaction.cleared = fields.cleared;
	if ('memo' in fields) transaction.memo = fields.memo;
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
			`/budgets/${budgetId}/months/${isoMonthOrThrow.call(this, this.getNodeParameter('month', itemIndex) as string, itemIndex)}/transactions`,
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
		// Expressions may resolve to an actual array rather than a JSON string, so
		// accept both.
		const raw = this.getNodeParameter('transactionsJson', itemIndex);
		let parsed: IDataObject[];
		if (Array.isArray(raw)) {
			parsed = raw as IDataObject[];
		} else if (typeof raw === 'string') {
			try {
				parsed = JSON.parse(raw);
			} catch {
				throw new NodeOperationError(this.getNode(), 'Transactions JSON is not valid JSON', {
					itemIndex,
				});
			}
		} else {
			throw new NodeOperationError(
				this.getNode(),
				'Transactions JSON must be a JSON string or an array',
				{ itemIndex },
			);
		}
		if (!Array.isArray(parsed)) {
			throw new NodeOperationError(this.getNode(), 'Transactions JSON must be an array', {
				itemIndex,
			});
		}
		if (!parsed.length) {
			throw new NodeOperationError(
				this.getNode(),
				'Transactions JSON must contain at least one transaction',
				{ itemIndex },
			);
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
					(subtransaction, subIdx) => {
						if (!Number.isFinite(subtransaction.amount)) {
							throw new NodeOperationError(
								this.getNode(),
								`Transaction at index ${idx}: subtransaction at index ${subIdx} must have a finite numeric "amount"`,
								{ itemIndex },
							);
						}
						return {
							...subtransaction,
							amount: toMilliunits(subtransaction.amount as number),
						};
					},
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
			throw new NodeOperationError(this.getNode(), 'Please set at least one update field', {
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
