import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset, jsonRequest } from '$lib/testing/setup.js';
import { DELETE } from './+server.js';

const call = (body, admin = { email: 'admin@x.fr' }) =>
	DELETE({ request: jsonRequest(body), locals: { admin } });

describe('DELETE /api/subscribers (suppression sur demande)', () => {
	beforeEach(() =>
		reset({
			'subscribers.json': [
				{ email: 'a@b.fr', status: 'unsubscribed', token: 'tok', categories: ['nature'] }
			]
		})
	);

	it('anonymise au lieu de supprimer', async () => {
		const res = await call({ email: 'a@b.fr' });
		expect(res.status).toBe(200);
		const [row] = state.store.read('subscribers.json');
		expect(row.anonymized).toBe(true);
		expect(row.email).not.toBe('a@b.fr');
	});

	it('adresse inconnue : 404', async () => {
		expect((await call({ email: 'x@b.fr' })).status).toBe(404);
	});
});

describe('PUT /api/subscribers', () => {
	const put = async (body) => {
		const { PUT } = await import('./+server.js');
		return PUT({
			request: jsonRequest(body),
			url: new URL('https://test.local/api/subscribers'),
			locals: { admin: { email: 'admin@x.fr' } }
		});
	};

	beforeEach(() =>
		reset({
			'subscribers.json': [
				{
					email: 'c@b.fr',
					status: 'confirmed',
					token: 'tc',
					categories: ['tir18m'],
					departments: ['33']
				}
			]
		})
	);

	it('envoie le lien des préférences à un abonné confirmé', async () => {
		const res = await put({ email: 'c@b.fr', action: 'preferences-link' });
		expect(res.status).toBe(200);
		const mail = state.emails[0].body;
		expect(mail.to).toEqual(['c@b.fr']);
		expect(mail.subject).toBe('Vos préférences NotifArc');
		expect(mail.html).toContain('/preferences?t=tc');
		expect(mail.headers['List-Unsubscribe']).toContain('unsubscribe?t=tc');
	});

	it('désinscription : date enregistrée et statistique du mois', async () => {
		const { statsKey } = await import('$lib/shared/statsStore.js');
		await put({ email: 'c@b.fr', status: 'unsubscribed' });
		const [row] = state.store.read('subscribers.json');
		expect(row.status).toBe('unsubscribed');
		expect(row.unsubscribedAt).toBeGreaterThan(0);
		expect(state.store.read(statsKey())).toEqual({ unsubscribes: 1 });
	});
});
