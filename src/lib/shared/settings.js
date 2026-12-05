// Paramètres réglables depuis l'admin, gardés dans « settings.json ».
// Valeurs par défaut = comportement d'avant ; toute valeur lue est bornée, donc un
// fichier absent, ancien ou abîmé donne toujours des réglages valides.

export const SETTINGS = {
	/** Alertes reçues sans aucun clic avant qu'un abonné soit marqué inactif. */
	inactiveAlerts: { default: 8, min: 3, max: 30 },
	/** Conservation des données détaillées par abonné (clics, alertes reçues). */
	detailRetentionMonths: { default: 12, min: 6, max: 36 },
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
		inactiveAlerts: clampInt(src.inactiveAlerts, SETTINGS.inactiveAlerts),
		// Ancien nom du réglage (avant décembre 2026) : clicksRetentionMonths.
		detailRetentionMonths: clampInt(
			src.detailRetentionMonths ?? src.clicksRetentionMonths,
			SETTINGS.detailRetentionMonths
		),
		alertsPaused:
			src.alertsPaused === true || src.alertsPaused === 'on' || src.alertsPaused === 'true'
	};
}

/** Durée de conservation des données détaillées (clics, alertes reçues), en jours. */
export const retentionDays = (settings) =>
	Math.round(sanitizeSettings(settings).detailRetentionMonths * 30.5);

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
