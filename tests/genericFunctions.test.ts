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
});

describe('toIsoDate', () => {
	it('extracts yyyy-MM-dd from ISO datetimes', () => {
		expect(toIsoDate('2026-01-03T14:51:00.000+11:00')).toBe('2026-01-03');
		expect(toIsoDate('2026-01-03')).toBe('2026-01-03');
	});
	it('throws on non-ISO input', () => {
		expect(() => toIsoDate('01/03/2026')).toThrow();
		expect(() => toIsoDate('')).toThrow();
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
