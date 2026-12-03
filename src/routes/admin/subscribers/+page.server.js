import { Bucket } from '$lib/utils/bucket.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { sanitizeCategories } from '$lib/shared/categories.js';
import { sanitizeDepartments } from '$lib/shared/departments.js';
import { recentRuns } from '$lib/server/runs.js';
import { shortDate, shortDateTime, sinceLabel } from '$lib/server/format.js';
import { loadClicks } from '$lib/server/activity.js';
import { activityStats } from '$lib/shared/activityStats.js';
import { INACTIVE_DAYS } from '$lib/shared/activity.js';

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const list = await new SubscribersStore(store).list();
	const [lastRun] = await recentRuns(store, 1);
	const stats = activityStats({ subscribers: list, clicks: await loadClicks(store) });

	const subscribers = [...list]
		.sort((a, b) => (b.ts || 0) - (a.ts || 0))
		.map((s) => ({
			email: s.email,
			status: s.status,
			categories: sanitizeCategories(s.categories),
			departments: sanitizeDepartments(s.departments),
			date: shortDate(s.ts || s.confirmedAt),
			lastClick: sinceLabel(stats.bySubscriber.get(s.email)?.lastClick),
			inactive: stats.bySubscriber.get(s.email)?.inactive ?? false
		}));

	const count = (status) => list.filter((s) => s.status === status).length;
	return {
		subscribers,
		meta: {
			total: list.length,
			confirmed: count('confirmed'),
			pending: count('pending'),
			unsubscribed: count('unsubscribed'),
			inactive: stats.active.inactive
		},
		tracking: {
			since: stats.trackingStart ? shortDate(stats.trackingStart) : null,
			inactiveDays: INACTIVE_DAYS
		},
		lastRun: lastRun ? { ...lastRun, when: shortDateTime(lastRun.time) } : null
	};
};
