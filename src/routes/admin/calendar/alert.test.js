import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { state, reset } from '#lib/testing/setup.js';
import { parseFftaPage } from '#lib/shared/fftaCalendar.js';
import { importFftaItems } from '#lib/shared/fftaStore.js';
import {
	FFTA_ALERTS_KEY,
	FFTA_PLACES_KEY,
	absorbAlerted,
	fftaEvent,
	guessDepartment,
	rememberPlaces
} from '#lib/shared/fftaAlerts.js';
import { activityId } from '#lib/shared/activity.js';
import { actions, load } from './+page.server.js';

const fixture = (name) =>
	readFileSync(new URL(`../../../lib/testing/fixtures/${name}`, import.meta.url), 'utf8');

const RUELLE = '25561'; // Tir à 18m, 11–12 déc. 2026, mandat sur ffta.fr
const MARMANDE = '25565'; // Tir à 18m, 9 janv. 2027, mandat sur ffta.fr
const RUN = '11111111-2222-3333-4444-555555555555';

function post(action, fields) {
	const f = new FormData();
	for (const [k, v] of fields) f.append(k, v);
	return actions[action]({
		request: new Request('https://test.local/admin/calendar', { method: 'POST', body: f }),
		url: new URL('https://test.local/admin/calendar'),
		locals: { admin: { email: 'admin@test.local' } }
	});
}

