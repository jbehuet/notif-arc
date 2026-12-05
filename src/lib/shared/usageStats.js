// Statistiques d'utilisation de l'administration (page Activité) : calculs purs, testés à part.

/** Clé de mois « AAAA-MM » (UTC). */
export const monthKey = (d) =>
	`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

/**
 * Nombre d'abonnés confirmés à la fin de chaque mois, reconstitué depuis la liste :
 * inscrit depuis la confirmation (ou l'inscription pour les plus anciens), jusqu'à la
 * désinscription. Les désinscrits sans date ne peuvent pas être placés : ignorés.
 * @param {Array<any>} subscribers
 * @param {string[]} months clés « AAAA-MM », mois courant compté jusqu'à `now`
 */
export function subscriberCounts(subscribers, months, now = Date.now()) {
	const periods = [];
	for (const s of subscribers ?? []) {
		const start = s.confirmedAt ?? (s.status === 'confirmed' ? s.ts : null);
		if (!start) continue;
		const end = s.status === 'confirmed' ? Infinity : (s.unsubscribedAt ?? s.anonymizedAt);
		if (!end) continue;
		periods.push([Number(start), Number(end)]);
	}
	return months.map((key) => {
		const [y, m] = key.split('-').map(Number);
		const at = Math.min(Date.UTC(y, m, 1) - 1, now);
		return periods.filter(([a, b]) => a <= at && b > at).length;
	});
}

/** Clics pour 100 alertes (arrondi), ou null sans alerte. */
export const clickRate = (clicks, alerts) =>
	alerts > 0 ? Math.round((clicks / alerts) * 100) : null;

/**
 * Mandats les plus cliqués sur les mois donnés (fiches « top » des statistiques mensuelles).
 * @param {Array<any>} months statistiques mensuelles
 */
export function topMandates(months, limit = 10) {
	const all = new Map();
	for (const m of months ?? []) {
		for (const [href, row] of Object.entries(m?.top ?? {})) {
			const prev = all.get(href);
			if (prev) prev.clicks += Number(row?.n) || 0;
			else
				all.set(href, {
					href,
					title: row?.t ?? '',
					date: row?.d ?? '',
					category: row?.c ?? null,
					clicks: Number(row?.n) || 0
				});
		}
	}
	return [...all.values()].sort((a, b) => b.clicks - a.clicks).slice(0, limit);
}

/** Somme d'un groupe de compteurs (« clicks », « reasons »…) sur plusieurs mois. */
export function sumGroup(months, group) {
	const out = {};
	for (const m of months ?? [])
		for (const [k, n] of Object.entries(m?.[group] ?? {}))
			out[k] = (out[k] ?? 0) + (Number(n) || 0);
	return out;
}
