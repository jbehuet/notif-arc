import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SettingsStore, retentionDays, sanitizeSettings } from './settings.js';
import { createMemoryStore } from '$lib/testing/memoryStore.js';

describe('paramètres', () => {
	it('valeurs par défaut', () => {
		expect(DEFAULT_SETTINGS).toEqual({
			inactiveAlerts: 8,
			detailRetentionMonths: 12,
			alertsPaused: false
		});
		expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		expect(retentionDays({})).toBe(366);
		// Ancien nom du réglage, encore lu.
		expect(sanitizeSettings({ clicksRetentionMonths: 9 }).detailRetentionMonths).toBe(9);
	});

	it('valeurs bornées et nettoyées', () => {
		expect(
			sanitizeSettings({ inactiveAlerts: 1, detailRetentionMonths: 99, alertsPaused: 'oui' })
		).toEqual({
			inactiveAlerts: 3,
			detailRetentionMonths: 36,
			alertsPaused: false
		});
		expect(sanitizeSettings({ inactiveAlerts: '12', alertsPaused: true }).inactiveAlerts).toBe(12);
	});

	it('lecture d’un fichier absent ou abîmé', async () => {
		const store = createMemoryStore({ 'settings.json': 'pas du json' });
		expect((await new SettingsStore(store).get()).inactiveAlerts).toBe(8);
		const saved = await new SettingsStore(store).set({ inactiveAlerts: 10, alertsPaused: true });
		expect(saved).toMatchObject({
			inactiveAlerts: 10,
			alertsPaused: true,
			detailRetentionMonths: 12
		});
		expect((await new SettingsStore(store).get()).alertsPaused).toBe(true);
	});
});
