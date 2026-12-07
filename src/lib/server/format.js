// Dates affichées dans l'administration, à l'heure de Paris (calculées côté serveur).
const TZ = 'Europe/Paris';

/** « 03/12 à 07:01 » */
export function shortDateTime(ms) {
	if (!ms) return '';
	const d = new Date(ms);
	const day = d.toLocaleDateString('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
	const time = d.toLocaleTimeString('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
	return `${day} à ${time}`;
}

/** « 03/12/2026 à 07:01 » */
export function dateTime(ms) {
	if (!ms) return '';
	const d = new Date(ms);
	const time = d.toLocaleTimeString('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
	return `${d.toLocaleDateString('fr-FR', { timeZone: TZ })} à ${time}`;
}

/** « 03/12/2026 » */
export function shortDate(ms) {
	if (!ms) return '';
	return new Date(ms).toLocaleDateString('fr-FR', { timeZone: TZ });
}

/** « aujourd'hui », « hier », « il y a 12 j » ; « jamais » sans date. */
export function sinceLabel(ms, now = Date.now()) {
	if (!ms) return 'jamais';
	const days = Math.floor((now - ms) / (24 * 60 * 60 * 1000));
	if (days <= 0) return 'aujourd’hui';
	if (days === 1) return 'hier';
	return `il y a ${days} j`;
}
