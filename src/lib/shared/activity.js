// Activité des abonnés : clics sur les liens des emails.
//
// Les liens des emails portent un identifiant d'activité (« a ») : une empreinte du jeton
// de gestion de l'abonné, qui ne permet pas de retrouver le jeton ni l'email. Chaque clic
// est enregistré dans un blob séparé dont la clé contient toute l'information
// (« activity/clicks/<horodatage>.<identifiant>.<discipline> ») : pas d'écriture dans
// subscribers.json, pas de conflit quand beaucoup d'abonnés cliquent en même temps.

import crypto from 'node:crypto';

export const CLICKS_PREFIX = 'activity/clicks/';
/** Durée de conservation des clics par défaut (réglable dans l'admin, voir settings.js). */
export const CLICKS_RETENTION_DAYS = 183;
/** Seuil d'inactivité par défaut, en jours (réglable dans l'admin, voir settings.js). */
export const INACTIVE_DAYS = 90;

const DAY = 24 * 60 * 60 * 1000;
const ID_RE = /^[0-9a-f]{16}$/;
const CAT_RE = /^[a-z0-9_]{1,32}$/;

/** Identifiant d'activité d'un abonné (16 caractères hexadécimaux), ou '' sans jeton. */
export function activityId(token) {
	if (!token) return '';
	return crypto
		.createHash('sha256')
		.update(`notifarc-activity:${token}`)
		.digest('hex')
		.slice(0, 16);
}

export const isActivityId = (value) => ID_RE.test(String(value ?? ''));

/** Clé du blob d'un clic. */
export function clickKey(time, id, category) {
	const cat = CAT_RE.test(String(category ?? '')) ? category : 'x';
	return `${CLICKS_PREFIX}${Math.floor(time)}.${id}.${cat}`;
}

/** @returns {{ time: number, id: string, category: string | null } | null} */
export function parseClickKey(key) {
	const m = String(key).match(/^activity\/clicks\/(\d+)\.([0-9a-f]{16})\.([a-z0-9_]+)$/);
	if (!m) return null;
	return { time: Number(m[1]), id: m[2], category: m[3] === 'x' ? null : m[3] };
}

/** Le clic est-il assez ancien pour être supprimé ? */
export const isExpiredClick = (key, now = Date.now(), days = CLICKS_RETENTION_DAYS) => {
	const click = parseClickKey(key);
	return Boolean(click) && click.time < now - days * DAY;
};

/**
 * Abonné inactif : confirmé, et ni clic ni confirmation depuis INACTIVE_DAYS, en ne
 * comptant qu'à partir du début du suivi (les anciens emails n'ont pas d'identifiant).
 * @param {{ status: string, confirmedAt?: number, ts?: number }} subscriber
 * @param {number | null} lastClick
 * @param {number | null} trackingStart premier clic enregistré
 */
export function isInactive(
	subscriber,
	lastClick,
	trackingStart,
	now = Date.now(),
	days = INACTIVE_DAYS
) {
	if (subscriber.status !== 'confirmed' || !trackingStart) return false;
	const since = Math.max(
		lastClick ?? 0,
		subscriber.confirmedAt ?? subscriber.ts ?? 0,
		trackingStart
	);
	return now - since > days * DAY;
}
