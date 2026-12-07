// Dernière lecture du calendrier ffta.fr, gardée dans « ffta/calendar.json ».
import { FFTA_KEY } from './fftaCalendar.js';

const byStart = (a, b) =>
	(a.dates?.start ?? '9').localeCompare(b.dates?.start ?? '9') || a.id - b.id;

/**
 * Enregistre une lecture. Lecture complète : elle remplace le calendrier. Lecture
 * interrompue (refus de ffta.fr…) : les compétitions lues sont mises à jour, les autres
 * gardent leur lecture précédente.
 * @param {any} store
 * @param {{ items: Array<any>, error: string | null, pages: number, complete: boolean }} result
 */
export async function saveFftaCalendar(store, result, now = Date.now()) {
	const previous = await readFftaCalendar(store);
	const fresh = new Set(result.items.map((i) => i.id));
	const kept = result.complete ? [] : (previous?.items ?? []).filter((i) => !fresh.has(i.id));
	const data = {
		fetchedAt: now,
		ok: result.complete && !result.error,
		error: result.error,
		pages: result.pages,
		lastCompleteAt: result.complete ? now : (previous?.lastCompleteAt ?? null),
		items: [...kept, ...result.items].sort(byStart)
	};
	await store.set(FFTA_KEY, JSON.stringify(data));
	return data;
}

/** @returns {Promise<any | null>} */
export async function readFftaCalendar(store) {
	return (await store.get(FFTA_KEY, { type: 'json' })) ?? null;
}
