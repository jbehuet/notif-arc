import { describe, expect, it } from 'vitest';
import {
	activityId,
	clickKey,
	isExpiredClick,
	isInactive,
	isExpiredSends,
	sendsKey,
	parseClickKey,
	INACTIVE_ALERTS
} from './activity.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 5, 1);

describe('activité des abonnés', () => {
	it('identifiant stable, hexadécimal, sans le jeton', () => {
		const id = activityId('jeton-secret');
		expect(id).toMatch(/^[0-9a-f]{16}$/);
		expect(activityId('jeton-secret')).toBe(id);
		expect(activityId('autre')).not.toBe(id);
		expect(activityId('')).toBe('');
	});

	it('clé de clic : aller-retour, discipline avec soulignés, discipline invalide', () => {
		const id = activityId('t');
		expect(parseClickKey(clickKey(1234, id, 'tae_50_70'))).toEqual({
			time: 1234,
			id,
			category: 'tae_50_70'
		});
		expect(parseClickKey(clickKey(1234, id, '../x'))).toEqual({ time: 1234, id, category: null });
		expect(parseClickKey('logs/123.json')).toBeNull();
	});

	it('suppression des clics plus anciens que la durée de conservation', () => {
		const id = activityId('t');
		expect(isExpiredClick(clickKey(NOW - 400 * DAY, id, 'nature'), NOW)).toBe(true);
		expect(isExpiredClick(clickKey(NOW - 200 * DAY, id, 'nature'), NOW)).toBe(false);
		expect(isExpiredClick(clickKey(NOW - 200 * DAY, id, 'nature'), NOW, 183)).toBe(true);
		expect(isExpiredClick('logs/1.json', NOW)).toBe(false);
	});

	it('fichiers mensuels d’alertes reçues : clé et expiration', () => {
		expect(sendsKey(Date.UTC(2026, 11, 5))).toBe('activity/sends/2026-12.json');
		expect(isExpiredSends('activity/sends/2025-01.json', NOW, 183)).toBe(true);
		expect(isExpiredSends(sendsKey(NOW), NOW, 183)).toBe(false);
		expect(isExpiredSends('stats/2025-01.json', NOW, 1)).toBe(false);
	});

	it('inactif : confirmé et au moins N alertes reçues sans clic', () => {
		const ok = { status: 'confirmed' };
		expect(isInactive(ok, 8)).toBe(true);
		expect(isInactive(ok, 7)).toBe(false);
		expect(isInactive(ok, 3, 3)).toBe(true);
		expect(isInactive({ status: 'unsubscribed' }, 20)).toBe(false);
		expect(INACTIVE_ALERTS).toBe(8);
	});
});
