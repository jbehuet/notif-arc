import { describe, expect, it } from 'vitest';
import {
	activityId,
	clickKey,
	isExpiredClick,
	isInactive,
	parseClickKey,
	INACTIVE_DAYS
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

	it('suppression des clics de plus de 6 mois', () => {
		const id = activityId('t');
		expect(isExpiredClick(clickKey(NOW - 200 * DAY, id, 'nature'), NOW)).toBe(true);
		expect(isExpiredClick(clickKey(NOW - 10 * DAY, id, 'nature'), NOW)).toBe(false);
		expect(isExpiredClick('logs/1.json', NOW)).toBe(false);
	});

	it('inactif : confirmé, sans clic depuis 90 jours, compté depuis le début du suivi', () => {
		const old = { status: 'confirmed', confirmedAt: NOW - 400 * DAY };
		const start = NOW - 200 * DAY;
		expect(isInactive(old, null, start, NOW)).toBe(true);
		expect(isInactive(old, NOW - 10 * DAY, start, NOW)).toBe(false);
		// Suivi récent : on ne peut pas encore juger.
		expect(isInactive(old, null, NOW - 30 * DAY, NOW)).toBe(false);
		expect(isInactive(old, null, null, NOW)).toBe(false);
		// Inscription récente.
		expect(isInactive({ status: 'confirmed', confirmedAt: NOW - 20 * DAY }, null, start, NOW)).toBe(
			false
		);
		expect(isInactive({ ...old, status: 'unsubscribed' }, null, start, NOW)).toBe(false);
		expect(INACTIVE_DAYS).toBe(90);
	});
});
