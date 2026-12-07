import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '../../src/lib/testing/memoryStore.js';

const state = { store: null, batches: [], single: [], fail: null, html: null };

vi.mock('@netlify/blobs', () => ({ getStore: () => state.store }));

const NEW_EVENT = 'https://www.crnata.fr/evenements/nouveau-33/';
const listing = (links) =>
	`<div class="em-taxonomy-events"><ul>${links
		.map((href) => `<li><a href="${href}">Nouveau (33)</a> 12/12/2026</li>`)
		.join('')}</ul></div>`;

const fakeFetch = vi.fn(async (url, init) => {
	if (url.endsWith('/emails/batch')) {
		state.batches.push(JSON.parse(init.body));
		return new Response('{}', { status: 200 });
	}
	if (url.endsWith('/emails')) {
		state.single.push(JSON.parse(init.body));
		return new Response('{}', { status: 200 });
	}
	if (state.fail?.(url)) return new Response('erreur', { status: 500 });
	if (state.html) return new Response(state.html(url), { status: 200 });
	const html = url.includes('tir-a-18m') ? listing([NEW_EVENT]) : listing([]);
	return new Response(html, { status: 200 });
});

const { runCheck } = await import('../functions/_check-crnata-core.mjs');

describe('tâche planifiée check-crnata', () => {
	beforeEach(() => {
		state.batches = [];
		state.single = [];
		state.fail = null;
		state.html = null;
		vi.stubGlobal('fetch', fakeFetch);
		process.env.ADMIN_EMAIL = 'admin@b.fr';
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
			'Départements : Dordogne (24), Gironde (33)'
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

	const logs = () =>
		[...state.store.data.keys()]
			.filter((k) => k.startsWith('logs/'))
			.flatMap((k) => JSON.parse(state.store.data.get(k)).traces);
	const allowRerun = () => {
		const ev = JSON.parse(state.store.data.get('nouvelle_aquitaine_events.json'));
		ev.savedAtEpoch = 0;
		state.store.data.set('nouvelle_aquitaine_events.json', JSON.stringify(ev));
	};

	it('une discipline en échec : les autres sont alertées, l’admin est prévenu une fois', async () => {
		state.fail = (url) => url.includes('nature');
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const res = await runCheck({ dryRun: false });
		expect(res.statusCode).toBe(200);
		expect(state.batches.flat().map((m) => m.to)).toEqual(['ok@b.fr']);
		expect(logs().some((t) => t.includes('Erreur [nature] : crnata.fr a répondu 500'))).toBe(true);

		expect(state.single.map((m) => m.to)).toEqual([['admin@b.fr']]);
		expect(state.single[0].subject).toBe('NotifArc : échec de la vérification CRNATA (Nature)');

		// Toujours en échec 6 h plus tard : pas de nouvel email.
		allowRerun();
		await runCheck({ dryRun: false });
		expect(state.single).toHaveLength(1);

		// Rétabli : email de rétablissement.
		state.fail = null;
		allowRerun();
		await runCheck({ dryRun: false });
		expect(state.single.at(-1).subject).toBe('NotifArc : vérification CRNATA rétablie');
	});

	it('liste vide alors que des mandats à venir étaient en ligne : mandats conservés, pas d’alerte aux abonnés', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const known = { href: NEW_EVENT, title: 'Nouveau (33)', date: '- 12/12/2099' };
		state.store.data.set('nouvelle_aquitaine_events.json', JSON.stringify({ tir18m: [known] }));
		state.html = () => '<html>mise en page modifiée</html>';

		await runCheck({ dryRun: false });
		const saved = JSON.parse(state.store.data.get('nouvelle_aquitaine_events.json'));
		expect(saved.tir18m).toEqual([known]);
		expect(state.batches).toHaveLength(0);
		expect(state.single[0].subject).toContain('Tir à 18m');

		// La page revient : le mandat connu n'est pas renvoyé comme nouveau.
		state.html = null;
		allowRerun();
		await runCheck({ dryRun: false });
		expect(state.batches).toHaveLength(0);
	});

	it('erreur inattendue : journal et email à l’admin', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const { handler } = await import('../functions/check-crnata.mjs');
		const get = state.store.get.bind(state.store);
		state.store.get = async (key, opts) => {
			if (key === 'nouvelle_aquitaine_events.json') throw new Error('store indisponible');
			return get(key, opts);
		};
		const res = await handler();
		expect(res.statusCode).toBe(500);
		expect(logs()).toEqual([expect.stringContaining('Erreur [_run] : store indisponible')]);
		expect(state.single[0].subject).toBe(
			'NotifArc : échec de la vérification CRNATA (Tâche complète)'
		);
	});

	it('pause des alertes : rien n’est envoyé, puis envoi à la reprise', async () => {
		state.store.data.set('settings.json', JSON.stringify({ alertsPaused: true }));
		await runCheck({ dryRun: false });
		expect(state.batches).toHaveLength(0);
		// La liste du site est à jour, le mandat est mis de côté.
		const saved = JSON.parse(state.store.data.get('nouvelle_aquitaine_events.json'));
		expect(saved.tir18m.map((e) => e.href)).toEqual([NEW_EVENT]);
		expect(JSON.parse(state.store.data.get('pending_alerts.json')).tir18m).toHaveLength(1);
		expect(logs().some((t) => t.includes('Alertes en pause : 1 nouveau mandat en attente'))).toBe(
			true
		);

		// Reprise : le mandat publié pendant la pause est envoyé, une seule fois.
		state.store.data.set('settings.json', JSON.stringify({ alertsPaused: false }));
		allowRerun();
		await runCheck({ dryRun: false });
		expect(state.batches.flat().map((m) => m.to)).toEqual(['ok@b.fr']);
		expect(state.store.data.has('pending_alerts.json')).toBe(false);

		allowRerun();
		await runCheck({ dryRun: false });
		expect(state.batches).toHaveLength(1);
	});

	it('enregistre les alertes reçues par abonné et les statistiques du mois', async () => {
		const { activityId, sendsKey } = await import('../../src/lib/shared/activity.js');
		const { statsKey } = await import('../../src/lib/shared/statsStore.js');
		await runCheck({ dryRun: false });
		const month = JSON.parse(state.store.data.get(sendsKey(Date.now())));
		expect(Object.keys(month)).toEqual([activityId('t1')]);
		expect(month[activityId('t1')]).toHaveLength(1);
		const stats = JSON.parse(state.store.data.get(statsKey()));
		expect(stats).toMatchObject({ alerts: 1, alertsByCat: { tir18m: 1 }, mandates: { tir18m: 1 } });
	});

	it('mandat déjà alerté depuis ffta.fr : pas de seconde alerte quand CRNATA le publie', async () => {
		// NEW_EVENT : « Nouveau (33) », 12/12/2026, Tir à 18m.
		const alert = {
			id: '777',
			category: 'tir18m',
			start: '2026-12-12',
			place: 'NOUVEAU',
			sentAt: 1
		};
		state.store.data.set(
			'ffta/alerts.json',
			JSON.stringify({ alerts: { 777: { ...alert, dep: '33' } } })
		);
		await runCheck({ dryRun: false });
		expect(state.batches).toHaveLength(0);
		expect(JSON.parse(state.store.data.get('ffta/alerts.json')).alerts['777'].crnataHref).toBe(
			NEW_EVENT
		);
		expect(JSON.parse(state.store.data.get('ffta/links.json')).links).toEqual({
			[NEW_EVENT]: '777'
		});
		expect(logs().some((t) => t.includes('déjà alerté depuis ffta.fr'))).toBe(true);
		// Le mandat est enregistré comme connu : rien au passage suivant non plus.
		allowRerun();
		await runCheck({ dryRun: false });
		expect(state.batches).toHaveLength(0);
	});

	it('alerte ffta.fr d’un autre département : le mandat CRNATA est envoyé', async () => {
		state.store.data.set(
			'ffta/alerts.json',
			JSON.stringify({
				alerts: { 777: { id: '777', category: 'tir18m', start: '2026-12-12', dep: '24' } }
			})
		);
		await runCheck({ dryRun: false });
		expect(state.batches.flat().map((m) => m.to)).toEqual(['ok@b.fr']);
	});
});
