// Netlify Scheduled Function — NotifArc / CRNATA 18m
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';
import { getStore } from '@netlify/blobs';
import { CRNATA_URLS } from '../../src/lib/shared/categories.js';
import { alertEmail } from '../../src/lib/shared/emailTemplates.js';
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

async function scrapePaginated(startUrl) {
	let url = startUrl;
	const events = [];

	while (url) {
		const res = await fetch('https://www.crnata.fr' + url, {
			headers: { 'User-Agent': 'NotifArc Netlify Cron' }
		});
		if (!res.ok) {
			throw new Error(`Fetch ${res.status} @ ${url}`);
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

	const results = await Promise.all(
		categories.map(async (category) => {
			const lastEvents = await scrapePaginated(CRNATA_URLS[category]);
			const prevEvents = events[category] || [];

			const prevUrls = new Set(prevEvents.map((e) => e.href));
			const newEvents = lastEvents.filter((e) => !prevUrls.has(e.href));
			const knowEvents = lastEvents.filter((e) => prevUrls.has(e.href));

			return { category, lastEvents, newEvents, knowEvents };
		})
	);

	for (const { category, lastEvents, newEvents, knowEvents } of results) {
		allEventsByCategory[category] = lastEvents;
		newEventsByCategories[category] = newEvents;
		knowEventsByCategories[category] = knowEvents;
	}

	// Met à jour le store
	if (!dryRun) {
		await eventsStore.update(ts, allEventsByCategory);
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
			if (status >= 200 && status < 300) sent += chunk.length;
		}

		console.log(`✉️  Envoyé à ${sent} utilisateur(s) pour [${sig}]`);
		log.traces.push(`${ts} - Envoyé à ${sent} utilisateur(s) pour [${sig}]`);
	}

	if (!dryRun) {
		await logsStore.write(log);
	}
	return { statusCode: 200, body: 'success' };
}
