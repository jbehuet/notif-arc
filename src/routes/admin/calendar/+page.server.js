import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { CATEGORIES } from '#lib/shared/categories.js';
import {
	FFTA_DEPARTMENTS,
	fetchFftaCalendar,
	findCrnataMandate,
	mandateStatus
} from '#lib/shared/fftaCalendar.js';
import { readFftaCalendar, readingOrder, saveFftaCalendar } from '#lib/shared/fftaStore.js';
import { shortDateTime } from '#lib/server/format.js';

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
	const items = (calendar?.items ?? [])
		.filter((i) => !i.dates || i.dates.end >= today)
		.map((i) => {
			const crnataHref = findCrnataMandate(i, events);
			const category = CATEGORIES.find((c) => c.slug === i.category);
			return {
				...i,
				day: dayLabel(i.dates) || i.dateText,
				crnataHref,
				status: mandateStatus(i, crnataHref),
				categoryLabel: category?.label ?? null,
				color: category?.color ?? null
			};
		});
	return {
		fetchedAt: calendar ? shortDateTime(calendar.fetchedAt) : null,
		lastSuccessAt: calendar?.lastSuccessAt ? shortDateTime(calendar.lastSuccessAt) : null,
		errors: calendar?.errors ?? {},
		items
	};
};

export const actions = {
	// Lecture immédiate de ffta.fr, limitée à 8 s (fonctions Netlify) : les départements
	// lus depuis le plus longtemps d'abord ; les autres gardent leur lecture précédente.
	refresh: async () => {
		const store = Bucket();
		const order = readingOrder(await readFftaCalendar(store), Object.values(FFTA_DEPARTMENTS));
		const result = await fetchFftaCalendar({ deadline: Date.now() + 8000, order });
		await saveFftaCalendar(store, result);
		return { refreshed: true, read: result.read.length, count: result.items.length };
	}
};
