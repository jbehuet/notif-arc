import { describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '../../src/lib/testing/memoryStore.js';
import { activityId, clickKey, sendsKey } from '../../src/lib/shared/activity.js';

const state = { store: null };
vi.mock('@netlify/blobs', () => ({ getStore: () => state.store }));
const { purgeLogs } = await import('../functions/clean-logs.mjs');

const DAY = 24 * 60 * 60 * 1000;

describe('tâche planifiée clean-logs', () => {
	it('supprime les journaux de plus de 48 h, les clics et alertes reçues de plus de 12 mois', async () => {
		vi.spyOn(console, 'log').mockImplementation(() => {});
		const now = Date.now();
		const id = activityId('t');
		const oldClick = clickKey(now - 400 * DAY, id, 'tir18m');
		const oldSends = sendsKey(now - 420 * DAY);
		const recentSends = sendsKey(now);
		const recentClick = clickKey(now - 5 * DAY, id, 'tir18m');
		state.store = createMemoryStore({
			[`logs/${now - 3 * DAY}.json`]: {},
			[`logs/${now - 1000}.json`]: {},
			[oldClick]: 1,
			[recentClick]: 1,
			[oldSends]: {},
			[recentSends]: {}
		});

		await purgeLogs(false);
		expect([...state.store.data.keys()].sort()).toEqual(
			[`logs/${now - 1000}.json`, recentClick, recentSends].sort()
		);
	});

	it('durée de conservation des clics réglable', async () => {
		vi.spyOn(console, 'log').mockImplementation(() => {});
		const now = Date.now();
		const id = activityId('t');
		const click = clickKey(now - 200 * DAY, id, 'tir18m');
		state.store = createMemoryStore({ [click]: 1, 'settings.json': { detailRetentionMonths: 6 } });
		await purgeLogs(false);
		expect(state.store.data.has(click)).toBe(false);
	});
});
