// « Vérifier maintenant » (admin) : lit crnata.fr comme la tâche planifiée, sans rien
// enregistrer ni envoyer, et compare avec les mandats connus.
import { CATEGORIES, CRNATA_URLS } from '$lib/shared/categories.js';
import { EventsStore } from '$lib/shared/eventsStore.js';
import { suspiciousResult } from '$lib/shared/monitor.js';
import { scrapePaginated } from '$lib/shared/crnataScraper.js';

/** Temps maximal de la vérification (les fonctions Netlify sont coupées vers 10 s). */
export const VERIFY_BUDGET_MS = 8000;
const SHOWN_NEW = 5;

/**
 * @param {{ store: any, fetchImpl?: typeof fetch, budgetMs?: number }} options
 */
export async function verifyCrnata({ store, fetchImpl = fetch, budgetMs = VERIFY_BUDGET_MS }) {
	const started = Date.now();
	const deadline = started + budgetMs;
	const known = await new EventsStore(store).get();

	const results = await Promise.all(
		Object.entries(CRNATA_URLS).map(async ([slug, url]) => {
			const label = CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
			const t0 = Date.now();
			try {
				const { events, pages } = await scrapePaginated(url, {
					fetchImpl,
					deadline,
					userAgent: 'NotifArc (vérification admin)'
				});
				const previous = Array.isArray(known[slug]) ? known[slug] : [];
				const warning = suspiciousResult(previous, events);
				const knownHrefs = new Set(previous.map((e) => e.href));
				const fresh = events.filter((e) => !knownHrefs.has(e.href));
				const noDate = events.filter((e) => e.date === 'Date inconnue' || !e.title).length;
				return {
					slug,
					label,
					ok: !warning,
					message: warning,
					count: events.length,
					pages,
					newCount: fresh.length,
					newEvents: fresh
						.slice(0, SHOWN_NEW)
						.map(({ title, date, href }) => ({ title, date, href })),
					noDate,
					ms: Date.now() - t0
				};
			} catch (e) {
				return {
					slug,
					label,
					ok: false,
					message: String(e?.message ?? e).slice(0, 300),
					count: 0,
					pages: 0,
					newCount: 0,
					newEvents: [],
					noDate: 0,
					ms: Date.now() - t0
				};
			}
		})
	);

	return {
		ok: results.every((r) => r.ok && r.noDate === 0),
		checkedAt: started,
		ms: Date.now() - started,
		results
	};
}
