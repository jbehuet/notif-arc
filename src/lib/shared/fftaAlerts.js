// Alertes envoyées à la main pour des mandats publiés sur ffta.fr mais pas encore
// sur CRNATA, gardées dans « ffta/alerts.json » :
// { alerts: { <identifiant ffta.fr>: { category, start, dep, place, mandateUrl, sentAt, … } } }
//
// Quand CRNATA publie ensuite le mandat, la tâche check-crnata le reconnaît (même
// discipline, même date de début, même département) et ne renvoie pas d'alerte.

import { normalizePlace } from './fftaCalendar.js';
import { parseDates, parsePlace } from './eventFormat.js';
import { setFftaLink } from './fftaStore.js';

export const FFTA_ALERTS_KEY = 'ffta/alerts.json';

const iso = (time) => new Date(time).toISOString().slice(0, 10);
const fr = (isoDate) => isoDate.split('-').reverse().join('/');

/** @returns {Promise<Record<string, any>>} alertes par identifiant ffta.fr */
export async function readFftaAlerts(store) {
	return (await store.get(FFTA_ALERTS_KEY, { type: 'json' }))?.alerts ?? {};
}

export async function writeFftaAlerts(store, alerts) {
	await store.set(FFTA_ALERTS_KEY, JSON.stringify({ alerts }));
}

/** « SAINT MEDARD EN JALLES » → « Saint Medard En Jalles » */
function titleCase(text) {
	return String(text)
		.toLowerCase()
		.replace(/(^|[\s'-])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
}

/**
 * Compétition ffta.fr au format des mandats CRNATA (titre « Lieu (dép.) », date
 * « - JJ/MM/AAAA - JJ/MM/AAAA ») : mêmes emails, même suivi des clics.
 */
export function fftaEvent(item, dep) {
	const place = titleCase(item.place || item.name);
	return {
		href: item.mandateUrl,
		title: dep ? `${place} (${dep})` : place,
		date: `- ${fr(item.dates.start)} - ${fr(item.dates.end ?? item.dates.start)}`
	};
}

// Départements connus par ville (« ffta/places.json » : { places: { <ville normalisée>: '33' } }),
// retenus à chaque alerte et à chaque import, pour ne les choisir qu'une fois.
export const FFTA_PLACES_KEY = 'ffta/places.json';

/** @returns {Promise<Record<string, string>>} */
export async function readKnownPlaces(store) {
	return (await store.get(FFTA_PLACES_KEY, { type: 'json' }))?.places ?? {};
}

/**
 * Retient les départements des villes données (le dernier choix l'emporte). N'écrit que
 * s'il y a du nouveau.
 * @param {Array<{ place: string, dep: string }>} entries
 */
export async function rememberPlaces(store, entries) {
	const places = await readKnownPlaces(store);
	let changed = false;
	for (const { place, dep } of entries) {
		const key = normalizePlace(place);
		if (!key || !dep || places[key] === dep) continue;
		places[key] = dep;
		changed = true;
	}
	if (changed) await store.set(FFTA_PLACES_KEY, JSON.stringify({ places }));
	return places;
}

/** Villes et départements des mandats CRNATA (titre « Ville (33) »). */
export function placesFromEvents(crnata) {
	const entries = [];
	for (const list of Object.values(crnata ?? {})) {
		if (!Array.isArray(list)) continue;
		for (const e of list) {
			const { city, dep } = parsePlace(e.title);
			if (city && dep) entries.push({ place: city, dep });
		}
	}
	return entries;
}

/**
 * Département probable d'une compétition ffta.fr : code postal du titre, sinon ville déjà
 * retenue (alerte ou ancien mandat), sinon ville d'un mandat CRNATA en ligne. '' si
 * inconnu (l'administrateur le choisit).
 * @param {any} item
 * @param {Record<string, any[]>} crnata mandats CRNATA par discipline
 * @param {Record<string, string>} [known] départements retenus par ville
 */
export function guessDepartment(item, crnata, known = {}) {
	if (item.dep) return item.dep;
	const place = normalizePlace(item.place);
	if (!place) return '';
	if (known[place]) return known[place];
	for (const list of Object.values(crnata ?? {})) {
		if (!Array.isArray(list)) continue;
		for (const e of list) {
			const { city, dep } = parsePlace(e.title);
			if (dep && normalizePlace(city) === place) return dep;
		}
	}
	return '';
}

/**
 * Mandats alertés depuis ffta.fr, pas encore publiés sur CRNATA et pas encore passés,
 * au format CRNATA (avec `source: 'ffta'`), pour la liste de l'accueil.
 * @param {Record<string, any>} alerts
 * @param {string} today « AAAA-MM-JJ »
 * @returns {Record<string, any[]>}
 */
export function pendingFftaEvents(alerts, today) {
	const byCat = {};
	for (const a of Object.values(alerts ?? {})) {
		const end = a.end ?? a.start;
		if (a.crnataHref || !a.mandateUrl || !a.start || end < today) continue;
		const event = fftaEvent(
			{ place: a.place, mandateUrl: a.mandateUrl, dates: { start: a.start, end } },
			a.dep
		);
		(byCat[a.category] ??= []).push({ ...event, source: 'ffta' });
	}
	return byCat;
}

/** Le mandat CRNATA est-il celui de l'alerte ? Même discipline, date de début et département. */
export function matchesAlert(alert, category, event) {
	if (!alert || alert.crnataHref || alert.category !== category) return false;
	const d = parseDates(event?.date);
	if (!d || iso(d.start) !== alert.start) return false;
	return Boolean(alert.dep) && parsePlace(event.title).dep === alert.dep;
}

/**
 * Retire des nouveaux mandats CRNATA ceux déjà alertés depuis ffta.fr (une alerte
 * n'absorbe qu'un mandat). Hors dryRun, enregistre le rapprochement.
 * @param {any} store
 * @param {Record<string, any[]>} newByCategory nouveaux mandats CRNATA par discipline
 * @returns {Promise<{ fresh: Record<string, any[]>, absorbed: Array<{ category: string, event: any, alert: any }> }>}
 */
export async function absorbAlerted(
	store,
	newByCategory,
	{ dryRun = false, now = Date.now() } = {}
) {
	const alerts = await readFftaAlerts(store);
	const open = Object.values(alerts).filter((a) => !a.crnataHref);
	const fresh = {};
	const absorbed = [];
	for (const [category, list] of Object.entries(newByCategory)) {
		fresh[category] = [];
		for (const event of list ?? []) {
			const alert = open.find((a) => matchesAlert(a, category, event));
			if (!alert) {
				fresh[category].push(event);
				continue;
			}
			alert.crnataHref = event.href;
			alert.matchedAt = now;
			absorbed.push({ category, event, alert });
		}
	}
	if (absorbed.length && !dryRun) {
		await writeFftaAlerts(store, alerts);
		for (const { event, alert } of absorbed) await setFftaLink(store, event.href, alert.id);
	}
	return { fresh, absorbed };
}
