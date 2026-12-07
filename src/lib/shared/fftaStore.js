// Calendrier ffta.fr importé, gardé dans « ffta/calendar.json ».
import { FFTA_KEY } from './fftaCalendar.js';

/** Au-delà, l'administration signale que le calendrier n'est plus à jour. */
export const FFTA_STALE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

const byStart = (a, b) =>
	(a.dates?.start ?? '9').localeCompare(b.dates?.start ?? '9') || a.id - b.id;

/**
 * Ajoute les compétitions importées : une compétition déjà connue est remplacée (dates,
 * annulation, mandat), les autres sont gardées (les pages peuvent être importées à part).
 * @param {any} store
 * @param {Array<any>} items compétitions lues dans les pages importées
 */
export async function importFftaItems(store, items, now = Date.now()) {
	const previous = await readFftaCalendar(store);
	const fresh = new Map(items.map((i) => [i.id, i]));
	const kept = (previous?.items ?? []).filter((i) => !fresh.has(i.id));
	const data = {
		importedAt: now,
		items: [...kept, ...fresh.values()].sort(byStart)
	};
	await store.set(FFTA_KEY, JSON.stringify(data));
	return { added: items.filter((i) => !previous?.items?.some((p) => p.id === i.id)).length, data };
}

/** @returns {Promise<any | null>} */
export async function readFftaCalendar(store) {
	return (await store.get(FFTA_KEY, { type: 'json' })) ?? null;
}

/** Date de la dernière mise à jour (import, ou lecture de l'ancienne version). */
export const fftaUpdatedAt = (calendar) => calendar?.importedAt ?? calendar?.fetchedAt ?? null;

/** Jours depuis la dernière mise à jour si elle est trop ancienne (ou jamais : Infinity), sinon null. */
export function fftaStaleDays(calendar, now = Date.now()) {
	const at = fftaUpdatedAt(calendar);
	if (!at) return Infinity;
	const days = Math.floor((now - at) / DAY);
	return days >= FFTA_STALE_DAYS ? days : null;
}

// Rapprochements manuels mandat CRNATA ↔ compétition ffta.fr, quand le rapprochement
// automatique échoue (lieu mal orthographié, date ou discipline différentes).
export const FFTA_LINKS_KEY = 'ffta/links.json';

/** @returns {Promise<Record<string, string>>} lien du mandat CRNATA → identifiant ffta.fr */
export async function readFftaLinks(store) {
	return (await store.get(FFTA_LINKS_KEY, { type: 'json' }))?.links ?? {};
}

/** Lie un mandat CRNATA à une compétition ffta.fr (id null : supprime le lien). */
export async function setFftaLink(store, href, id) {
	const links = await readFftaLinks(store);
	// Une compétition ffta.fr n'est liée qu'à un seul mandat.
	for (const [h, v] of Object.entries(links)) if (v === id) delete links[h];
	if (id) links[href] = id;
	else delete links[href];
	await store.set(FFTA_LINKS_KEY, JSON.stringify({ links }));
	return links;
}
