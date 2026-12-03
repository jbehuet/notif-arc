import { Bucket } from '$lib/utils/bucket.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { CATEGORIES, sanitizeCategories } from '$lib/shared/categories.js';
import { loadClicks } from '$lib/server/activity.js';
import { activityStats } from '$lib/shared/activityStats.js';
import { SettingsStore } from '$lib/shared/settings.js';
import { shortDate } from '$lib/server/format.js';

const label = (slug) => CATEGORIES.find((c) => c.slug === slug)?.short ?? slug;

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const settings = await new SettingsStore(store).get();
	const subscribers = await new SubscribersStore(store).list();
	const stats = activityStats({
		subscribers,
		clicks: await loadClicks(store),
		inactiveDays: settings.inactiveDays
	});

	const byCategory = {};
	for (const w of stats.weeks)
		for (const [c, n] of Object.entries(w.byCategory)) byCategory[c] = (byCategory[c] ?? 0) + n;

	return {
		trackingSince: stats.trackingStart ? shortDate(stats.trackingStart) : null,
		inactiveDays: settings.inactiveDays,
		active: stats.active,
		weeks: stats.weeks.map((w) => ({
			label: w.label,
			count: w.count,
			detail: Object.entries(w.byCategory)
				.sort((a, b) => b[1] - a[1])
				.map(([c, n]) => `${label(c)} : ${n}`)
				.join(', ')
		})),
		clicksByCategory: CATEGORIES.map((c) => ({
			slug: c.slug,
			label: c.label,
			count: byCategory[c.slug] ?? 0
		})),
		weeksTotal: stats.weeks.reduce((n, w) => n + w.count, 0),
		months: stats.months,
		followersByCategory: CATEGORIES.map((c) => ({
			slug: c.slug,
			label: c.label,
			count: subscribers.filter(
				(s) => s.status === 'confirmed' && sanitizeCategories(s.categories).includes(c.slug)
			).length
		})),
		monthsTotal: stats.months.reduce((n, m) => n + m.count, 0)
	};
};