describe('Admin > Calendrier FFTA (alerte manuelle)', () => {
	beforeEach(async () => {
		reset({
			'nouvelle_aquitaine_events.json': { tir18m: [] },
			'subscribers.json': [
				{ email: 'tous@b.fr', status: 'confirmed', categories: ['tir18m'], token: 't1' },
				{
					email: 'gironde@b.fr',
					status: 'confirmed',
					categories: ['tir18m'],
					departments: ['33'],
					token: 't2'
				},
				{
					email: 'lot@b.fr',
					status: 'confirmed',
					categories: ['tir18m'],
					departments: ['47'],
					token: 't3'
				},
				{ email: 'tae@b.fr', status: 'confirmed', categories: ['tae'], token: 't4' },
				{ email: 'attente@b.fr', status: 'pending', categories: ['tir18m'], token: 't5' }
			]
		});
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-07T08:00:00Z'));
		await importFftaItems(state.store, [
			...parseFftaPage(fixture('ffta-page1.html')).items,
			...parseFftaPage(fixture('ffta-page2.html')).items
		]);
	});
	afterEach(() => vi.useRealTimers());

	it('propose les mandats absents de CRNATA, avec le département quand il est connu', async () => {
		state.store.data.set(
			'nouvelle_aquitaine_events.json',
			JSON.stringify({ tir18m: [{ href: 'c1', title: 'Marmande (47)', date: '- 01/02/2027' }] })
		);
		const data = await load();
		const ruelle = data.items.find((i) => i.id === RUELLE);
		const marmande = data.items.find((i) => i.id === MARMANDE);
		expect(ruelle).toMatchObject({ alertable: true, depGuess: '' });
		// Ville déjà vue dans un mandat CRNATA.
		expect(marmande).toMatchObject({ alertable: true, depGuess: '47' });
		// Sans mandat ffta.fr ou discipline non suivie : pas d'alerte.
		expect(data.items.find((i) => i.id === '25973').alertable).toBe(false);
		expect(data.items.find((i) => i.id === '25606').alertable).toBe(false);
	});

	it('aperçu : département obligatoire, abonnés concernés par mandat', async () => {
		const ko = await post('alertPreview', [['ids', RUELLE]]);
		expect(ko.status).toBe(400);
		expect(ko.data.alertError).toContain('département');

		const res = await post('alertPreview', [
			['ids', RUELLE],
			[`dep-${RUELLE}`, '16'],
			['ids', MARMANDE],
			[`dep-${MARMANDE}`, '47']
		]);
		expect(res.alertPreview.counts).toEqual({ [RUELLE]: 1, [MARMANDE]: 2 });
		expect(res.alertPreview.total).toBe(2);
		expect(res.alertPreview.html).toContain('Ruelle Sur Touvre (16)');
		expect(res.alertPreview.html).toContain('pas encore sur crnata.fr');
		expect(state.emails).toHaveLength(0);
	});

	it('département retenu par ville après une alerte : pré-rempli la fois suivante', async () => {
		expect((await load()).items.find((i) => i.id === RUELLE).depGuess).toBe('');
		await post('alert', [
			['runId', RUN],
			['ids', RUELLE],
			[`dep-${RUELLE}`, '16'],
			['confirm', 'on']
		]);
		expect(state.store.read(FFTA_PLACES_KEY).places).toEqual({ 'RUELLE SUR TOUVRE': '16' });
		// Une autre compétition dans la même ville (lieu écrit autrement).
		const known = state.store.read(FFTA_PLACES_KEY).places;
		expect(guessDepartment({ place: 'Ruelle-sur-Touvre' }, {}, known)).toBe('16');
	});

	it('départements retenus : le code postal l’emporte, le dernier choix remplace', async () => {
		await rememberPlaces(state.store, [{ place: 'Agen', dep: '47' }]);
		await rememberPlaces(state.store, [{ place: 'AGEN', dep: '33' }]);
		const known = state.store.read(FFTA_PLACES_KEY).places;
		expect(guessDepartment({ place: 'AGEN' }, {}, known)).toBe('33');
		expect(guessDepartment({ place: 'AGEN', dep: '47' }, {}, known)).toBe('47');
		expect(guessDepartment({ place: 'BORDEAUX' }, {}, known)).toBe('');
	});

	it('envoi groupé : un email par abonné, liens suivis, une seule fois', async () => {
		const fields = [
			['runId', RUN],
			['ids', RUELLE],
			[`dep-${RUELLE}`, '16'],
			['ids', MARMANDE],
			[`dep-${MARMANDE}`, '47']
		];
		const noConfirm = await post('alert', fields);
		expect(noConfirm.status).toBe(400);
		expect(state.emails).toHaveLength(0);

		const res = await post('alert', [...fields, ['confirm', 'on']]);
		expect(res.alertMessage).toBe('Alerte envoyée à 2 abonnés.');
		const mails = state.emails.map((e) => e.body);
		expect(mails.map((m) => m.to).sort()).toEqual(['lot@b.fr', 'tous@b.fr']);
		const tous = mails.find((m) => m.to === 'tous@b.fr');
		expect(tous.subject).toContain('2 nouveaux mandats Tir à 18m');
		// Lien suivi par /r : identifiant d'activité et discipline.
		expect(tous.html).toContain(
			`/r?to=${encodeURIComponent('https://extranet.ffta.fr/medias/documents_epreuves/111e68c4cad411.pdf')}&amp;a=${activityId('t1')}&amp;c=tir18m`
		);
		const lot = mails.find((m) => m.to === 'lot@b.fr');
		expect(lot.subject).toBe('Nouveau mandat Tir à 18m : Marmande (47)');

		const alerts = state.store.read(FFTA_ALERTS_KEY).alerts;
		expect(alerts[RUELLE]).toMatchObject({ category: 'tir18m', start: '2026-12-11', dep: '16' });
		expect(alerts[MARMANDE].recipients).toBe(2);

		// Double envoi du même formulaire, puis nouvel envoi des mêmes mandats.
		expect(await post('alert', [...fields, ['confirm', 'on']])).toEqual({
			alertMessage: 'Cette alerte a déjà été envoyée.'
		});
		const again = await post('alert', [
			...fields.map(([k, v]) => (k === 'runId' ? [k, RUN.replace(/1/g, '9')] : [k, v])),
			['confirm', 'on']
		]);
		expect(again.status).toBe(400);
		expect(state.emails).toHaveLength(2);

		const item = (await load()).items.find((i) => i.id === RUELLE);
		expect(item).toMatchObject({ alertable: false, alerted: { recipients: 1 } });
	});

	it('CRNATA publie ensuite le mandat : reconnu, pas de seconde alerte', async () => {
		await post('alert', [
			['runId', RUN],
			['ids', MARMANDE],
			[`dep-${MARMANDE}`, '47'],
			['confirm', 'on']
		]);
		// Même discipline, même date de début, même département, lieu écrit autrement.
		const same = { href: 'c-marmande', title: 'Marmande Sud (47)', date: '- 09/01/2027' };
		const other = { href: 'c-agen', title: 'Agen (47)', date: '- 10/01/2027' };
		const { fresh, absorbed } = await absorbAlerted(state.store, { tir18m: [same, other] });
		expect(fresh.tir18m).toEqual([other]);
		expect(absorbed.map((a) => a.event.href)).toEqual(['c-marmande']);
		expect(state.store.read(FFTA_ALERTS_KEY).alerts[MARMANDE].crnataHref).toBe('c-marmande');
		expect(state.store.read('ffta/links.json').links).toEqual({ 'c-marmande': MARMANDE });
		// Une alerte n'absorbe qu'un mandat.
		expect((await absorbAlerted(state.store, { tir18m: [same] })).fresh.tir18m).toEqual([same]);
	});

	it('format CRNATA des mandats ffta.fr', () => {
		const item = {
			place: 'ST MARTIN DE LAYE',
			mandateUrl: 'u',
			dates: { start: '2027-01-09', end: '2027-01-10' }
		};
		expect(fftaEvent(item, '33')).toEqual({
			href: 'u',
			title: 'St Martin De Laye (33)',
			date: '- 09/01/2027 - 10/01/2027'
		});
	});
});
