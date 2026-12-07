// Dernière lecture du calendrier ffta.fr, gardée dans « ffta/calendar.json ».
import { FFTA_KEY } from './fftaCalendar.js';

const byStart = (a, b) =>
	(a.dates?.start ?? '9').localeCompare(b.dates?.start ?? '9') || a.id - b.id;

/**
 * Enregistre une lecture. Les départements lus remplacent leurs compétitions ; ceux en
 * erreur gardent celles de la lecture précédente (ffta.fr refuse parfois des requêtes).
 * @param {any} store
 * @param {{ items: Array<any>, errors: Record<string, string>, pages: number, read?: string[] }} result
 */
export async function saveFftaCalendar(store, result, now = Date.now()) {
	const previous = await readFftaCalendar(store);
	const read = new Set(result.read ?? []);
	const kept = (previous?.items ?? []).filter((i) => !read.has(i.dep));
	const departments = { ...(previous?.departments ?? {}) };
	for (const dep of read) departments[dep] = { readAt: now };
	for (const [dep, error] of Object.entries(result.errors))
		departments[dep] = { ...departments[dep], error, failedAt: now };
	const data = {
		fetchedAt: now,
		ok: Object.keys(result.errors).length === 0,
		errors: result.errors,
		pages: result.pages,
		lastSuccessAt: read.size ? now : (previous?.lastSuccessAt ?? null),
		departments,
		items: [...kept, ...result.items].sort(byStart)
	};
	await store.set(FFTA_KEY, JSON.stringify(data));
	return data;
}

/** @returns {Promise<any | null>} */
export async function readFftaCalendar(store) {
	return (await store.get(FFTA_KEY, { type: 'json' })) ?? null;
}

/** Départements à lire en premier : jamais lus ou lus depuis le plus longtemps. */
export function readingOrder(calendar, deps) {
	const at = (d) => calendar?.departments?.[d]?.readAt ?? 0;
	return [...deps].sort((a, b) => at(a) - at(b));
}
