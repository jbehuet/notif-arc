import { Bucket } from '$lib/utils/bucket.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { sanitizeCategories } from '$lib/shared/categories.js';
import { recentRuns } from '$lib/server/runs.js';
import { shortDate, shortDateTime } from '$lib/server/format.js';

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const list = await new SubscribersStore(store).list();
	const [lastRun] = await recentRuns(store, 1);

	const subscribers = [...list]
		.sort((a, b) => (b.ts || 0) - (a.ts || 0))
		.map((s) => ({
			email: s.email,
			status: s.status,
			categories: sanitizeCategories(s.categories),
			date: shortDate(s.ts || s.confirmedAt)
		}));

	const count = (status) => list.filter((s) => s.status === status).length;
	return {
		subscribers,
		meta: {
			total: list.length,
			confirmed: count('confirmed'),
			pending: count('pending'),
			unsubscribed: count('unsubscribed')
		},
		lastRun: lastRun ? { ...lastRun, when: shortDateTime(lastRun.time) } : null
	};
};
