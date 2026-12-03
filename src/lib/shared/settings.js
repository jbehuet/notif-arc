// Paramètres réglables depuis l'admin, gardés dans « settings.json ».
// Valeurs par défaut = comportement d'avant ; toute valeur lue est bornée, donc un
// fichier absent, ancien ou abîmé donne toujours des réglages valides.

export const SETTINGS = {
	inactiveDays: { default: 90, min: 30, max: 365 },
	clicksRetentionMonths: { default: 6, min: 3, max: 24 },
	alertsPaused: { default: false }
};

export const DEFAULT_SETTINGS = Object.fromEntries(
	Object.entries(SETTINGS).map(([k, v]) => [k, v.default])
);

function clampInt(value, { min, max, default: fallback }) {
	const n = Number(value);
	if (!Number.isFinite(n)) return fallback;
	return Math.min(max, Math.max(min, Math.round(n)));
}

/** Réglages complets et valides à partir de n'importe quelle entrée. */
export function sanitizeSettings(input = {}) {
	const src = input && typeof input === 'object' ? input : {};
	return {
		inactiveDays: clampInt(src.inactiveDays, SETTINGS.inactiveDays),
		clicksRetentionMonths: clampInt(src.clicksRetentionMonths, SETTINGS.clicksRetentionMonths),
		alertsPaused:
			src.alertsPaused === true || src.alertsPaused === 'on' || src.alertsPaused === 'true'
	};
}

/** Durée de conservation des clics, en jours. */
export const retentionDays = (settings) =>
	Math.round(sanitizeSettings(settings).clicksRetentionMonths * 30.5);

export class SettingsStore {
	constructor(store, key = 'settings.json') {
		this.store = store;
		this.key = key;
	}

	async get() {
		const raw = await this.store.get(this.key, { type: 'json' }).catch(() => null);
		return { ...sanitizeSettings(raw ?? {}), updatedAt: raw?.updatedAt ?? null };
	}

	async set(values) {
		const next = { ...sanitizeSettings(values), updatedAt: Date.now() };
		await this.store.set(this.key, JSON.stringify(next));
		return next;
	}
}
