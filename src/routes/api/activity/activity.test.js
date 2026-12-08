import { beforeEach, describe, expect, it } from 'vitest';
import { state, reset, jsonRequest } from '#lib/testing/setup.js';
import { activityId, parseClickKey } from '#lib/shared/activity.js';
import { POST } from './+server.js';

const clicks = () => [...state.store.data.keys()].map(parseClickKey).filter(Boolean);

describe('POST /api/activity', () => {
	beforeEach(() =>
		reset({
			'subscribers.json': [{ email: 'a@b.fr', status: 'confirmed', token: 'tok', categories: [] }]
		})
	);

	it('enregistre le clic d’un abonné connu', async () => {
		const res = await POST({ request: jsonRequest({ a: activityId('tok'), c: 'tir18m' }) });
		expect(res.status).toBe(204);
		expect(clicks()).toEqual([
			expect.objectContaining({ id: activityId('tok'), category: 'tir18m' })
		]);
		const { statsKey } = await import('#lib/shared/statsStore.js');
		expect(state.store.read(statsKey())).toEqual({ clicks: { tir18m: 1 } });
	});

	it('ignore un identifiant inconnu ou invalide, et une discipline inconnue', async () => {
		await POST({ request: jsonRequest({ a: activityId('autre') }) });
		await POST({ request: jsonRequest({ a: '../../subscribers' }) });
		expect(clicks()).toHaveLength(0);

		await POST({ request: jsonRequest({ a: activityId('tok'), c: 'inconnue' }) });
		expect(clicks()).toEqual([expect.objectContaining({ category: null })]);
	});

	it('garde une fiche du mandat cliqué s’il est dans la liste des mandats', async () => {
		state.store.data.set(
			'nouvelle_aquitaine_events.json',
			JSON.stringify({
				tir18m: [{ href: 'https://x.fr/m1', title: 'Pau (64)', date: '- 13/12/2026' }]
			})
		);
		const a = activityId('tok');
		await POST({ request: jsonRequest({ a, c: 'tir18m', to: 'https://x.fr/m1' }) });
		await POST({ request: jsonRequest({ a, c: 'tir18m', to: 'https://x.fr/m1' }) });
		await POST({ request: jsonRequest({ a, c: 'tir18m', to: 'https://x.fr/inconnu' }) });
		const { statsKey } = await import('#lib/shared/statsStore.js');
		expect(state.store.read(statsKey()).top).toEqual({
			'https://x.fr/m1': { t: 'Pau (64)', d: '- 13/12/2026', c: 'tir18m', n: 2 }
		});
	});

	it('garde aussi la fiche d’un mandat alerté depuis ffta.fr', async () => {
		const url = 'https://extranet.ffta.fr/medias/documents_epreuves/m.pdf';
		state.store.data.set(
			'ffta/alerts.json',
			JSON.stringify({
				alerts: {
					25807: {
						category: 'tir18m',
						place: 'SAINT BENOIT',
						dep: '86',
						start: '2027-01-09',
						end: '2027-01-10',
						mandateUrl: url
					}
				}
			})
		);
		await POST({ request: jsonRequest({ a: activityId('tok'), c: 'tir18m', to: url }) });
		const { statsKey } = await import('#lib/shared/statsStore.js');
		expect(state.store.read(statsKey()).top).toEqual({
			[url]: { t: 'Saint Benoit (86)', d: '- 09/01/2027 - 10/01/2027', c: 'tir18m', n: 1 }
		});
	});
});
