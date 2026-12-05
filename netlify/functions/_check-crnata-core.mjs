// Netlify Scheduled Function — NotifArc / CRNATA 18m
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { getStore } from '@netlify/blobs';
import { CATEGORIES, CRNATA_URLS } from '../../src/lib/shared/categories.js';
import { alertEmail, monitorEmail } from '../../src/lib/shared/emailTemplates.js';
import { nextMonitorState, suspiciousResult } from '../../src/lib/shared/monitor.js';
import { SettingsStore } from '../../src/lib/shared/settings.js';
import { StatsStore } from '../../src/lib/shared/statsStore.js';
import { activityId, sendsKey } from '../../src/lib/shared/activity.js';
import { filterByDepartments, sanitizeDepartments } from '../../src/lib/shared/departments.js';
import { SubscribersStore } from '../../src/lib/shared/subscribersStore.js';
import { EventsStore } from '../../src/lib/shared/eventsStore.js';
import { LogsStore } from '../../src/lib/shared/logsStore.js';

import { resolveRuntimeConfig } from '../../src/lib/shared/runtimeConfig.js';
import { createMailer } from '../../src/lib/shared/mailer.js';

// Les fonctions planifiées ne tournent qu'en production. Le store et le mode d'envoi
// restent configurables (variables BLOBS_STORE_NAME et EMAIL_MODE de l'interface Netlify).
const runtime = resolveRuntimeConfig({
	context: process.env.NOTIFARC_CONTEXT || 'production',
	storeName: process.env.BLOBS_STORE_NAME,
	emailMode: process.env.EMAIL_MODE
});
const mailer = createMailer({
	apiKey: process.env.RESEND_API_KEY,
	mode: runtime.emailMode,
	fetchImpl: fetch
});

// Les tâches planifiées ne tournent qu'en production : liens vers le site de production.
const SITE_URL = 'https://www.notif-arc.fr';

function nowFR() {
	return new Date().toLocaleString('fr-FR', { timeZone: process.env.LOCAL_TZ || 'Europe/Paris' });
}

const FETCH_TIMEOUT = 20_000; // par page
const PENDING_KEY = 'pending_alerts.json'; // mandats mis de côté pendant une pause
const MAX_PAGES = 20;

async function scrapePaginated(startUrl) {
	let url = startUrl;
	const events = [];
	const seen = new Set();

	while (url) {
		if (seen.has(url) || seen.size >= MAX_PAGES) break; // pagination en boucle
		seen.add(url);
		let res;
		try {
			res = await fetch('https://www.crnata.fr' + url, {
				headers: { 'User-Agent': 'NotifArc Netlify Cron' },
				signal: AbortSignal.timeout(FETCH_TIMEOUT)
			});
		} catch (e) {
			throw new Error(
				e?.name === 'TimeoutError' || e?.name === 'AbortError'
					? `crnata.fr ne répond pas (délai de ${FETCH_TIMEOUT / 1000} s dépassé)`
					: `crnata.fr injoignable (${e?.message ?? e})`
			);
		}
		if (!res.ok) {
			throw new Error(`crnata.fr a répondu ${res.status}`);
		}

		const html = await res.text();
		const $ = cheerio.load(html);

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

		//trouver le lien "suivant"
		url = $('a.next.page-numbers').attr('href') || null;
	}
	return events;
}

const categoryLabel = (slug) =>
	slug === '_run' ? 'Tâche complète' : (CATEGORIES.find((c) => c.slug === slug)?.label ?? slug);

/**
 * Met à jour l'état de surveillance (monitor.json) et prévient l'administrateur par email
 * au premier échec, puis au plus une fois par 24 h, et quand tout est rétabli.
 * Ne doit jamais faire échouer la tâche.
 */
