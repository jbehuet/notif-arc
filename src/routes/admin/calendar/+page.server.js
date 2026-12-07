import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { CATEGORIES } from '#lib/shared/categories.js';
import { fail } from '@sveltejs/kit';
import {
	fftaUrl,
	findCrnataMandate,
	mandateStatus,
	parseFftaPage
} from '#lib/shared/fftaCalendar.js';
import { parseDates, parsePlace } from '#lib/shared/eventFormat.js';
import {
	fftaStaleDays,
	fftaUpdatedAt,
	importFftaItems,
	readFftaCalendar
} from '#lib/shared/fftaStore.js';
import { shortDateTime } from '#lib/server/format.js';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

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
	// Synchronisation dans l'autre sens : mandats CRNATA à venir, dans la période importée,
	// qu'aucune compétition ffta.fr ne retrouve (lieu ou date différents, compétition absente…).
	const linked = new Set(items.map((i) => i.crnataHref).filter(Boolean));
	const dated = items.filter((i) => i.dates);
	const until = dated.reduce((max, i) => (i.dates.start > max ? i.dates.start : max), '');
	const crnataOnly = [];
	for (const [slug, list] of Object.entries(events)) {
		if (!Array.isArray(list)) continue;
		const category = CATEGORIES.find((c) => c.slug === slug);
		for (const e of list) {
			const d = parseDates(e.date);
			if (!d || linked.has(e.href)) continue;
			const start = new Date(d.start).toISOString().slice(0, 10);
			if (start < today || !until || start > until) continue;
			const place = parsePlace(e.title);
			crnataOnly.push({
				href: e.href,
				start,
				day: `${Number(d.days.split('–')[0])}${d.days.includes('–') ? `–${Number(d.days.split('–')[1])}` : ''} ${d.month}`,
				place: place.dep ? `${place.city} (${place.dep})` : place.city,
				categoryLabel: category?.label ?? slug,
				color: category?.color ?? null
			});
		}
	}
	crnataOnly.sort((a, b) => a.start.localeCompare(b.start));
	const updatedAt = fftaUpdatedAt(calendar);
	return {
		updatedAt: updatedAt ? shortDateTime(updatedAt) : null,
		staleDays: fftaStaleDays(calendar),
		// Liste ffta.fr de la ligue sur 4 mois, à ouvrir puis enregistrer depuis le navigateur.
		openUrl: fftaUrl({ start: iso(Date.now()), end: iso(Date.now() + 120 * 86_400_000) }),
		items,
		crnataOnly
	};
};

export const actions = {
	// Import des pages ffta.fr enregistrées depuis le navigateur (« Page web, HTML uniquement »).
	import: async ({ request }) => {
		const files = (await request.formData())
			.getAll('pages')
			.filter((f) => typeof f === 'object' && f && f.size > 0);
		if (files.length === 0)
			return fail(400, { error: 'Choisissez au moins une page enregistrée.' });
		if (files.length > MAX_FILES)
			return fail(400, { error: `${MAX_FILES} pages au plus à la fois.` });
		const items = [];
		const rejected = [];
		for (const file of files) {
			try {
				if (file.size > MAX_FILE_BYTES) throw new Error('trop volumineux');
				items.push(...parseFftaPage(await file.text()).items);
			} catch {
				rejected.push(file.name);
			}
		}
		if (items.length === 0) {
			return fail(400, {
				error: `Aucune compétition trouvée : ${rejected.join(', ') || 'pages vides'}. Enregistrez la page de la liste des compétitions ffta.fr.`
			});
		}
		const { added } = await importFftaItems(Bucket(), items);
		return { imported: true, count: items.length, added, files: files.length, rejected };
	}
};
