import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SettingsStore, retentionDays, sanitizeSettings } from './settings.js';
import { createMemoryStore } from '$lib/testing/memoryStore.js';

describe('paramètres', () => {
	it('valeurs par défaut = comportement d’avant', () => {
		expect(DEFAULT_SETTINGS).toEqual({
			inactiveDays: 90,
			clicksRetentionMonths: 6,
			alertsPaused: false
		});
		expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		expect(retentionDays({})).toBe(183);
	});

	it('valeurs bornées et nettoyées', () => {
		expect(
			sanitizeSettings({ inactiveDays: 5, clicksRetentionMonths: 99, alertsPaused: 'oui' })
		).toEqual({
			inactiveDays: 30,
			clicksRetentionMonths: 24,
			alertsPaused: false
		});
		expect(sanitizeSettings({ inactiveDays: '120', alertsPaused: true }).inactiveDays).toBe(120);
	});

	it('lecture d’un fichier absent ou abîmé', async () => {
		const store = createMemoryStore({ 'settings.json': 'pas du json' });
		expect((await new SettingsStore(store).get()).inactiveDays).toBe(90);
		const saved = await new SettingsStore(store).set({ inactiveDays: 60, alertsPaused: true });
		expect(saved).toMatchObject({ inactiveDays: 60, alertsPaused: true, clicksRetentionMonths: 6 });
		expect((await new SettingsStore(store).get()).alertsPaused).toBe(true);
	});
});
