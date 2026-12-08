// Mise en forme des mandats pour l'affichage (titre et date tels que scrapés sur CRNATA,
// ex. titre « Le Bouscat (33) », date « - 05/12/2026 - 06/12/2026 » ou « - 13/12/2026 - Toute la journée »).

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

/** @param {string} title */
export function parsePlace(title = '') {
	const m = String(title)
		.trim()
		.match(/^(.*?)\s*\((\d{2,3}|2A|2B)\)\s*$/i);
	return m ? { city: m[1], dep: m[2].toUpperCase() } : { city: String(title).trim(), dep: '' };
}

/** @param {string} date */
export function parseDates(date = '') {
	const found = [...String(date).matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)].map((m) => ({
		day: m[1],
		month: Number(m[2]),
		year: Number(m[3]),
		time: Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
	}));
	if (found.length === 0) return null;
	const start = found[0];
	const end = found.length > 1 && found[1].time !== start.time ? found[1] : null;
	let days = start.day;
	let month = MONTHS[start.month - 1];
	if (end) {
		days = `${start.day}–${end.day}`;
		if (end.month !== start.month) month = `${MONTHS[start.month - 1]}–${MONTHS[end.month - 1]}`;
	}
	return { days, month, start: start.time };
}

/** @param {{ href: string, title: string, date: string }} event */
export function formatEvent(event) {
	const dates = parseDates(event.date);
	return {
		href: event.href,
		...parsePlace(event.title),
		days: dates?.days ?? '',
		month: dates?.month ?? '',
		rawDate: dates ? '' : String(event.date ?? '').replace(/^[\s-]+/, ''),
		start: dates?.start ?? Number.MAX_SAFE_INTEGER,
		// « ffta » : mandat alerté depuis ffta.fr, pas encore publié sur CRNATA.
		source: event.source ?? null
	};
}

/**
 * Mandats d'une discipline, mis en forme et triés par date de début.
 * @param {any[] | undefined} events
 */
export function formatEvents(events) {
	return (Array.isArray(events) ? events : []).map(formatEvent).sort((a, b) => a.start - b.start);
}

/**
 * Discipline ouverte par défaut : la première (dans l'ordre affiché) qui a au moins un mandat.
 * @param {{ slug: string }[]} categories
 * @param {Record<string, unknown[]>} eventsBySlug
 * @returns {string | null}
 */
export function firstCategoryWithEvents(categories, eventsBySlug) {
	return categories.find((c) => (eventsBySlug?.[c.slug]?.length ?? 0) > 0)?.slug ?? null;
}
