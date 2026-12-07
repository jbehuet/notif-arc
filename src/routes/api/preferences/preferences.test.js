import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset, jsonRequest } from '#lib/testing/setup.js';
import { POST } from './+server.js';

const user = { email: 'a@b.fr', status: 'confirmed', categories: ['tir18m'], token: 'tok' };
const call = (body) => POST({ request: jsonRequest(body) });

describe('POST /api/preferences', () => {
	beforeEach(() => reset({ 'subscribers.json': [user] }));

	it('enregistre des catégories valides', async () => {
		await call({ email: 'a@b.fr', token: 'tok', categories: ['nature', 'inconnue'] });
		expect(state.store.read('subscribers.json')[0].categories).toEqual(['nature']);
	});

	it('refuse des catégories invalides sans modifier l’abonné', async () => {
		const res = await call({ email: 'a@b.fr', token: 'tok', categories: 'nature' });
		expect(res.status).toBe(400);
		expect(state.store.read('subscribers.json')).toEqual([user]);
	});

	it('enregistre les départements, et les garde si le champ est absent', async () => {
		await call({
			email: 'a@b.fr',
			token: 'tok',
			categories: ['tir18m'],
			departments: ['33', '75']
		});
		expect(state.store.read('subscribers.json')[0].departments).toEqual(['33']);
		await call({ email: 'a@b.fr', token: 'tok', categories: ['nature'] });
		expect(state.store.read('subscribers.json')[0].departments).toEqual(['33']);
		await call({ email: 'a@b.fr', token: 'tok', categories: ['nature'], departments: [] });
		expect(state.store.read('subscribers.json')[0].departments).toEqual([]);
	});
});
