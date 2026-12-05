import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset } from '$lib/testing/setup.js';
import { load, actions } from './+page.server.js';
import { statsKey } from '$lib/shared/statsStore.js';

const user = { email: 'a@b.fr', status: 'confirmed', categories: ['tir18m'], token: 'tok' };
const status = () => state.store.read('subscribers.json')[0].status;

function post(path, body) {
	const url = new URL(path, 'https://www.notif-arc.fr');
	const request = new Request(url, {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body
	});
	return actions.default({ request, url });
}

describe('/unsubscribe', () => {
	beforeEach(() => reset({ 'subscribers.json': [user] }));

	it('une simple visite ne désinscrit pas : elle demande confirmation', async () => {
		const res = await load({ url: new URL('https://www.notif-arc.fr/unsubscribe?t=tok') });
		expect(res).toMatchObject({ status: 'confirm', email: 'a@b.fr' });
		expect(status()).toBe('confirmed');
	});

	it('le bouton de confirmation désinscrit', async () => {
		const res = await post('/unsubscribe?t=tok', 't=tok');
		expect(res.status).toBe('success');
		expect(status()).toBe('unsubscribed');
	});

	it('la désinscription en un clic des clients mail fonctionne (RFC 8058)', async () => {
		const res = await post('/unsubscribe?t=tok', 'List-Unsubscribe=One-Click');
		expect(res.status).toBe('success');
		expect(status()).toBe('unsubscribed');
	});

	it('refuse un token inconnu', async () => {
		const res = await post('/unsubscribe?t=faux', 'List-Unsubscribe=One-Click');
		expect(res.status).toBe(400);
		expect(status()).toBe('confirmed');
	});

	it('compte le motif facultatif, sans l’enregistrer sur l’abonné', async () => {
		await post('/unsubscribe?t=tok', 't=tok&motif=trop');
		expect(state.store.read(statsKey())).toEqual({ unsubscribes: 1, reasons: { trop: 1 } });
		expect(state.store.read('subscribers.json')[0]).not.toHaveProperty('motif');
		// déjà désinscrit : rien de plus
		await post('/unsubscribe?t=tok', 't=tok&motif=autre');
		expect(state.store.read(statsKey())).toEqual({ unsubscribes: 1, reasons: { trop: 1 } });
	});

	it('ignore un motif inconnu', async () => {
		await post('/unsubscribe?t=tok', 't=tok&motif=nimportequoi');
		expect(state.store.read(statsKey())).toEqual({ unsubscribes: 1 });
	});
});
