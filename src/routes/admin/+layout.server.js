import { Bucket } from '#lib/utils/bucket.js';
import { SettingsStore } from '#lib/shared/settings.js';
import { fftaStaleDays, readFftaCalendar } from '#lib/shared/fftaStore.js';

export const load = async ({ locals }) => {
	const admin = locals.admin ?? null;
	if (!admin) return { admin };
	const store = Bucket();
	// Bandeaux sur toutes les pages de l'admin : alertes en pause, calendrier FFTA ancien.
	const [{ alertsPaused }, calendar] = await Promise.all([
		new SettingsStore(store).get(),
		readFftaCalendar(store)
	]);
	return { admin, alertsPaused, fftaStaleDays: fftaStaleDays(calendar) };
};
