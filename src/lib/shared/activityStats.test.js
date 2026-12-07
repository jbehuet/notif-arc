import { describe, expect, it } from 'vitest';
import { activityId } from './activity.js';
import { activityStats } from './activityStats.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 5, 2, 12); // mercredi 2 juin 2027

describe('statistiques d’activité', () => {
	const subscribers = [
		{ email: 'a@x.fr', status: 'confirmed', token: 'ta', confirmedAt: Date.UTC(2027, 0, 10) },
		{ email: 'b@x.fr', status: 'confirmed', token: 'tb', confirmedAt: Date.UTC(2027, 5, 1) },
		{ email: 'c@x.fr', status: 'unsubscribed', token: 'tc', ts: Date.UTC(2027, 4, 3) },
		{ email: 'd@x.fr', status: 'pending', ts: Date.UTC(2027, 5, 1) },
		{ email: 'e@x.fr', status: 'confirmed', token: 'te', confirmedAt: Date.UTC(2026, 0, 1) }
	];
	const clicks = [
		{ time: NOW - 1 * DAY, id: activityId('ta'), category: 'tir18m' },
		{ time: NOW - 2 * DAY, id: activityId('ta'), category: 'nature' },
		{ time: NOW - 60 * DAY, id: activityId('tb'), category: 'tir18m' },
		{ time: NOW - 150 * DAY, id: activityId('tc'), category: null }
	];
	// Alertes reçues : « a » en a reçu 2 après son dernier clic ; « e » (jamais cliqué) 9.
	const sends = new Map([
		[activityId('ta'), [NOW - 10 * DAY, NOW - 0.5 * DAY, NOW - 0.2 * DAY]],
		[activityId('te'), Array.from({ length: 9 }, (_, i) => NOW - i * 7 * DAY)]
	]);
	const stats = activityStats({ subscribers, clicks, sends, now: NOW });

	it('dernier clic, alertes reçues et inactifs (en alertes sans clic)', () => {
		expect(stats.bySubscriber.get('a@x.fr')).toMatchObject({
			lastClick: NOW - DAY,
			lastClickCategory: 'tir18m',
			clicks: 2,
			received: 3,
			alertsSinceClick: 2,
			inactive: false
		});
		expect(stats.bySubscriber.get('e@x.fr')).toMatchObject({ received: 9, alertsSinceClick: 9 });
		// « b » n'a reçu aucune alerte : pas inactif, même sans clic récent (hors saison).
		expect(stats.bySubscriber.get('b@x.fr').inactive).toBe(false);
		expect(stats.bySubscriber.get('d@x.fr').lastClick).toBeNull();
		expect(stats.bySubscriber.get('e@x.fr').inactive).toBe(true);
		expect(stats.bySubscriber.get('a@x.fr').inactive).toBe(false);
		expect(stats.trackingStart).toBe(NOW - 150 * DAY);
	});

	it('alertes cliquées (au moins un clic avant l’alerte suivante) et historique', () => {
		// « a » : alerte J-10, clics J-2 et J-1, alertes J-0,5 et J-0,2 → 1 alerte cliquée sur 3.
		const a = stats.bySubscriber.get('a@x.fr');
		expect(a.alertsClicked).toBe(1);
		expect(a.history).toHaveLength(5);
		expect(a.history.filter((e) => e.type === 'click').map((e) => e.category)).toEqual([
			'tir18m',
			'nature'
		]);
		expect(stats.bySubscriber.get('e@x.fr').alertsClicked).toBe(0);
	});

	it('abonnés confirmés actifs sur 30 et 90 jours', () => {
		expect(stats.active).toEqual({ confirmed: 3, d30: 1, d90: 2, inactive: 1 });
	});

	it('clics par semaine (lundi), 12 semaines', () => {
		expect(stats.weeks).toHaveLength(12);
		const last = stats.weeks.at(-1);
		expect(last.label).toBe('31/05');
		expect(last.count).toBe(2);
		expect(last.byCategory).toEqual({ tir18m: 1, nature: 1 });
		expect(stats.weeks.reduce((n, w) => n + w.count, 0)).toBe(3); // le clic à 150 j est hors fenêtre
	});

	it('inscriptions confirmées par mois, hors attente', () => {
		expect(stats.months).toHaveLength(12);
		expect(stats.months.at(-1)).toEqual({ label: 'juin', count: 1 });
		expect(stats.months.find((m) => m.label === 'mai').count).toBe(1);
		expect(stats.months.find((m) => m.label === 'janv. 2027').count).toBe(1);
	});
});
