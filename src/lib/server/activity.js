import { CLICKS_PREFIX, SENDS_PREFIX, parseClickKey } from '#lib/shared/activity.js';

/** Clics enregistrés (clés « activity/clicks/… », sans lecture des contenus). */
export async function loadClicks(store) {
	const { blobs = [] } = (await store.list({ prefix: CLICKS_PREFIX })) ?? {};
	return blobs.map((b) => parseClickKey(b.key)).filter(Boolean);
}

/** Alertes reçues : Map identifiant d'activité -> horodatages (fichiers mensuels). */
export async function loadSends(store) {
	const { blobs = [] } = (await store.list({ prefix: SENDS_PREFIX })) ?? {};
	const sends = new Map();
	for (const b of blobs.filter((b) => /^activity\/sends\/\d{4}-\d{2}\.json$/.test(b.key))) {
		const month = (await store.get(b.key, { type: 'json' }).catch(() => null)) ?? {};
		for (const [id, times] of Object.entries(month)) {
			if (!Array.isArray(times)) continue;
			sends.set(id, [...(sends.get(id) ?? []), ...times.filter(Number.isFinite)]);
		}
	}
	return sends;
}
