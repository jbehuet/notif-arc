import { Bucket } from '#lib/utils/bucket.js';
import { SubscribersStore } from '#lib/shared/subscribersStore.js';
import { CATEGORIES, sanitizeCategories } from '#lib/shared/categories.js';
import { loadClicks, loadSends } from '#lib/server/activity.js';
import { StatsStore } from '#lib/shared/statsStore.js';
import { activityStats } from '#lib/shared/activityStats.js';
import { SettingsStore } from '#lib/shared/settings.js';
import { shortDate } from '#lib/server/format.js';
import { parseDates, parsePlace } from '#lib/shared/eventFormat.js';
import { UNSUBSCRIBE_REASONS } from '#lib/shared/unsubscribeReasons.js';
import { clickRate, subscriberCounts, sumGroup, topMandates } from '#lib/shared/usageStats.js';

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

	const months12 = last12.map((x) => x.m).filter(Boolean);
	// Graphiques tirés des statistiques mensuelles : à partir du premier mois enregistré
	// (avant, aucune donnée : afficher 0 laisserait croire qu'il ne s'est rien passé).
	const first = last12.findIndex((x) => x.m);
	const tracked = (first >= 0 ? last12.slice(first) : []).map((x, i) => ({
		...x,
		label: monthLabel(x.key, i === 0 || x.key.endsWith('-01'))
	}));
	const current = last12.at(-1).m;
	const counts = subscriberCounts(
		subscribers,
		last12.map((x) => x.key)
	);

	// Taux de clic : seulement les mois où les alertes sont comptées (par discipline depuis
	// cette version), pour ne pas rapporter des clics à des alertes non comptées.
	const rateMonths = months12.filter((m) => Number(m.alerts) > 0);
	const catMonths = months12.filter((m) => m.alertsByCat);
	const catClicks = sumGroup(catMonths, 'clicks');
	const catAlerts = sumGroup(catMonths, 'alertsByCat');
	const totalClicks = rateMonths.reduce((n, m) => n + sum(m.clicks), 0);
	const totalAlerts = rateMonths.reduce((n, m) => n + Number(m.alerts), 0);

	const reasons = sumGroup(months12, 'reasons');
	const reasonsTotal = sum(reasons);
	const unsubscribes12 = months12.reduce((n, m) => n + (Number(m.unsubscribes) || 0), 0);

	const byCategory = {};
	for (const w of stats.weeks)
		for (const [c, n] of Object.entries(w.byCategory)) byCategory[c] = (byCategory[c] ?? 0) + n;

	return {
		trackingSince: stats.trackingStart ? shortDate(stats.trackingStart) : null,
		inactiveAlerts: settings.inactiveAlerts,
		statsSince: tracked[0] ? monthLabel(tracked[0].key, true) : null,
		mandatesByMonth: tracked.map(({ label, m }) => ({
			label,
			count: sum(m?.mandates),
			detail: detail(m?.mandates)
		})),
		alertsByMonth: tracked.map(({ label, m }) => ({ label, count: Number(m?.alerts) || 0 })),
		alertsThisMonth: Number(current?.alerts) || 0,
		clicksThisMonth: sum(current?.clicks),
		subscribersByMonth: last12.map(({ label }, i) => ({ label, count: counts[i] })),
		subscribersNow: counts.at(-1) ?? 0,
		subscribersStart: counts[0] ?? 0,
		rateByMonth: tracked.map(({ label, m }) => {
			const alerts = Number(m?.alerts) || 0;
			const clicks = sum(m?.clicks);
			return {
				label,
				count: clickRate(clicks, alerts) ?? 0,
				detail: alerts
					? `${clicks} ${clicks > 1 ? 'clics' : 'clic'}, ${alerts} ${alerts > 1 ? 'alertes' : 'alerte'}`
					: 'aucune alerte'
			};
		}),
		rate: clickRate(totalClicks, totalAlerts),
		rateClicks: totalClicks,
		rateAlerts: totalAlerts,
		rateByCategory: CATEGORIES.map((c) => ({
			slug: c.slug,
			label: c.label,
			alerts: catAlerts[c.slug] ?? 0,
			rate: clickRate(catClicks[c.slug] ?? 0, catAlerts[c.slug] ?? 0)
		})),
		topMandates: topMandates(months12).map((m) => {
			const place = parsePlace(m.title);
			const dates = parseDates(m.date);
			return {
				href: m.href,
				city: place.city,
				dep: place.dep,
				when: dates
					? `${dates.days} ${dates.month} ${new Date(dates.start).getUTCFullYear()}`
					: String(m.date).replace(/^[\s-]+/, ''),
				category: m.category ? label(m.category) : '',
				clicks: m.clicks
			};
		}),
		reasons: UNSUBSCRIBE_REASONS.map((r) => ({
			key: r.key,
			label: r.label,
			count: reasons[r.key] ?? 0
		})),
		reasonsTotal,
		unsubscribes12,
		history: [...history].reverse().map((m) => ({
			month: monthLabel(m.month, true),
			mandates: sum(m.mandates),
			alerts: Number(m.alerts) || 0,
			clicks: sum(m.clicks),
			rate: clickRate(sum(m.clicks), Number(m.alerts) || 0),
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
