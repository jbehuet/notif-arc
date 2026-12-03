import { fail } from '@sveltejs/kit';
import { Bucket } from '$lib/utils/bucket.js';
import { SETTINGS, SettingsStore } from '$lib/shared/settings.js';
import { shortDateTime } from '$lib/server/format.js';

// Accès réservé : vérifié par src/hooks.server.js (session admin), action comprise.

export const load = async () => {
	const settings = await new SettingsStore(Bucket()).get();
	return {
		settings,
		bounds: SETTINGS,
		updatedAt: settings.updatedAt ? shortDateTime(settings.updatedAt) : null
	};
};

export const actions = {
	default: async ({ request }) => {
		const data = await request.formData();
		const values = {
			inactiveDays: data.get('inactiveDays'),
			clicksRetentionMonths: data.get('clicksRetentionMonths'),
			alertsPaused: data.get('alertsPaused') === 'on'
		};
		for (const key of ['inactiveDays', 'clicksRetentionMonths']) {
			const n = Number(values[key]);
			const { min, max } = SETTINGS[key];
			if (!Number.isInteger(n) || n < min || n > max) {
				return fail(400, { error: `Valeur hors limites (${min} à ${max}).`, field: key });
			}
		}
		if (Number(values.clicksRetentionMonths) * 30.5 <= Number(values.inactiveDays)) {
			return fail(400, {
				error: 'La conservation des clics doit être plus longue que le seuil d’inactivité.',
				field: 'clicksRetentionMonths'
			});
		}
		await new SettingsStore(Bucket()).set(values);
		return { saved: true };
	}
};
