// Dernière lecture du calendrier ffta.fr, gardée dans « ffta/calendar.json ».
import { FFTA_KEY } from './fftaCalendar.js';

/**
 * Enregistre une lecture. Si aucun département n'a pu être lu, garde les compétitions
 * de la lecture précédente (et note l'échec) plutôt que de vider le calendrier.
 * @param {any} store
 * @param {{ items: Array<any>, errors: Record<string, string>, pages: number }} result
 */
export async function saveFftaCalendar(store, result, now = Date.now()) {
	const previous = await readFftaCalendar(store);
	const failedAll = result.pages === 0 && Object.keys(result.errors).length > 0;
	const data = {
		fetchedAt: now,
		ok: Object.keys(result.errors).length === 0,
		errors: result.errors,
		pages: result.pages,
		lastSuccessAt: failedAll ? (previous?.lastSuccessAt ?? null) : now,
		items: failedAll ? (previous?.items ?? []) : result.items
	};
	await store.set(FFTA_KEY, JSON.stringify(data));
	return data;
}

/** @returns {Promise<any | null>} */
export async function readFftaCalendar(store) {
	return (await store.get(FFTA_KEY, { type: 'json' })) ?? null;
}
