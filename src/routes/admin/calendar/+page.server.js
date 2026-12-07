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
import crypto from 'node:crypto';
import { RESEND_FROM, APP_BASE_URL } from '$app/env/private';
import { mailer } from '#lib/server/mailer.js';
import { siteUrl } from '#lib/server/config.js';
import { testProfile } from '#lib/server/announce.js';
import { SubscribersStore } from '#lib/shared/subscribersStore.js';
import { DEPARTMENTS } from '#lib/shared/departments.js';
import {
	guessDepartment,
	placesFromEvents,
	readFftaAlerts,
	readKnownPlaces,
	rememberPlaces
} from '#lib/shared/fftaAlerts.js';
import {
	ALERT_RUN_ID_RE,
	alertRunExists,
	ALERTABLE_CATEGORIES,
	alertTargets,
	countByMandate,
	eventsByCategory,
	fftaAlertEmail,
	sendFftaAlert
} from '#lib/server/fftaAlert.js';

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
	const [calendar, events, links, alerts, known] = await Promise.all([
		readFftaCalendar(store),
		new EventsStore(store).get(),
		readFftaLinks(store),
		readFftaAlerts(store),
		readKnownPlaces(store)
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
			const status = mandateStatus(i, crnataHref);
			const alert = alerts[i.id];
			return {
				...i,
				dep: i.dep || (crnataHref ? parsePlace(titles.get(crnataHref)).dep : ''),
				// Alerte manuelle : mandat ffta.fr absent de CRNATA, à venir, discipline suivie.
				alerted: alert
					? { when: shortDateTime(alert.sentAt), recipients: alert.recipients ?? 0 }
					: null,
				alertable:
					!alert &&
					status === 'ffta' &&
					Boolean(i.dates) &&
					i.dates.start >= today &&
					ALERTABLE_CATEGORIES.includes(i.category),
				depGuess: guessDepartment(i, events, known),
				day: dayLabel(i.dates) || i.dateText,
				crnataHref,
				manualLink: Boolean(manual),
				status,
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
		crnataOnly,
		departments: DEPARTMENTS.map((d) => ({ code: d.code, name: d.name })),
		alertFormId: crypto.randomUUID()
	};
};

/**
 * Mandats choisis pour une alerte, vérifiés : compétition importée, mandat ffta.fr,
 * absente de CRNATA, à venir, pas encore alertée, département choisi.
 */
async function readSelection(form, store) {
	const ids = [...new Set(form.getAll('ids').map(String))];
	if (ids.length === 0) return { error: 'Choisissez au moins un mandat.' };
	if (ids.length > 10) return { error: '10 mandats au plus par alerte.' };
	const [calendar, events, links, alerts] = await Promise.all([
		readFftaCalendar(store),
		new EventsStore(store).get(),
		readFftaLinks(store),
		readFftaAlerts(store)
	]);
	const linkedIds = new Set(Object.values(links));
	const codes = new Set(DEPARTMENTS.map((d) => d.code));
	const today = new Date().toISOString().slice(0, 10);
	const selection = [];
	for (const id of ids) {
		const item = calendar?.items?.find((i) => i.id === id);
		const ok =
			item &&
			!item.cancelled &&
			item.mandateUrl &&
			item.dates?.start >= today &&
			ALERTABLE_CATEGORIES.includes(item.category) &&
			!linkedIds.has(id) &&
			!findCrnataMandate(item, events);
		if (!ok)
			return { error: 'Un des mandats n’est plus à alerter (déjà sur CRNATA, passé ou annulé).' };
		if (alerts[id]) return { error: `${item.place || item.name} a déjà été alerté.` };
		const dep = String(form.get(`dep-${id}`) ?? '');
		if (!codes.has(dep))
			return { error: `Choisissez le département de ${item.place || item.name}.` };
		selection.push({ item, dep });
	}
	return { selection, events };
}

export const actions = {
	// Aperçu de l'alerte et nombre d'abonnés concernés, avant l'envoi.
	alertPreview: async ({ request, url, locals }) => {
		const store = Bucket();
		const form = await request.formData();
		const { error, selection, events } = await readSelection(form, store);
		if (error) return fail(400, { alertError: error });
		const subscribers = await new SubscribersStore(store).list();
		const newByCat = eventsByCategory(selection);
		const targets = alertTargets(subscribers, newByCat, events);
		const counts = countByMandate(selection, targets);
		// Aperçu : tous les mandats choisis (toutes disciplines, tous départements), avec le
		// jeton de l'administrateur s'il est abonné (liens actifs), sinon un exemple.
		const { token } = testProfile(subscribers, locals.admin?.email);
		const [preview] = alertTargets(
			[{ token, status: 'confirmed', categories: ALERTABLE_CATEGORIES }],
			newByCat,
			events
		);
		return {
			alertPreview: {
				total: targets.length,
				counts,
				html: preview ? fftaAlertEmail(siteUrl(url, APP_BASE_URL), preview).html : ''
			}
		};
	},

	// Envoi de l'alerte (confirmation obligatoire).
	alert: async ({ request, url }) => {
		const store = Bucket();
		const form = await request.formData();
		const runId = String(form.get('runId') ?? '');
		if (!ALERT_RUN_ID_RE.test(runId))
			return fail(400, { alertError: 'Formulaire expiré, rechargez la page.' });
		if (form.get('confirm') !== 'on')
			return fail(400, { alertError: 'Cochez la case de confirmation avant l’envoi.' });
		if (await alertRunExists(store, runId))
			return { alertMessage: 'Cette alerte a déjà été envoyée.' };
		const { error, selection, events } = await readSelection(form, store);
		if (error) return fail(400, { alertError: error });
		const subscribers = await new SubscribersStore(store).list();
		const result = await sendFftaAlert({
			store,
			mailer,
			from: RESEND_FROM,
			baseUrl: siteUrl(url, APP_BASE_URL),
			runId,
			selection,
			subscribers,
			crnata: events
		});
		if (result.already) return { alertMessage: 'Cette alerte a déjà été envoyée.' };
		const { sent, recipients } = result.run;
		return result.ok
			? { alertMessage: `Alerte envoyée à ${sent} abonné${sent > 1 ? 's' : ''}.` }
			: fail(502, { alertError: `Envoi incomplet : ${sent} sur ${recipients}.` });
	},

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
		const store = Bucket();
		const { added } = await importFftaItems(store, items);
		// Villes des mandats CRNATA en ligne retenues : elles serviront encore une fois
		// ces mandats retirés de CRNATA.
		await rememberPlaces(store, placesFromEvents(await new EventsStore(store).get())).catch((e) =>
			console.error('Départements non retenus :', e)
		);
		return { imported: true, count: items.length, added, files: files.length, rejected };
	}
};
