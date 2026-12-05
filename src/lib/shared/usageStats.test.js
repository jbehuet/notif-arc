import { describe, expect, it } from 'vitest';
import { clickRate, subscriberCounts, sumGroup, topMandates } from './usageStats.js';

const t = (s) => Date.parse(s);

describe('subscriberCounts', () => {
	it('compte les confirmés présents à la fin de chaque mois', () => {
		const subs = [
			{ status: 'confirmed', confirmedAt: t('2026-09-10') },
			{ status: 'confirmed', ts: t('2026-08-01') }, // ancien, sans confirmedAt
			{ status: 'unsubscribed', confirmedAt: t('2026-09-05'), unsubscribedAt: t('2026-11-02') },
			{
				status: 'unsubscribed',
				anonymized: true,
				confirmedAt: t('2026-09-01'),
				anonymizedAt: t('2026-10-15')
			},
			{ status: 'pending', ts: t('2026-09-01') },
			{ status: 'unsubscribed', confirmedAt: t('2026-09-01') } // sans date de départ
		];
		expect(
			subscriberCounts(
				subs,
				['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'],
				t('2026-12-05')
			)
		).toEqual([1, 4, 3, 2, 2]);
	});
});

describe('clickRate', () => {
	it('donne des clics pour 100 alertes', () => {
		expect(clickRate(12, 40)).toBe(30);
		expect(clickRate(3, 0)).toBeNull();
	});
});

describe('topMandates', () => {
	it('additionne les mois et trie par clics', () => {
		const months = [
			{ top: { a: { t: 'Pau (64)', d: 'x', c: 'salle', n: 2 }, b: { t: 'Dax (40)', n: 1 } } },
			{ top: { b: { t: 'Dax (40)', n: 5 } } },
			{}
		];
		const top = topMandates(months);
		expect(top.map((m) => [m.href, m.clicks])).toEqual([
			['b', 6],
			['a', 2]
		]);
		expect(top[1]).toMatchObject({ title: 'Pau (64)', category: 'salle' });
	});
});

describe('sumGroup', () => {
	it('additionne un groupe sur plusieurs mois', () => {
		expect(
			sumGroup([{ reasons: { trop: 1 } }, { reasons: { trop: 2, autre: 1 } }], 'reasons')
		).toEqual({ trop: 3, autre: 1 });
	});
});
