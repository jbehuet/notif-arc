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

/** « 03/12/2026 » */
export function shortDate(ms) {
	if (!ms) return '';
	return new Date(ms).toLocaleDateString('fr-FR', { timeZone: TZ });
}
