import { afterEach, describe, expect, it, vi } from 'vitest';
import { reset, state } from '#lib/testing/setup.js';
import { load } from './+page.server.js';

describe('page d’accueil', () => {
	afterEach(() => vi.useRealTimers());
	it('s’affiche avec un store vide (environnement de test neuf)', async () => {
		reset({});
		expect(await load()).toEqual({ events: {}, savedAt: null });
	});

	it('ajoute les mandats alertés depuis ffta.fr tant qu’ils ne sont pas sur CRNATA', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-08T08:00:00Z'));
		const alert = { category: 'tir18m', dep: '86', mandateUrl: 'https://extranet.ffta.fr/m.pdf' };
		reset({
			'nouvelle_aquitaine_events.json': {
				tir18m: [{ href: 'c1', title: 'Talence (33)', date: '- 12/12/2026' }]
			}
		});
		state.store.data.set(
			'ffta/alerts.json',
			JSON.stringify({
				alerts: {
					1: { ...alert, place: 'SAINT BENOIT', start: '2027-01-09', end: '2027-01-10' },
					// Déjà publié sur CRNATA, ou passé : pas affiché.
					2: { ...alert, place: 'PERIGNY', start: '2027-01-16', crnataHref: 'c2' },
					3: { ...alert, place: 'COGNAC', start: '2026-12-01' }
				}
			})
		);
		const { events } = await load();
		expect(events.tir18m).toEqual([
			{ href: 'c1', title: 'Talence (33)', date: '- 12/12/2026' },
			{
				href: 'https://extranet.ffta.fr/m.pdf',
				title: 'Saint Benoit (86)',
				date: '- 09/01/2027 - 10/01/2027',
				source: 'ffta'
			}
		]);
	});
});
