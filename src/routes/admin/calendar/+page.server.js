import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { CATEGORIES } from '#lib/shared/categories.js';
import { fail } from '@sveltejs/kit';
import {
	FFTA_DAYS,
	fetchFftaCalendar,
	findCrnataMandate,
	mandateStatus
} from '#lib/shared/fftaCalendar.js';
import { parsePlace } from '#lib/shared/eventFormat.js';
import { readFftaCalendar, saveFftaCalendar } from '#lib/shared/fftaStore.js';
import { shortDateTime } from '#lib/server/format.js';

/** Délai minimum entre deux lectures : ffta.fr refuse les visites répétées. */
export const _READ_INTERVAL_MS = 60 * 60 * 1000;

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

/** « 12–13 déc. », « 30 déc.–2 janv. » */
function dayLabel(dates) {
	if (!dates) return '';
	const [, sm, sd] = dates.start.split('-').map(Number);
	const [, em, ed] = dates.end.split('-').map(Number);
	if (dates.start === dates.end) return `${sd} ${MONTHS[sm - 1]}`;
	if (sm === em) return `${sd}–${ed} ${MONTHS[sm - 1]}`;
	return `${sd} ${MONTHS[sm - 1]}–${ed} ${MONTHS[em - 1]}`;
}

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const [calendar, events] = await Promise.all([
		readFftaCalendar(store),
		new EventsStore(store).get()
	]);
	const today = new Date().toISOString().slice(0, 10);
	// Département : absent de la liste ffta.fr, repris du mandat CRNATA quand il est retrouvé.
	const titles = new Map(
		Object.values(events)
			.filter(Array.isArray)
			.flat()
			.map((e) => [e.href, e.title])
	);
	const items = (calendar?.items ?? [])
		.filter((i) => !i.dates || i.dates.end >= today)
		.map((i) => {
			const crnataHref = findCrnataMandate(i, events);
			const category = CATEGORIES.find((c) => c.slug === i.category);
			return {
				...i,
				dep: i.dep || (crnataHref ? parsePlace(titles.get(crnataHref)).dep : ''),
				day: dayLabel(i.dates) || i.dateText,
				crnataHref,
				status: mandateStatus(i, crnataHref),
				categoryLabel: category?.label ?? null,
				color: category?.color ?? null
			};
		});
	return {
		fetchedAt: calendar ? shortDateTime(calendar.fetchedAt) : null,
		lastCompleteAt: calendar?.lastCompleteAt ? shortDateTime(calendar.lastCompleteAt) : null,
		complete: Boolean(calendar?.ok),
		// Ancien format (lecture par département) : premier message d'erreur.
		error: calendar?.error ?? Object.values(calendar?.errors ?? {})[0] ?? null,
		months: Math.round(FFTA_DAYS / 30),
		nextReadAt:
			calendar?.fetchedAt && Date.now() - calendar.fetchedAt < _READ_INTERVAL_MS
				? shortDateTime(calendar.fetchedAt + _READ_INTERVAL_MS)
				: null,
		items
	};
};

export const actions = {
	// Lecture manuelle (pas de lecture automatique pour l'instant) : au plus une par heure,
	// limitée à 8 s (fonctions Netlify).
	read: async () => {
		const store = Bucket();
		const previous = await readFftaCalendar(store);
		if (previous?.fetchedAt && Date.now() - previous.fetchedAt < _READ_INTERVAL_MS) {
			return fail(429, {
				error: `Une lecture par heure au plus : prochaine possible à ${shortDateTime(previous.fetchedAt + _READ_INTERVAL_MS)}.`
			});
		}
		const result = await fetchFftaCalendar({ deadline: Date.now() + 8000, pauseMs: 1500 });
		await saveFftaCalendar(store, result);
		return { read: true, pages: result.pages, count: result.items.length, error: result.error };
	}
};
