import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset } from '$lib/testing/setup.js';
import { actions } from './+page.server.js';
import { recipients } from '$lib/server/announce.js';

const SUBS = [
	{ email: 'a@x.fr', status: 'confirmed', token: 'ta', categories: ['tir18m'] },
	{ email: 'b@x.fr', status: 'confirmed', token: 'tb', categories: ['nature', 'tir3d'] },
	{ email: 'c@x.fr', status: 'pending', token: 'tc', categories: ['tir18m'] },
	{ email: 'd@x.fr', status: 'unsubscribed', token: 'td', categories: ['tir18m'] }
];
const ID = '0b6a2b4e-9a3c-4f57-9a62-0f2d4c1e7a10';

function post(action, fields) {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) {
		for (const x of [].concat(v)) body.append(k, x);
	}
	return actions[action]({
		request: new Request('https://test.local/admin/announce', { method: 'POST', body }),
		url: new URL('https://test.local/admin/announce'),
		locals: { admin: { email: 'admin@x.fr' } }
	});
}

const message = { subject: 'NotifArc fait peau neuve', body: 'Bonjour,\n\n- nouveau design' };

describe('message aux abonnés', () => {
	beforeEach(() => reset({ 'subscribers.json': SUBS }));

	it('destinataires : confirmés, filtrés par discipline', () => {
		expect(recipients(SUBS).map((s) => s.email)).toEqual(['a@x.fr', 'b@x.fr']);
		expect(recipients(SUBS, ['tir3d']).map((s) => s.email)).toEqual(['b@x.fr']);
	});

	it('test : un seul email, à l’administrateur, pied de page d’exemple s’il n’est pas abonné', async () => {
		const res = await post('test', message);
		expect(res.tested).toBe(true);
		expect(state.emails.map((e) => e.body.to)).toEqual([['admin@x.fr']]);
		expect(state.emails[0].body.subject).toBe('[Test] NotifArc fait peau neuve');
		expect(state.emails[0].body.html).toContain(
			'Tir à 18m, Tir extérieur, Tir campagne, Nature, Tir 3D'
		);
		expect(res.message).toContain('pas abonnée');
	});

	it('test : avec les vraies préférences si l’administrateur est abonné', async () => {
		reset({
			'subscribers.json': [
				...SUBS,
				{
					email: 'admin@x.fr',
					status: 'confirmed',
					token: 'tadmin',
					categories: ['tir18m', 'tae_50_70', 'campagne'],
					departments: ['33']
				}
			]
		});
		const res = await post('test', message);
		const html = state.emails[0].body.html;
		expect(html).toContain('Tir à 18m, Tir extérieur, Tir campagne');
		expect(html).toContain('Départements : Gironde (33)');
		expect(html).toContain('/preferences?t=tadmin');
		expect(res.message).toContain('vos propres préférences');

		const preview = await post('preview', message);
		expect(preview.example).toBe(false);
		expect(preview.previewHtml).toContain('/preferences?t=tadmin');
	});

	it('envoi refusé sans confirmation', async () => {
		const res = await post('send', { ...message, id: ID });
		expect(res.status).toBe(400);
		expect(state.emails).toHaveLength(0);
	});

	it('envoi aux confirmés, avec lien de désinscription personnel, une seule fois', async () => {
		const res = await post('send', { ...message, id: ID, confirm: 'on' });
		expect(res.message).toBe('Message envoyé à 2 abonnés.');
		const mails = state.emails.map((e) => e.body);
		expect(mails.map((m) => m.to)).toEqual(['a@x.fr', 'b@x.fr']);
		expect(mails[0].headers['List-Unsubscribe']).toBe('<https://test.local/unsubscribe?t=ta>');
		expect(mails[1].html).toContain('unsubscribe?t=tb');

		const again = await post('send', { ...message, id: ID, confirm: 'on' });
		expect(again.message).toBe('Ce message a déjà été envoyé.');
		expect(state.emails).toHaveLength(2);

		const saved = JSON.parse(state.store.data.get(`campaigns/${ID}.json`));
		expect(saved).toMatchObject({ status: 'sent', sent: 2, recipients: 2 });
	});

	it('envoi refusé si l’objet contient encore « test »', async () => {
		for (const subject of [
			'[TEST] NotifArc fait peau neuve',
			'[Test] Nouveautés',
			'Test nouveautés'
		]) {
			const res = await post('send', { ...message, subject, id: ID, confirm: 'on' });
			expect(res.status).toBe(400);
		}
		expect(state.emails).toHaveLength(0);
		// « Testez » ou « contest » ne bloquent pas.
		const ok = await post('send', {
			...message,
			subject: 'Testez le filtre',
			id: ID,
			confirm: 'on'
		});
		expect(ok.message).toContain('Message envoyé');
	});

	it('envoi filtré par discipline', async () => {
		await post('send', { ...message, id: ID, confirm: 'on', categories: ['nature'] });
		expect(state.emails.map((e) => e.body.to)).toEqual(['b@x.fr']);
	});
});
