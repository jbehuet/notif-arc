import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset } from '#lib/testing/setup.js';
import { signToken } from '#lib/utils/tokens.js';
import { load } from './+page.server.js';

const confirmUrl = (email) =>
	new URL(`https://test.local/confirm?token=${signToken(email, 'confirm', 'test-secret')}`);

const events = {
	savedAt: '03/12/2026',
	tir18m: [{ href: 'https://www.crnata.fr/evenements/x/', title: 'X', date: '05/12/2026' }],
	nature: []
};

describe('/confirm', () => {
	beforeEach(() =>
		reset({
			'subscribers.json': [{ email: 'a@b.fr', status: 'pending', categories: ['tir18m'] }],
			'nouvelle_aquitaine_events.json': events
		})
	);

	it('confirme l’abonné et utilise le même token dans l’en-tête et le pied de l’email', async () => {
		const res = await load({ url: confirmUrl('a@b.fr') });
		expect(res.status).toBe('ok');

		const saved = state.store.read('subscribers.json')[0];
		expect(saved.status).toBe('confirmed');
		expect(saved.token).toBeTruthy();

		expect(state.emails).toHaveLength(1);
		const mail = state.emails[0].body;
		// Hors production, les liens pointent vers le site courant (ici https://test.local).
		expect(mail.headers['List-Unsubscribe']).toBe(
			`<https://test.local/unsubscribe?t=${saved.token}>`
		);
		expect(mail.html).toContain(`https://test.local/unsubscribe?t=${saved.token}`);
		expect(mail.html).toContain(`https://test.local/preferences?t=${saved.token}`);
	});

	it('ne renvoie pas d’email ni ne change le token si le lien est réutilisé', async () => {
		await load({ url: confirmUrl('a@b.fr') });
		const token = state.store.read('subscribers.json')[0].token;

		const res = await load({ url: confirmUrl('a@b.fr') });
		expect(res.status).toBe('ok');
		expect(state.emails).toHaveLength(1);
		expect(state.store.read('subscribers.json')[0].token).toBe(token);
	});

	it('supporte des catégories invalides déjà stockées', async () => {
		reset({
			'subscribers.json': [{ email: 'a@b.fr', status: 'pending', categories: 'tir18m' }],
			'nouvelle_aquitaine_events.json': events
		});
		const res = await load({ url: confirmUrl('a@b.fr') });
		expect(res.status).toBe('ok');
		expect(state.emails).toHaveLength(0);
	});

	it('refuse un lien invalide', async () => {
		const res = await load({ url: new URL('https://test.local/confirm?token=faux') });
		expect(res.status).toBe('error');
	});
});