async function notifyAdmin(store, failures) {
	try {
		const previous = (await store.get('monitor.json', { type: 'json' })) ?? {};
		const { state, notify } = nextMonitorState(previous, failures);
		await store.set('monitor.json', JSON.stringify(state));
		const to = String(process.env.ADMIN_EMAIL || '').trim();
		if (!notify || !to) return;
		const fmt = (ms) =>
			new Date(ms).toLocaleString('fr-FR', {
				timeZone: process.env.LOCAL_TZ || 'Europe/Paris',
				dateStyle: 'short',
				timeStyle: 'short'
			});
		const res = await mailer.send({
			from: process.env.RESEND_FROM,
			to: [to],
			...monitorEmail({
				baseUrl: SITE_URL,
				kind: notify === 'recovered' ? 'recovered' : 'alert',
				failures: Object.entries(state.failing).map(([c, f]) => ({
					label: categoryLabel(c),
					message: f.message,
					since: fmt(f.since)
				}))
			})
		});
		console.log(`Alerte admin (${notify}) : ${res.status}`);
	} catch (e) {
		console.error('Alerte admin impossible :', e);
	}
}

/**
 * Après les envois : alertes reçues par abonné (fichier du mois) et statistiques
 * mensuelles anonymes. Ne doit jamais faire échouer la tâche.
 */
async function recordRun(store, { sentIds, newCounts, alertsByCat = {} }) {
	try {
		const now = Date.now();
		if (sentIds.length) {
			const key = sendsKey(now);
			const month = (await store.get(key, { type: 'json' }).catch(() => null)) ?? {};
			for (const id of sentIds) (month[id] ??= []).push(now);
			await store.set(key, JSON.stringify(month));
		}
		const changes = { alerts: sentIds.length };
		for (const [cat, n] of Object.entries(newCounts)) changes[`mandates.${cat}`] = n;
		// Alertes envoyées par discipline (un email couvrant 2 disciplines compte pour chacune) :
		// taux de clic par discipline.
		for (const [cat, n] of Object.entries(alertsByCat)) changes[`alertsByCat.${cat}`] = n;
		await new StatsStore(store).increment(changes, now);
	} catch (e) {
		console.error('Enregistrement de l’activité impossible :', e);
	}
}

/** Échec de toute la tâche (erreur inattendue) : journal + alerte admin. */
export async function reportCrash(error) {
	const message = String(error?.message ?? error).slice(0, 300);
	console.error('Erreur générale :', error);
	try {
		const store = getStore({
			name: runtime.storeName,
			siteID: process.env.NETLIFY_SITE_ID,
			token: process.env.NETLIFY_AUTH_TOKEN
		});
		await new LogsStore(store, `logs/${Date.now()}.json`).write({
			traces: [`${nowFR()} - Erreur [_run] : ${message}`]
		});
		await notifyAdmin(store, { _run: message });
	} catch (e) {
		console.error('Journal de l’erreur impossible :', e);
	}
}

