import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '#lib/testing/memoryStore.js';
import { StatsStore, TOP_LIMIT, applyIncrements, statsKey } from './statsStore.js';

const DEC = Date.UTC(2026, 11, 5);

describe('statistiques mensuelles anonymes', () => {
	it('incréments simples et par discipline', () => {
		expect(
			applyIncrements({ alerts: 2 }, { alerts: 3, 'mandates.tir18m': 2, 'clicks.nature': 0 })
		).toEqual({
			alerts: 5,
			mandates: { tir18m: 2 }
		});
	});

	it('20 incréments simultanés : aucun n’est perdu', async () => {
		const store = createMemoryStore({});
		await Promise.all(
			Array.from({ length: 20 }, () =>
				new StatsStore(store, { retryDelayMs: 20 }).increment({ 'clicks.tir18m': 1 }, DEC)
			)
		);
		expect(store.read(statsKey(DEC))).toEqual({ clicks: { tir18m: 20 } });
	});

	it('liste des mois, du plus ancien au plus récent', async () => {
		const store = createMemoryStore({
			'stats/2026-12.json': { alerts: 4 },
			'stats/2026-11.json': { alerts: 1 },
			'settings.json': {}
		});
		expect(await new StatsStore(store).months()).toEqual([
			{ month: '2026-11', alerts: 1 },
			{ month: '2026-12', alerts: 4 }
		]);
	});

	it('fiche du mandat cliqué : créée puis complétée', () => {
		const mandate = { href: 'u1', title: 'Pau (64)', date: '- 13/12/2026', category: 'tir18m' };
		const once = applyIncrements({}, { 'clicks.tir18m': 1 }, mandate);
		expect(applyIncrements(once, {}, mandate).top).toEqual({
			u1: { t: 'Pau (64)', d: '- 13/12/2026', c: 'tir18m', n: 2 }
		});
	});

	it('au plus TOP_LIMIT mandats par mois', () => {
		const top = Object.fromEntries(
			Array.from({ length: TOP_LIMIT }, (_, i) => [`u${i}`, { t: '', d: '', c: null, n: 1 }])
		);
		const next = applyIncrements({ top }, {}, { href: 'nouveau', title: 'x' });
		expect(Object.keys(next.top)).toHaveLength(TOP_LIMIT);
		expect(applyIncrements({ top }, {}, { href: 'u3' }).top.u3.n).toBe(2);
	});
});
