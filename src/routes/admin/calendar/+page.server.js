import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { CATEGORIES } from '#lib/shared/categories.js';
import { fail } from '@sveltejs/kit';
import {
	fftaUrl,
	findCrnataMandate,
	mandateStatus,
	normalizePlace,
	parseFftaPage
} from '#lib/shared/fftaCalendar.js';
import { parseDates, parsePlace } from '#lib/shared/eventFormat.js';
import {
	fftaStaleDays,
	fftaUpdatedAt,
	importFftaItems,
	readFftaCalendar,
	readFftaLinks,
	setFftaLink
} from '#lib/shared/fftaStore.js';
import { shortDateTime } from '#lib/server/format.js';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const DAY = 86_400_000;
/** Écart en jours entre deux dates AAAA-MM-JJ. */
const daysBetween = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;
/** Ressemblance de deux lieux : part des mots en commun (0 à 1). */
function placeScore(a, b) {
	const wa = new Set(
		normalizePlace(a)
			.split(' ')
			.filter((w) => w.length > 2)
	);
	const wb = new Set(
		normalizePlace(b)
			.split(' ')
			.filter((w) => w.length > 2)
	);
	if (!wa.size || !wb.size) return 0;
	const common = [...wa].filter((w) => wb.has(w)).length;
	return common / Math.max(wa.size, wb.size);
}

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
	const [calendar, events, links] = await Promise.all([
		readFftaCalendar(store),
		new EventsStore(store).get(),
		readFftaLinks(store)
	]);
	// Liens manuels d'abord : identifiant ffta.fr → mandat CRNATA.
	const manualById = new Map(Object.entries(links).map(([href, id]) => [id, href]));
	const manualHrefs = new Set(Object.keys(links));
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
			const manual = manualById.get(i.id) ?? null;
			const auto = manual ? null : findCrnataMandate(i, events);
			const crnataHref = manual ?? (auto && !manualHrefs.has(auto) ? auto : null);
			const category = CATEGORIES.find((c) => c.slug === i.category);
			return {
				...i,
				dep: i.dep || (crnataHref ? parsePlace(titles.get(crnataHref)).dep : ''),
				day: dayLabel(i.dates) || i.dateText,
				crnataHref,
				manualLink: Boolean(manual),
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
			// Compétitions ffta.fr proches (±10 jours), non liées, pour un rapprochement manuel :
			// même discipline d'abord, puis lieu ressemblant, puis date la plus proche.
			const candidates = items
				.filter(
					(i) => i.dates && !i.crnataHref && !i.cancelled && daysBetween(i.dates.start, start) <= 10
				)
				.map((i) => ({
					i,
					score:
						(i.category === slug ? 2 : 0) +
						placeScore(i.place, place.city) * 2 -
						daysBetween(i.dates.start, start) / 10
				}))
				.sort((a, b) => b.score - a.score)
				.slice(0, 8)
				.map(({ i }) => ({
					id: i.id,
					label: `${i.day} ${i.place || i.name} (${i.categoryLabel ?? i.discipline})`
				}));
			crnataOnly.push({
				href: e.href,
				start,
				day: `${Number(d.days.split('–')[0])}${d.days.includes('–') ? `–${Number(d.days.split('–')[1])}` : ''} ${d.month}`,
				place: place.dep ? `${place.city} (${place.dep})` : place.city,
				categoryLabel: category?.label ?? slug,
				color: category?.color ?? null,
				candidates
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
	// Rapprochement manuel : lie un mandat CRNATA à une compétition ffta.fr.
	link: async ({ request }) => {
		const form = await request.formData();
		const href = String(form.get('href') ?? '');
		const id = String(form.get('id') ?? '');
		const store = Bucket();
		const [calendar, events] = await Promise.all([
			readFftaCalendar(store),
			new EventsStore(store).get()
		]);
		const knownHref = Object.values(events)
			.filter(Array.isArray)
			.some((list) => list.some((e) => e.href === href));
		if (!knownHref || !calendar?.items?.some((i) => i.id === id))
			return fail(400, { linkError: 'Mandat ou compétition introuvable.' });
		await setFftaLink(store, href, id);
		return { linked: true };
	},
	// Supprime un rapprochement manuel.
	unlink: async ({ request }) => {
		const href = String((await request.formData()).get('href') ?? '');
		await setFftaLink(Bucket(), href, null);
		return { unlinked: true };
	},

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
