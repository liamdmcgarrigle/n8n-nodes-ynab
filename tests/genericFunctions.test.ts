import { describe, expect, it } from 'vitest';
import {
	applyLimit,
	extractArray,
	extractRecord,
	toIsoDate,
	toIsoMonth,
	toMilliunits,
} from '../nodes/Ynab/GenericFunctions';

describe('toMilliunits', () => {
	it('rounds float artifacts to integers (issue #1)', () => {
		expect(toMilliunits(-128.14)).toBe(-128140);
		expect(-128.14 * 1000).not.toBe(-128140); // documents the bug being fixed
	});
	it('handles zero and whole values', () => {
		expect(toMilliunits(0)).toBe(0);
		expect(toMilliunits(25)).toBe(25000);
		expect(toMilliunits(-0.005)).toBe(-5);
	});
	it('throws on non-finite amounts', () => {
		expect(() => toMilliunits(NaN)).toThrow('Amount must be a finite number, got NaN');
		expect(() => toMilliunits(Infinity)).toThrow('Amount must be a finite number, got Infinity');
		expect(() => toMilliunits('12' as unknown as number)).toThrow('Amount must be a finite number');
	});
});

describe('toIsoDate', () => {
	it('extracts yyyy-MM-dd from ISO datetimes', () => {
		expect(toIsoDate('2026-01-03T14:51:00.000+11:00')).toBe('2026-01-03');
		expect(toIsoDate('2026-01-03')).toBe('2026-01-03');
	});
	it('throws on non-ISO input', () => {
		expect(() => toIsoDate('01/03/2026')).toThrow(
			'The date "01/03/2026" is not a valid ISO 8601 date',
		);
		expect(() => toIsoDate('')).toThrow('The date "" is not a valid ISO 8601 date');
	});
});

describe('toIsoMonth', () => {
	it('normalizes to first of month', () => {
		expect(toIsoMonth('2026-07-23T00:00:00Z')).toBe('2026-07-01');
	});
});

describe('applyLimit', () => {
	const records = [1, 2, 3, 4, 5];
	it('returns all when returnAll', () => {
		expect(applyLimit(records, true, 2)).toEqual(records);
	});
	it('slices to limit otherwise', () => {
		expect(applyLimit(records, false, 2)).toEqual([1, 2]);
	});
	it('returns all records when the limit exceeds the record count', () => {
		expect(applyLimit(records, false, 50)).toEqual(records);
	});
	it('ignores an invalid limit when returnAll is set', () => {
		expect(applyLimit(records, true, NaN)).toEqual(records);
	});
	it('throws on invalid limits when not returning all', () => {
		expect(() => applyLimit(records, false, 0)).toThrow('Limit must be a positive integer, got 0');
		expect(() => applyLimit(records, false, -1)).toThrow(
			'Limit must be a positive integer, got -1',
		);
		expect(() => applyLimit(records, false, NaN)).toThrow(
			'Limit must be a positive integer, got NaN',
		);
		expect(() => applyLimit(records, false, Infinity)).toThrow(
			'Limit must be a positive integer, got Infinity',
		);
		expect(() => applyLimit(records, false, '10' as unknown as number)).toThrow(
			'Limit must be a positive integer',
		);
	});
});

describe('extractRecord', () => {
	it('returns the record at the given key', () => {
		const response = { data: { account: { id: 'abc', name: 'Checking' } } };
		expect(extractRecord(response, 'account')).toEqual({ id: 'abc', name: 'Checking' });
	});
	it('throws when the key is missing', () => {
		const response = { data: {} };
		expect(() => extractRecord(response, 'account')).toThrow(
			'Unexpected YNAB API response: missing "account" in response data',
		);
	});
	it('throws when the key is null', () => {
		const response = { data: { account: null } };
		expect(() => extractRecord(response, 'account')).toThrow(
			'Unexpected YNAB API response: missing "account" in response data',
		);
	});
	it('throws when response.data is missing entirely', () => {
		const response = {};
		expect(() => extractRecord(response, 'account')).toThrow(
			'Unexpected YNAB API response: missing "account" in response data',
		);
	});
});

describe('extractArray', () => {
	it('returns the array at the given key', () => {
		const response = { data: { accounts: [{ id: 'abc' }, { id: 'def' }] } };
		expect(extractArray(response, 'accounts')).toEqual([{ id: 'abc' }, { id: 'def' }]);
	});
	it('throws when the key is not an array', () => {
		const response = { data: { accounts: { id: 'abc' } } };
		expect(() => extractArray(response, 'accounts')).toThrow(
			'Unexpected YNAB API response: expected "accounts" to be an array',
		);
	});
	it('throws when the key is missing', () => {
		const response = { data: {} };
		expect(() => extractArray(response, 'accounts')).toThrow(
			'Unexpected YNAB API response: expected "accounts" to be an array',
		);
	});
});
