// Calendrier prévisionnel FFTA (ffta.fr/competitions) : compétitions à venir de la ligue,
// rapprochées des mandats CRNATA. Mode fantôme : visible seulement dans l'administration.
import * as cheerio from 'cheerio';
import { parseDates, parsePlace } from './eventFormat.js';

export const FFTA_ORIGIN = 'https://www.ffta.fr';
export const FFTA_KEY = 'ffta/calendar.json';

/**
 * Départements de Nouvelle-Aquitaine : identifiant du filtre ffta.fr → numéro.
 * (Le site utilise ses propres identifiants : « 34 » désigne la Gironde.)
 */
export const FFTA_DEPARTMENTS = {
	16: '16',
	17: '17',
	19: '19',
	22: '23',
	23: '24',
	34: '33',
	41: '40',
	48: '47',
	65: '64',
	80: '79',
	87: '86',
	88: '87'
};

/** Discipline ffta.fr → discipline NotifArc (null : non suivie, ex. loisirs). */
const DISCIPLINES = [
	[/^para-tir .* 18m$/i, 'tir18m'],
	[/^tir à 18m$/i, 'tir18m'],
	[/^para-tir .* extérieur$/i, 'tae_50_70'],
	[/^tir à l'arc extérieur$/i, 'tae_50_70'],
	[/^tir en campagne$/i, 'campagne'],
	[/^tir nature$/i, 'nature'],
	[/^tir 3d$/i, 'tir3d']
];
export const fftaCategory = (label = '') =>
	DISCIPLINES.find(([re]) => re.test(String(label).trim().replace(/[’`]/g, "'")))?.[1] ?? null;

const MONTHS = {
	janvier: 1,
	février: 2,
	fevrier: 2,
	mars: 3,
	avril: 4,
	mai: 5,
	juin: 6,
	juillet: 7,
	août: 8,
	aout: 8,
	septembre: 9,
	octobre: 10,
	novembre: 11,
	décembre: 12,
	decembre: 12
};
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * « Le 12 décembre 2026 », « Du 12 au 13 décembre 2026 »,
 * « Du 30 décembre 2026 au 02 janvier 2027 » → { start, end } (AAAA-MM-JJ) ou null.
 */
export function parseFftaDates(text = '') {
	const t = String(text).toLowerCase().replace(/\s+/g, ' ').trim();
	const full = [...t.matchAll(/(\d{1,2}) ([a-zéû]+) (\d{4})/g)]
		.filter((m) => MONTHS[m[2]])
		.map((m) => iso(m[3], MONTHS[m[2]], m[1]));
	if (full.length === 0) return null;
	const last = full.at(-1);
	if (full.length > 1) return { start: full[0], end: last };
	// « Du 12 au 13 décembre 2026 » / « Du 30 novembre au 01 décembre 2026 »
	const range = t.match(/^du (\d{1,2})(?: ([a-zéû]+))? au/);
	if (!range) return { start: last, end: last };
	const [y, m] = last.split('-');
	const month = range[2] && MONTHS[range[2]] ? MONTHS[range[2]] : Number(m);
	return { start: iso(y, month, range[1]), end: last };
}

/** Adresse de la liste ffta.fr pour un département (identifiant ffta.fr) et une page. */
export function fftaUrl({ dep, start, end, page = 0 }) {
	const q = new URLSearchParams({
		search: '',
		start,
		end,
		'dep[]': String(dep),
		discipline: 'All',
		univers: 'All',
		inter: 'All',
		sort_by: 'start',
		sort_order: 'ASC',
		page: String(page)
	});
	return `${FFTA_ORIGIN}/competitions?${q}`;
}

const absolute = (href) => {
	try {
		return new URL(String(href ?? ''), FFTA_ORIGIN).href;
	} catch {
		return '';
	}
};
const fftaId = (href) => String(href).match(/\/epreuve\/(\d+)/)?.[1] ?? null;

/**
 * Compétitions d'une page de liste ffta.fr.
 * @returns {{ items: Array<any>, hasNext: boolean }}
 * @throws si la page n'est pas la liste attendue (protection anti-robot, site modifié…)
 */
export function parseFftaPage(html) {
	const $ = cheerio.load(String(html ?? ''));
	if (!$('.view-competitions').length) {
		throw new Error('page ffta.fr inattendue (liste des compétitions absente)');
	}
	const items = [];
	$('article.competition_item').each((_, el) => {
		const a = $(el);
		const link = a.find('.competition_item__title a').first();
		const url = absolute(link.attr('href'));
		const id = fftaId(url);
		if (!id) return;
		const title = link.text().replace(/\s+/g, ' ').trim();
		// « TIR EN SALLE DECEMBRE 2026 à SAINT MEDARD EN JALLES » : lieu après le dernier « à ».
		const at = title.lastIndexOf(' à ');
		const name = at > 0 ? title.slice(0, at).trim() : title;
		// Lieu parfois accompagné du code postal : « à 33460 ARSAC », « à BRIVE 19100 ».
		const place =
			at > 0
				? title
						.slice(at + 3)
						.replace(/^\d{5}\s+|\s+\d{5}$/g, '')
						.trim()
				: '';
		const dateText = a.find('.competition_item__dates').text().replace(/\s+/g, ' ').trim();
		const discipline = a.find('.field--name-field-discipline').first().text().trim();
		const clubSpan = a
			.find('.competition_item__infos > span')
			.filter((_, s) => !$(s).find('.field').length)
			.first();
		const mandate = a.find('a.competition_item__mandat_btn').attr('href');
		items.push({
			id,
			url,
			name,
			place,
			dates: parseFftaDates(dateText),
			dateText,
			discipline,
			category: fftaCategory(discipline),
			type: a.find('.field--name-field-type-championnat').first().text().trim(),
			club: clubSpan.clone().children('small').remove().end().text().replace(/\s+/g, ' ').trim(),
			cancelled:
				a.find('.competition_item__head--cancel').length > 0 ||
				/annul/i.test(a.find('.competition_item__badge').text()),
			mandateUrl: mandate ? absolute(mandate) : null
		});
	});
	return { items, hasNext: $('.pager__item--next a').length > 0 };
}

/** Lieu comparable : majuscules, sans accents ni tirets, « ST » → « SAINT ». */
export function normalizePlace(text = '') {
	return String(text)
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, ' ')
		.replace(/\b(STE)\b/g, 'SAINTE')
		.replace(/\b(ST)\b/g, 'SAINT')
		.trim();
}

const toIso = (time) => new Date(time).toISOString().slice(0, 10);

/**
 * Mandat CRNATA correspondant à une compétition ffta.fr : même discipline, même date
 * de début et même lieu (ou lieu inclus l'un dans l'autre : « LAA MONDRANS » / « Laà-Mondrans »).
 * @param {any} item compétition ffta.fr
 * @param {Record<string, Array<{ href: string, title: string, date: string }>>} crnata mandats par discipline
 */
export function findCrnataMandate(item, crnata) {
	if (!item?.category || !item.dates) return null;
	const place = normalizePlace(item.place);
	if (!place) return null;
	for (const e of crnata?.[item.category] ?? []) {
		const d = parseDates(e.date);
		if (!d || toIso(d.start) !== item.dates.start) continue;
		const city = normalizePlace(parsePlace(e.title).city);
		if (city && (city === place || city.includes(place) || place.includes(city))) return e.href;
	}
	return null;
}

/**
 * Statut affiché dans l'administration.
 * @returns {'cancelled' | 'crnata' | 'ffta' | 'waiting'}
 */
export function mandateStatus(item, crnataHref) {
	if (item.cancelled) return 'cancelled';
	if (crnataHref) return 'crnata';
	if (item.mandateUrl) return 'ffta';
	return 'waiting';
}

const RETRY_STATUS = new Set([403, 429, 503]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Lit le calendrier ffta.fr de la ligue : un département après l'autre, avec une pause
 * entre deux requêtes (ffta.fr refuse les rafales : réponses 403), et un nouvel essai
 * en cas de refus. Une erreur sur un département n'empêche pas les autres ; les
 * départements non lus avant `deadline` sont signalés comme tels.
 * @param {{ order?: string[] }} options `order` : départements (numéros) à lire en premier
 * @returns {Promise<{ items: Array<any>, errors: Record<string, string>, pages: number, read: string[] }>}
 */
export async function fetchFftaCalendar({
	fetchImpl = fetch,
	now = Date.now(),
	days = 365,
	deadline = null,
	timeoutMs = 15_000,
	maxPages = 10,
	pauseMs = 800,
	retryMs = 2500,
	sleep = wait,
	order = [],
	userAgent = 'NotifArc (+https://www.notif-arc.fr)'
} = {}) {
	const start = toIso(now);
	const end = toIso(now + days * 86_400_000);
	const byId = new Map();
	const errors = {};
	const read = [];
	let pages = 0;
	let first = true;

	const left = () => (deadline ? Math.min(timeoutMs, deadline - Date.now()) : timeoutMs);
	const get = async (url) => {
		for (let attempt = 0; ; attempt++) {
			if (!first) await sleep(attempt ? retryMs : pauseMs);
			first = false;
			if (left() <= 0) throw new Error('temps écoulé');
			let res;
			try {
				res = await fetchImpl(url, {
					headers: { 'User-Agent': userAgent, Accept: 'text/html' },
					signal: AbortSignal.timeout(left())
				});
			} catch (e) {
				throw new Error(
					e?.name === 'TimeoutError' || e?.name === 'AbortError'
						? 'ffta.fr ne répond pas'
						: `ffta.fr injoignable (${e?.message ?? e})`,
					{ cause: e }
				);
			}
			if (res.ok) return res.text();
			if (attempt === 0 && RETRY_STATUS.has(res.status)) continue;
			throw new Error(`ffta.fr a répondu ${res.status}`);
		}
	};

	const entries = Object.entries(FFTA_DEPARTMENTS);
	const rank = (dep) => (order.includes(dep) ? order.indexOf(dep) : order.length);
	entries.sort((a, b) => rank(a[1]) - rank(b[1]));
	for (const [fftaDep, dep] of entries) {
		try {
			const found = [];
			for (let page = 0; page < maxPages; page++) {
				const parsed = parseFftaPage(await get(fftaUrl({ dep: fftaDep, start, end, page })));
				pages++;
				found.push(...parsed.items);
				if (!parsed.hasNext) break;
			}
			for (const item of found) byId.set(item.id, { ...item, dep });
			read.push(dep);
		} catch (e) {
			errors[dep] = String(e?.message ?? e).slice(0, 200);
		}
	}
	const items = [...byId.values()].sort(
		(a, b) => (a.dates?.start ?? '9').localeCompare(b.dates?.start ?? '9') || a.id - b.id
	);
	return { items, errors, pages, read };
}
