import { describe, expect, it } from 'vitest';
import { applyLimit, toIsoDate, toIsoMonth, toMilliunits } from '../nodes/Ynab/GenericFunctions';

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
