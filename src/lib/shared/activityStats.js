// Statistiques d'activité pour l'administration (calcul pur, testable).

import { activityId, isInactive } from './activity.js';

const DAY = 24 * 60 * 60 * 1000;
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

/** Lundi 00:00 UTC de la semaine de `time`. */
function weekStart(time) {
	const d = new Date(time);
	const day = (d.getUTCDay() + 6) % 7; // lundi = 0
	return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}

/**
 * @param {{ subscribers: any[], clicks: { time: number, id: string, category: string | null }[], now?: number, inactiveDays?: number }} p
 */
export function activityStats({ subscribers, clicks, now = Date.now(), inactiveDays }) {
	const lastClickById = new Map();
	for (const c of clicks) {
		if ((lastClickById.get(c.id) ?? 0) < c.time) lastClickById.set(c.id, c.time);
	}
	const trackingStart = clicks.length ? Math.min(...clicks.map((c) => c.time)) : null;

	const bySubscriber = new Map();
	for (const s of subscribers) {
		const lastClick = s.token ? (lastClickById.get(activityId(s.token)) ?? null) : null;
		bySubscriber.set(s.email, {
			lastClick,
			inactive: isInactive(s, lastClick, trackingStart, now, inactiveDays)
		});
	}

	// Clics par semaine, 12 dernières semaines (la semaine en cours comprise).
	const thisWeek = weekStart(now);
	const weeks = Array.from({ length: 12 }, (_, i) => {
		const start = thisWeek - (11 - i) * 7 * DAY;
		const d = new Date(start);
		return {
			start,
			label: `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
			count: 0,
			byCategory: {}
		};
	});
	for (const c of clicks) {
		const w = weeks.find((w) => c.time >= w.start && c.time < w.start + 7 * DAY);
		if (!w) continue;
		w.count++;
		if (c.category) w.byCategory[c.category] = (w.byCategory[c.category] ?? 0) + 1;
	}

	// Inscriptions confirmées par mois, 12 derniers mois.
	const n = new Date(now);
	const months = Array.from({ length: 12 }, (_, i) => {
		const d = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - (11 - i), 1));
		return {
			year: d.getUTCFullYear(),
			month: d.getUTCMonth(),
			label: `${MONTHS[d.getUTCMonth()]}${d.getUTCMonth() === 0 ? ` ${d.getUTCFullYear()}` : ''}`,
			count: 0
		};
	});
	for (const s of subscribers) {
		if (s.status === 'pending') continue;
		const t = s.confirmedAt ?? s.ts;
		if (!t) continue;
		const d = new Date(t);
		const m = months.find((m) => m.year === d.getUTCFullYear() && m.month === d.getUTCMonth());
		if (m) m.count++;
	}

	// Abonnés confirmés ayant cliqué récemment.
	const confirmed = subscribers.filter((s) => s.status === 'confirmed');
	const clickedWithin = (days) =>
		confirmed.filter((s) => (bySubscriber.get(s.email)?.lastClick ?? 0) >= now - days * DAY).length;

	return {
		trackingStart,
		bySubscriber,
		weeks,
		months: months.map(({ label, count }) => ({ label, count })),
		active: {
			confirmed: confirmed.length,
			d30: clickedWithin(30),
			d90: clickedWithin(90),
			inactive: confirmed.filter((s) => bySubscriber.get(s.email)?.inactive).length
		},
		totalClicks: clicks.length
	};
}
