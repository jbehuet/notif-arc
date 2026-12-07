import { Bucket } from '#lib/utils/bucket.js';
import { SettingsStore } from '#lib/shared/settings.js';

export const load = async ({ locals }) => {
	const admin = locals.admin ?? null;
	if (!admin) return { admin };
	// Bandeau « Alertes en pause » sur toutes les pages de l'admin.
	const { alertsPaused } = await new SettingsStore(Bucket()).get();
	return { admin, alertsPaused };
};
