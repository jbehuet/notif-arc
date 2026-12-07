import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset, jsonRequest } from '#lib/testing/setup.js';
import { POST } from './+server.js';

const call = (body) => POST({ request: jsonRequest(body), url: new URL('https://test.local/') });
const subscribers = () => state.store.read('subscribers.json');

describe('POST /api/subscribe', () => {
	beforeEach(() => reset({ 'subscribers.json': [] }));

	it('enregistre un nouvel abonné en attente et envoie l’email de confirmation', async () => {
		const res = await call({ email: ' Archer@Exemple.fr ', categories: ['tir18m'] });
		expect(res.status).toBe(200);
		expect(subscribers()).toEqual([
			expect.objectContaining({
				email: 'archer@exemple.fr',
				status: 'pending',
				categories: ['tir18m']
			})
		]);
		expect(state.emails).toHaveLength(1);
		expect(state.emails[0].body.to).toEqual(['archer@exemple.fr']);
	});

	it('ne modifie pas un abonné déjà confirmé', async () => {
		const confirmed = {
			email: 'archer@exemple.fr',
			status: 'confirmed',
			categories: ['nature'],
			token: 'tok'
		};
		reset({ 'subscribers.json': [confirmed] });

		const res = await call({ email: 'archer@exemple.fr', categories: ['tir18m'] });
		expect((await res.json()).message).toMatch(/déjà inscrit/);
		expect(subscribers()).toEqual([confirmed]);
		expect(state.emails).toHaveLength(0);
	});

	it('enregistre les départements choisis (codes valides seulement)', async () => {
		await call({ email: 'a@b.fr', categories: ['tir18m'], departments: ['33', '24', '99'] });
		expect(subscribers()[0].departments).toEqual(['24', '33']);
	});

	it('filtre les catégories inconnues', async () => {
		await call({ email: 'a@b.fr', categories: ['tir18m', 'inconnue'] });
		expect(subscribers()[0].categories).toEqual(['tir18m']);
	});

	it('refuse une demande sans catégorie valide', async () => {
		for (const categories of [[], ['inconnue'], 'tir18m', null]) {
			const res = await call({ email: 'a@b.fr', categories });
			expect(res.status).toBe(400);
		}
		expect(subscribers()).toEqual([]);
	});

	it('fonctionne sur un store neuf (environnement de test vide)', async () => {
		reset({});
		const res = await call({ email: 'a@b.fr', categories: ['tir18m'] });
		expect(res.status).toBe(200);
		expect(subscribers()).toHaveLength(1);
	});

	it('ignore silencieusement les robots (champ piège rempli)', async () => {
		const res = await call({ email: 'a@b.fr', categories: ['tir18m'], honey: 'spam' });
		expect(res.status).toBe(200);
		expect(subscribers()).toEqual([]);
		expect(state.emails).toHaveLength(0);
	});
});
