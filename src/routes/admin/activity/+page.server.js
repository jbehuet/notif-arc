import { Bucket } from '$lib/utils/bucket.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { CATEGORIES, sanitizeCategories } from '$lib/shared/categories.js';
import { loadClicks, loadSends } from '$lib/server/activity.js';
import { StatsStore } from '$lib/shared/statsStore.js';
import { activityStats } from '$lib/shared/activityStats.js';
import { SettingsStore } from '$lib/shared/settings.js';
import { shortDate } from '$lib/server/format.js';

const label = (slug) => CATEGORIES.find((c) => c.slug === slug)?.short ?? slug;
const MONTHS = [
	'janv.',
	'févr.',
	'mars',
	'avr.',
	'mai',
	'juin',
	'juil.',
	'août',
	'sept.',
	'oct.',
	'nov.',
	'déc.'
];
/** « 2026-12 » -> « déc. » ou « déc. 2026 » */
const monthLabel = (key, withYear) => {
	const [y, m] = key.split('-').map(Number);
	return `${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
};

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const settings = await new SettingsStore(store).get();
	const subscribers = await new SubscribersStore(store).list();
	const stats = activityStats({
		subscribers,
		clicks: await loadClicks(store),
		sends: await loadSends(store),
		inactiveAlerts: settings.inactiveAlerts
	});
	const history = await new StatsStore(store).months();
	const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + (Number(b) || 0), 0);
	const detail = (o) =>
		Object.entries(o ?? {})
			.filter(([, n]) => n > 0)
			.sort((a, b) => b[1] - a[1])
			.map(([c, n]) => `${label(c)} : ${n}`)
			.join(', ');
	// 12 derniers mois (mois sans statistique = 0).
	const now = new Date();
	const last12 = Array.from({ length: 12 }, (_, i) => {
		const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1));
		const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
		return {
			key,
			label: monthLabel(key, i === 0 || d.getUTCMonth() === 0),
			m: history.find((h) => h.month === key)
		};
	});

	const byCategory = {};
	for (const w of stats.weeks)
		for (const [c, n] of Object.entries(w.byCategory)) byCategory[c] = (byCategory[c] ?? 0) + n;

	return {
		trackingSince: stats.trackingStart ? shortDate(stats.trackingStart) : null,
		inactiveAlerts: settings.inactiveAlerts,
		mandatesByMonth: last12.map(({ label, m }) => ({
			label,
			count: sum(m?.mandates),
			detail: detail(m?.mandates)
		})),
		alertsByMonth: last12.map(({ label, m }) => ({ label, count: Number(m?.alerts) || 0 })),
		history: [...history].reverse().map((m) => ({
			month: monthLabel(m.month, true),
			mandates: sum(m.mandates),
			alerts: Number(m.alerts) || 0,
			clicks: sum(m.clicks),
			signups: Number(m.signups) || 0,
			confirmations: Number(m.confirmations) || 0,
			unsubscribes: Number(m.unsubscribes) || 0
		})),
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
