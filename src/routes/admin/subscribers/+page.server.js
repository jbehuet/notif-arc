import { Bucket } from '#lib/utils/bucket.js';
import { SubscribersStore } from '#lib/shared/subscribersStore.js';
import { CATEGORIES, sanitizeCategories } from '#lib/shared/categories.js';
import { departmentsLabel, sanitizeDepartments } from '#lib/shared/departments.js';
import { recentRuns } from '#lib/server/runs.js';
import { dateTime, shortDate, shortDateTime, sinceLabel } from '#lib/server/format.js';
import { loadClicks, loadSends } from '#lib/server/activity.js';
import { activityStats } from '#lib/shared/activityStats.js';
import { SettingsStore } from '#lib/shared/settings.js';

const categoryLabel = (slug) => CATEGORIES.find((c) => c.slug === slug)?.label ?? null;

/**
 * Historique complet, du plus récent au plus ancien : alertes reçues, clics et
 * étapes de l'abonnement.
 */
function history(s, activity) {
	const step = (time, title, muted = false) => ({ time, type: 'step', title, muted });
	return [
		...activity.map((e) =>
			e.type === 'alert'
				? { time: e.time, type: 'alert', title: 'Alerte reçue' }
				: {
						time: e.time,
						type: 'click',
						title: 'Clic',
						extra: categoryLabel(e.category) ? ` sur un mandat ${categoryLabel(e.category)}` : ''
					}
		),
		step(s.anonymizedAt, 'Anonymisé'),
		step(s.unsubscribedAt, 'Désinscription'),
		step(s.preferencesUpdatedAt, 'Préférences modifiées'),
		step(s.confirmedAt, 'Inscription confirmée'),
		step(s.ts, 'Inscription', true)
	]
		.filter((e) => e.time)
		.sort((a, b) => b.time - a.time)
		.map((e) => ({ ...e, date: dateTime(e.time) }));
}

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const settings = await new SettingsStore(store).get();
	const list = await new SubscribersStore(store).list();
	const [lastRun] = await recentRuns(store, 1);
	const stats = activityStats({
		subscribers: list,
		clicks: await loadClicks(store),
		sends: await loadSends(store),
		inactiveAlerts: settings.inactiveAlerts
	});

	const subscribers = list.map((s) => {
		const a = stats.bySubscriber.get(s.email) ?? {};
		return {
			email: s.email,
			status: s.status,
			anonymized: s.anonymized === true,
			categories: sanitizeCategories(s.categories),
			departments: sanitizeDepartments(s.departments),
			departmentsLabel: departmentsLabel(s.departments),
			ts: s.ts || s.confirmedAt || 0,
			date: shortDate(s.ts || s.confirmedAt),
			// Historique (dates déjà formatées, heure de Paris).
			signedUpAt: shortDate(s.ts),
			confirmedAt: shortDate(s.confirmedAt),
			preferencesUpdatedAt: shortDate(s.preferencesUpdatedAt),
			unsubscribedAt: shortDate(s.unsubscribedAt),
			anonymizedAt: shortDate(s.anonymizedAt),
			// Engagement.
			lastClickTime: a.lastClick ?? 0,
			lastClick: sinceLabel(a.lastClick),
			lastClickDate: shortDate(a.lastClick),
			lastClickCategory: categoryLabel(a.lastClickCategory),
			clicks: a.clicks ?? 0,
			received: a.received ?? 0,
			lastAlert: shortDate(a.lastAlert),
			alertsSinceClick: a.alertsSinceClick ?? 0,
			alertsClicked: a.alertsClicked ?? 0,
			history: history(s, a.history ?? []),
			inactive: a.inactive ?? false
		};
	});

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
			inactiveAlerts: settings.inactiveAlerts
		},
		lastRun: lastRun ? { ...lastRun, when: shortDateTime(lastRun.time) } : null
	};
};
