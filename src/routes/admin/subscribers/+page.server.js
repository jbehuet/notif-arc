import { Bucket } from '$lib/utils/bucket.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { sanitizeCategories } from '$lib/shared/categories.js';
import { departmentsLabel, sanitizeDepartments } from '$lib/shared/departments.js';
import { recentRuns } from '$lib/server/runs.js';
import { shortDate, shortDateTime, sinceLabel } from '$lib/server/format.js';
import { loadClicks } from '$lib/server/activity.js';
import { activityStats } from '$lib/shared/activityStats.js';
import { SettingsStore } from '$lib/shared/settings.js';

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const settings = await new SettingsStore(store).get();
	const list = await new SubscribersStore(store).list();
	const [lastRun] = await recentRuns(store, 1);
	const stats = activityStats({
		subscribers: list,
		clicks: await loadClicks(store),
		inactiveDays: settings.inactiveDays
	});

	const subscribers = [...list]
		.sort((a, b) => (b.ts || 0) - (a.ts || 0))
		.map((s) => ({
			email: s.email,
			status: s.status,
			anonymized: s.anonymized === true,
			categories: sanitizeCategories(s.categories),
			departments: sanitizeDepartments(s.departments),
			departmentsLabel: departmentsLabel(s.departments),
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
			inactiveDays: settings.inactiveDays
		},
		lastRun: lastRun ? { ...lastRun, when: shortDateTime(lastRun.time) } : null
	};
};
