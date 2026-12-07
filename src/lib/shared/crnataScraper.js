// Lecture des mandats sur crnata.fr (pages « événements » d'une discipline, paginées).
// Partagé entre la tâche planifiée et le bouton « Vérifier maintenant » de l'admin.
import * as cheerio from 'cheerio';

export const CRNATA_ORIGIN = 'https://www.crnata.fr';
export const FETCH_TIMEOUT = 20_000; // par page
export const MAX_PAGES = 20;

/** Mandats d'une page et lien de la page suivante. */
export function parseEventsPage(html) {
	const $ = cheerio.load(html);
	const events = [];
	$('.em-taxonomy-events> ul')
		.find('li')
		.each((_, li) => {
			const a = $(li).find('a[href]').first();
			if (!a.length) return;
			const href = String(a.attr('href') || '').trim();
			const title = a.text().trim();
			const node = a.get(0);
			const dateTxt =
				node && node.nextSibling && node.nextSibling.data
					? node.nextSibling.data.trim()
					: 'Date inconnue';
			events.push({ href, title, date: dateTxt });
		});
	return { events, next: $('a.next.page-numbers').attr('href') || null };
}

/**
 * Tous les mandats d'une discipline, page après page.
 * @returns {Promise<{ events: Array<{ href: string, title: string, date: string }>, pages: number }>}
 */
export async function scrapePaginated(
	startUrl,
	{
		fetchImpl = fetch,
		timeoutMs = FETCH_TIMEOUT,
		deadline = null, // heure limite (ms) pour toutes les pages, ou null
		userAgent = 'NotifArc Netlify Cron'
	} = {}
) {
	let url = startUrl;
	const events = [];
	const seen = new Set();

	while (url) {
		if (seen.has(url) || seen.size >= MAX_PAGES) break; // pagination en boucle
		seen.add(url);
		const left = deadline ? Math.min(timeoutMs, deadline - Date.now()) : timeoutMs;
		const tooSlow = deadline
			? `crnata.fr trop lent (${seen.size} page${seen.size > 1 ? 's' : ''} lue${seen.size > 1 ? 's' : ''} avant la limite)`
			: `crnata.fr ne répond pas (délai de ${timeoutMs / 1000} s dépassé)`;
		if (left <= 0) throw new Error(tooSlow);
		let res;
		try {
			res = await fetchImpl(CRNATA_ORIGIN + url, {
				headers: { 'User-Agent': userAgent },
				signal: AbortSignal.timeout(left)
			});
		} catch (e) {
			throw new Error(
				e?.name === 'TimeoutError' || e?.name === 'AbortError'
					? tooSlow
					: `crnata.fr injoignable (${e?.message ?? e})`,
				{ cause: e }
			);
		}
		if (!res.ok) {
			throw new Error(`crnata.fr a répondu ${res.status}`);
		}

		const page = parseEventsPage(await res.text());
		events.push(...page.events);
		url = page.next;
	}
	return { events, pages: seen.size };
}
