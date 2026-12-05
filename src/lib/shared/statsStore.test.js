import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '$lib/testing/memoryStore.js';
import { StatsStore, applyIncrements, statsKey } from './statsStore.js';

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
});
