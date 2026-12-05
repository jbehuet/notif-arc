import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset, jsonRequest } from '$lib/testing/setup.js';
import { activityId, parseClickKey } from '$lib/shared/activity.js';
import { POST } from './+server.js';

const clicks = () => [...state.store.data.keys()].map(parseClickKey).filter(Boolean);

describe('POST /api/activity', () => {
	beforeEach(() =>
		reset({
			'subscribers.json': [{ email: 'a@b.fr', status: 'confirmed', token: 'tok', categories: [] }]
		})
	);

	it('enregistre le clic d’un abonné connu', async () => {
		const res = await POST({ request: jsonRequest({ a: activityId('tok'), c: 'tir18m' }) });
		expect(res.status).toBe(204);
		expect(clicks()).toEqual([
			expect.objectContaining({ id: activityId('tok'), category: 'tir18m' })
		]);
		const { statsKey } = await import('$lib/shared/statsStore.js');
		expect(state.store.read(statsKey())).toEqual({ clicks: { tir18m: 1 } });
	});

	it('ignore un identifiant inconnu ou invalide, et une discipline inconnue', async () => {
		await POST({ request: jsonRequest({ a: activityId('autre') }) });
		await POST({ request: jsonRequest({ a: '../../subscribers' }) });
		expect(clicks()).toHaveLength(0);

		await POST({ request: jsonRequest({ a: activityId('tok'), c: 'inconnue' }) });
		expect(clicks()).toEqual([expect.objectContaining({ category: null })]);
	});
});
