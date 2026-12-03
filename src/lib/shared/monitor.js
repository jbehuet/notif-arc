// Surveillance de la vérification CRNATA : détection des échecs et décision d'alerter
// l'administrateur (logique pure, testable). L'état est gardé dans « monitor.json ».

const DAY = 24 * 60 * 60 * 1000;
/** Délai minimum entre deux alertes pour un même problème qui dure. */
export const REALERT_AFTER = DAY;

/** Le mandat est-il encore à venir ? Date illisible : on le considère à venir. */
export function isUpcoming(event, now = Date.now()) {
	const dates = [...String(event?.date ?? '').matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)];
	if (dates.length === 0) return true;
	const [, d, m, y] = dates.at(-1);
	return Date.UTC(Number(y), Number(m) - 1, Number(d)) + DAY >= now;
}

/**
 * Une liste vide est suspecte si des mandats encore à venir étaient en ligne au passage
 * précédent : page CRNATA modifiée ou en erreur, plutôt que fin de saison.
 * @returns {string | null} message d'erreur, ou null si le résultat est plausible
 */
export function suspiciousResult(previous, fresh, now = Date.now()) {
	if ((fresh ?? []).length > 0) return null;
	const upcoming = (previous ?? []).filter((e) => isUpcoming(e, now)).length;
	return upcoming > 0
		? `aucun mandat trouvé alors que ${upcoming} mandat${upcoming > 1 ? 's' : ''} à venir étai${upcoming > 1 ? 'ent' : 't'} en ligne`
		: null;
}

/**
 * @param {{ failing?: Record<string, { since: number, message: string }>, lastAlertAt?: number | null }} previous
 * @param {Record<string, string>} failures discipline -> message, pour ce passage
 * @returns {{ state: any, notify: 'alert' | 'recovered' | null }}
 */
export function nextMonitorState(previous, failures, now = Date.now()) {
	const before = previous?.failing ?? {};
	const cats = Object.keys(failures ?? {});

	if (cats.length === 0) {
		return {
			state: { failing: {}, lastAlertAt: null },
			notify: Object.keys(before).length > 0 ? 'recovered' : null
		};
	}

	const failing = Object.fromEntries(
		cats.map((c) => [c, { since: before[c]?.since ?? now, message: failures[c] }])
	);
	const hasNew = cats.some((c) => !before[c]);
	const last = previous?.lastAlertAt ?? null;
	const notify = hasNew || !last || now - last >= REALERT_AFTER ? 'alert' : null;
	return { state: { failing, lastAlertAt: notify ? now : last }, notify };
}
