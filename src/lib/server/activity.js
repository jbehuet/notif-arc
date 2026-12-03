import { CLICKS_PREFIX, parseClickKey } from '$lib/shared/activity.js';

/** Clics enregistrés (clés « activity/clicks/… », sans lecture des contenus). */
export async function loadClicks(store) {
	const { blobs = [] } = (await store.list({ prefix: CLICKS_PREFIX })) ?? {};
	return blobs.map((b) => parseClickKey(b.key)).filter(Boolean);
}
