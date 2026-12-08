import { json } from '@sveltejs/kit';
import { StatsStore } from '#lib/shared/statsStore.js';
import { Bucket } from '#lib/utils/bucket.js';
import { SubscribersStore } from '#lib/shared/subscribersStore.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { activityId, clickKey, isActivityId } from '#lib/shared/activity.js';
import { sanitizeCategories } from '#lib/shared/categories.js';
import { fftaEvent, readFftaAlerts } from '#lib/shared/fftaAlerts.js';

// Enregistre un clic sur un lien d'email (appelé par la page /r juste avant la redirection).
// Réponse toujours 204 : rien n'indique si l'identifiant correspond à un abonné.
export const POST = async ({ request }) => {
	const body = await request.json().catch(() => ({}));
	const id = String(body?.a ?? '');
	if (!isActivityId(id)) return new Response(null, { status: 204 });

	const store = Bucket();
	const subscribers = await new SubscribersStore(store).list();
	const known = subscribers.some((s) => s.token && activityId(s.token) === id);
	if (known) {
		const [category] = sanitizeCategories([String(body?.c ?? '')]);
		await store.set(clickKey(Date.now(), id, category), '1');
		const mandate = await findMandate(store, String(body?.to ?? ''));
		await new StatsStore(store).increment({ [`clicks.${category ?? 'autre'}`]: 1 }, Date.now(), {
			mandate
		});
	}
	return new Response(null, { status: 204 });
};

/**
 * Mandat correspondant au lien cliqué (fiche gardée dans les statistiques du mois), ou
 * null : seul un lien présent dans la liste des mandats CRNATA ou dans les mandats
 * alertés depuis ffta.fr est retenu.
 */
async function findMandate(store, href) {
	if (!href) return null;
	try {
		const events = await new EventsStore(store).get();
		for (const [category, list] of Object.entries(events)) {
			if (!Array.isArray(list)) continue;
			const e = list.find((x) => x?.href === href);
			if (e) return { href, title: e.title, date: e.date, category };
		}
		// Mandat alerté depuis ffta.fr (lien du PDF ffta.fr).
		const alerts = await readFftaAlerts(store);
		const a = Object.values(alerts).find((x) => x?.mandateUrl === href);
		if (a) {
			const e = fftaEvent(
				{ place: a.place, mandateUrl: href, dates: { start: a.start, end: a.end ?? a.start } },
				a.dep
			);
			return { href, title: e.title, date: e.date, category: a.category };
		}
	} catch {
		// statistique facultative
	}
	return null;
}

// Pas de lecture publique.
export const GET = () => json({ message: 'Méthode non autorisée' }, { status: 405 });
