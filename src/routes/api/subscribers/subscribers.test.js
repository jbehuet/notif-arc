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