export async function runCheck({ dryRun = false }) {
	console.log('run crnata function - dryRun : ', dryRun);

	const LOG_KEY = `logs/${Date.now()}.json`;
	const STORE = getStore({
		name: runtime.storeName,
		siteID: process.env.NETLIFY_SITE_ID,
		token: process.env.NETLIFY_AUTH_TOKEN
	});

	const ts = nowFR();
	const categories = Object.keys(CRNATA_URLS);
	const allEventsByCategory = {};
	const newEventsByCategories = {};
	const knowEventsByCategories = {};

	const log = { traces: [] };
	log.traces.push(`${ts} - start runCheck`);

	const logsStore = new LogsStore(STORE, LOG_KEY);
	const eventsStore = new EventsStore(STORE);
	const events = await eventsStore.get();

	// Vérifie si l’exécution précédente est trop récente
	if (events.savedAtEpoch && !dryRun) {
		const diffMin = (Date.now() - events.savedAtEpoch) / 60000;
		if (diffMin < 350) {
			console.log(`Dernier run ${diffMin.toFixed(1)} min → skip`);
			log.traces.push(`${ts} - Dernier run ${diffMin.toFixed(1)} min → skip`);
			await logsStore.write(log);
			return { statusCode: 200, body: `skip: ${diffMin.toFixed(1)} min ago` };
		}
	}

	// Une discipline en échec n'empêche pas les autres : on garde ses mandats connus
	// (sinon ils seraient tous redétectés comme nouveaux au retour) et on alerte l'admin.
	const settled = await Promise.allSettled(
		categories.map(async (category) => {
			const lastEvents = await scrapePaginated(CRNATA_URLS[category]);
			const prevEvents = events[category] || [];
			const suspicious = suspiciousResult(prevEvents, lastEvents);
			if (suspicious) throw new Error(suspicious);

			const prevUrls = new Set(prevEvents.map((e) => e.href));
			const newEvents = lastEvents.filter((e) => !prevUrls.has(e.href));
			const knowEvents = lastEvents.filter((e) => prevUrls.has(e.href));

			return { category, lastEvents, newEvents, knowEvents };
		})
	);

	const failures = {};
	settled.forEach((r, i) => {
		const category = categories[i];
		if (r.status === 'fulfilled') {
			const { lastEvents, newEvents, knowEvents } = r.value;
			allEventsByCategory[category] = lastEvents;
			newEventsByCategories[category] = newEvents;
			knowEventsByCategories[category] = knowEvents;
		} else {
			const message = String(r.reason?.message ?? r.reason).slice(0, 300);
			failures[category] = message;
			allEventsByCategory[category] = events[category] || [];
			newEventsByCategories[category] = [];
			knowEventsByCategories[category] = events[category] || [];
			console.error(`Erreur [${category}] : ${message}`);
			log.traces.push(`${ts} - Erreur [${category}] : ${message}`);
		}
	});

	if (!dryRun) {
		await notifyAdmin(STORE, failures);
	}

	// Met à jour le store
	if (!dryRun) {
		await eventsStore.update(ts, allEventsByCategory);
	}

	// Pause des alertes (réglage de l'admin) : la liste des mandats reste à jour sur le
	// site, mais les nouveaux mandats sont mis de côté et envoyés au premier passage après
	// la reprise (s'ils sont toujours en ligne).
	if (!dryRun) {
		const { alertsPaused } = await new SettingsStore(STORE).get();
		const pending = (await STORE.get(PENDING_KEY, { type: 'json' }).catch(() => null)) ?? {};

		if (alertsPaused) {
			let waiting = 0;
			for (const cat of categories) {
				const merged = [...(pending[cat] || []), ...(newEventsByCategories[cat] || [])];
				pending[cat] = merged.filter((e, i) => merged.findIndex((x) => x.href === e.href) === i);
				waiting += pending[cat].length;
			}
			await STORE.set(PENDING_KEY, JSON.stringify(pending));
			const msg = `Alertes en pause : ${waiting} nouveau${waiting > 1 ? 'x' : ''} mandat${waiting > 1 ? 's' : ''} en attente`;
			console.log(msg);
			log.traces.push(`${ts} - ${msg}`);
			await logsStore.write(log);
			return { statusCode: 200, body: msg };
		}

		let resumed = 0;
		for (const cat of Object.keys(pending)) {
			const online = new Set((allEventsByCategory[cat] || []).map((e) => e.href));
			const already = new Set((newEventsByCategories[cat] || []).map((e) => e.href));
			const still = (pending[cat] || []).filter((e) => online.has(e.href) && !already.has(e.href));
			if (still.length === 0) continue;
			const stillHrefs = new Set(still.map((e) => e.href));
			newEventsByCategories[cat] = [...still, ...(newEventsByCategories[cat] || [])];
			knowEventsByCategories[cat] = (knowEventsByCategories[cat] || []).filter(
				(e) => !stillHrefs.has(e.href)
			);
			resumed += still.length;
		}
		if (Object.keys(pending).length) {
			await STORE.delete(PENDING_KEY);
			if (resumed)
				log.traces.push(
					`${ts} - Reprise des alertes : ${resumed} mandat(s) publiés pendant la pause`
				);
		}
	}

	let changedCategories = Object.entries(newEventsByCategories)
		.filter(([, evts]) => evts.length > 0)
		.map(([cat]) => cat);

	if (dryRun) {
		// En mode test : toutes les catégories sont considérées comme "changées"
		changedCategories = Object.keys(CRNATA_URLS);
		console.log('Mode dry run → toutes les catégories considérées comme modifiées');
	}

	if (changedCategories.length === 0) {
		log.traces.push(`${ts} - Aucun nouvel événement — pas de notification.`);
		await logsStore.write(log);
		return { statusCode: 200, body: 'Aucun nouvel événement — pas de notification.' };
	}

	console.log('Catégories avec nouveautés :', changedCategories);
	log.traces.push(`${ts} - Catégories avec nouveautés : ${changedCategories}`);

	const subscribersStore = new SubscribersStore(STORE);
	const subscribers = await subscribersStore.list();
	const usersToNotify = subscribers.filter(
		(u) =>
			u.status === 'confirmed' &&
			Array.isArray(u.categories) &&
			u.categories.some((c) => changedCategories.includes(c))
	);

	// Nouveautés par discipline (avant filtre par département), une ligne par discipline.
	for (const cat of changedCategories) {
		const n = (newEventsByCategories[cat] || []).length;
		const k = (knowEventsByCategories[cat] || []).length;
		console.log(`Mandats [${cat}] : ${n} nouveaux et ${k} connus`);
		log.traces.push(`${ts} - Mandats [${cat}] : ${n} nouveaux et ${k} connus`);
	}

	// Segments : abonnés ayant les mêmes disciplines concernées et les mêmes départements.
	const segments = new Map();

	for (const user of usersToNotify) {
		const cats = user.categories.filter((c) => changedCategories.includes(c)).sort();
		const deps = sanitizeDepartments(user.departments);
		const sig = `${cats.join(',')}|${deps.join(',')}`;
		if (!segments.has(sig)) segments.set(sig, { cats, deps, users: [] });
		segments.get(sig).users.push(user);
	}

	const sentIds = [];
	const alertsByCat = {};
	for (const [sig, seg] of segments) {
		// Nouveaux mandats et mandats connus de ces disciplines, dans les départements choisis.
		const pick = (byCat) =>
			filterByDepartments(
				Object.fromEntries(seg.cats.map((cat) => [cat, byCat[cat] || []])),
				seg.deps
			);
		const newEvents = pick(newEventsByCategories);
		const knowEvents = pick(knowEventsByCategories);
		const cats = seg.cats.filter((cat) => newEvents[cat].length > 0);

		if (cats.length === 0) {
			log.traces.push(`${ts} - Aucun nouveau mandat dans les départements du segment [${sig}]`);
			continue;
		}

		// Un email par abonné : le pied de page rappelle ses disciplines et porte son lien.
		const emails = seg.users.map((user) => ({
			from: process.env.RESEND_FROM,
			to: user.email,
			...alertEmail({
				baseUrl: SITE_URL,
				token: user.token,
				categories: user.categories,
				departments: seg.deps,
				changed: cats,
				newEvents,
				knownEvents: knowEvents
			}),
			headers: {
				'List-Unsubscribe': `<${SITE_URL}/unsubscribe?t=${user.token}>`,
				'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
			}
		}));

		if (dryRun) {
			const who = `(${seg.users.length}) ${seg.users.map((u) => u.email).join(', ')}`;
			log.traces.push(`${ts} - [Dry Run] Email pour [${sig}] : ${who}`);
			console.log(`🧪 [Dry Run] Email pour [${sig}] : ${who}`);
			continue;
		}

		// --- envoi via Resend, par lots de 100 (limite de l'API batch) ---
		let sent = 0;
		for (let i = 0; i < emails.length; i += 100) {
			const chunk = emails.slice(i, i + 100);
			const { status, text } = await mailer.sendBatch(chunk);
			console.log('Resend:', status, text);
			log.traces.push(`${ts} - Resend: ${status} : ${text}`);
			if (status >= 200 && status < 300) {
				sent += chunk.length;
				for (const cat of cats) alertsByCat[cat] = (alertsByCat[cat] ?? 0) + chunk.length;
				// Alertes reçues par abonné (identifiant d'activité, pas d'email) : inactivité.
				for (const user of seg.users.slice(i, i + 100)) {
					if (user.token) sentIds.push(activityId(user.token));
				}
			}
		}

		console.log(`✉️  Envoyé à ${sent} utilisateur(s) pour [${sig}]`);
		log.traces.push(`${ts} - Envoyé à ${sent} utilisateur(s) pour [${sig}]`);
	}

	if (!dryRun) {
		await recordRun(STORE, {
			sentIds,
			alertsByCat,
			newCounts: Object.fromEntries(
				categories.map((c) => [c, (newEventsByCategories[c] || []).length])
			)
		});
	}

	if (!dryRun) {
		await logsStore.write(log);
	}
	return { statusCode: 200, body: 'success' };
}
