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

/**
 * Département probable d'une compétition ffta.fr : code postal du titre, sinon ville
 * déjà vue dans un mandat CRNATA. '' si inconnu (l'administrateur le choisit).
 * @param {any} item
 * @param {Record<string, any[]>} crnata mandats CRNATA par discipline
 */
export function guessDepartment(item, crnata) {
	if (item.dep) return item.dep;
	const place = normalizePlace(item.place);
	if (!place) return '';
	for (const list of Object.values(crnata ?? {})) {
		if (!Array.isArray(list)) continue;
		for (const e of list) {
			const { city, dep } = parsePlace(e.title);
			if (dep && normalizePlace(city) === place) return dep;
		}
	}
	return '';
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
