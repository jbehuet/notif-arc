import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset } from '$lib/testing/setup.js';
import { actions } from './+page.server.js';

const post = (fields) => {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.append(k, v);
	return actions.default({
		request: new Request('https://test.local/admin/settings', { method: 'POST', body })
	});
};

describe('admin, paramètres', () => {
	beforeEach(() => reset({}));

	it('enregistre les réglages', async () => {
		const res = await post({
			inactiveAlerts: '10',
			detailRetentionMonths: '24',
			alertsPaused: 'on'
		});
		expect(res).toEqual({ saved: true });
		expect(JSON.parse(state.store.data.get('settings.json'))).toMatchObject({
			inactiveAlerts: 10,
			detailRetentionMonths: 24,
			alertsPaused: true
		});
	});

	it('refuse une valeur hors limites, sans rien enregistrer', async () => {
		const res = await post({ inactiveAlerts: '1', detailRetentionMonths: '12' });
		expect(res.status).toBe(400);
		expect(res.data.field).toBe('inactiveAlerts');
		expect(state.store.data.has('settings.json')).toBe(false);
	});
});
