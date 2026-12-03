import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '../../src/lib/testing/memoryStore.js';

const state = { store: null, batches: [] };

vi.mock('@netlify/blobs', () => ({ getStore: () => state.store }));

const NEW_EVENT = 'https://www.crnata.fr/evenements/nouveau-33/';
const listing = (links) =>
	`<div class="em-taxonomy-events"><ul>${links
		.map((href) => `<li><a href="${href}">Nouveau (33)</a> 12/12/2026</li>`)
		.join('')}</ul></div>`;

vi.mock('node-fetch', () => ({
	default: vi.fn(async (url, init) => {
		if (url.includes('api.resend.com')) {
			state.batches.push(JSON.parse(init.body));
			return new Response('{}', { status: 200 });
		}
		const html = url.includes('tir-a-18m') ? listing([NEW_EVENT]) : listing([]);
		return new Response(html, { status: 200 });
	})
}));

const { runCheck } = await import('../functions/_check-crnata-core.mjs');

describe('tâche planifiée check-crnata', () => {
	beforeEach(() => {
		state.batches = [];
		state.store = createMemoryStore({
			'nouvelle_aquitaine_events.json': { tir18m: [] },
			'subscribers.json': [
				{ email: 'ok@b.fr', status: 'confirmed', categories: ['tir18m'], token: 't1' },
				{ email: 'casse1@b.fr', status: 'confirmed', categories: 'tir18m', token: 't2' },
				{ email: 'casse2@b.fr', status: 'confirmed', categories: null, token: 't3' },
				{ email: 'attente@b.fr', status: 'pending', categories: ['tir18m'] }
			]
		});
		vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	it('un abonné mal enregistré n’empêche pas l’envoi aux autres', async () => {
		const res = await runCheck({ dryRun: false });
		expect(res.statusCode).toBe(200);

		const recipients = state.batches.flat().map((m) => m.to);
		expect(recipients).toEqual(['ok@b.fr']);
		const mail = state.batches.flat()[0];
		expect(mail.html).toContain(encodeURIComponent(NEW_EVENT));
		expect(mail.subject).toBe('Nouveau mandat Tir à 18m : Nouveau (33)');
		expect(mail.text).toContain(encodeURIComponent(NEW_EVENT));
	});

	it('filtre par département : seuls les abonnés concernés reçoivent l’alerte', async () => {
		state.store = createMemoryStore({
			'nouvelle_aquitaine_events.json': { tir18m: [] },
			'subscribers.json': [
				{ email: 'tous@b.fr', status: 'confirmed', categories: ['tir18m'], token: 't1' },
				{
					email: 'gironde@b.fr',
					status: 'confirmed',
					categories: ['tir18m'],
					departments: ['33', '24'],
					token: 't2'
				},
				{
					email: 'landes@b.fr',
					status: 'confirmed',
					categories: ['tir18m'],
					departments: ['40'],
					token: 't3'
				},
				{
					email: 'vide@b.fr',
					status: 'confirmed',
					categories: ['tir18m'],
					departments: [],
					token: 't4'
				}
			]
		});
		await runCheck({ dryRun: false });
		const mails = state.batches.flat();
		expect(mails.map((m) => m.to).sort()).toEqual(['gironde@b.fr', 'tous@b.fr', 'vide@b.fr']);
		expect(mails.find((m) => m.to === 'gironde@b.fr').html).toContain(
			'Départements : Dordogne (24), Gironde (33).'
		);
	});

	it('envoi par lots de 100 au plus', async () => {
		const many = Array.from({ length: 230 }, (_, i) => ({
			email: `a${i}@b.fr`,
			status: 'confirmed',
			categories: ['tir18m'],
			token: `t${i}`
		}));
		state.store = createMemoryStore({
			'nouvelle_aquitaine_events.json': { tir18m: [] },
			'subscribers.json': many
		});
		await runCheck({ dryRun: false });
		expect(state.batches.map((b) => b.length)).toEqual([100, 100, 30]);
	});
});
