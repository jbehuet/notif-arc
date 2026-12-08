// Alerte manuelle : mandats publiés sur ffta.fr mais pas encore sur CRNATA.
//
// Même email que les alertes automatiques (liens suivis par /r, préférences et
// départements de chaque abonné). Chaque envoi réserve « ffta/alert-runs/<id>.json » :
// un même formulaire envoyé deux fois n'envoie pas deux fois. Les mandats envoyés sont
// notés dans « ffta/alerts.json » (voir src/lib/shared/fftaAlerts.js) pour que la tâche
// check-crnata ne les renvoie pas quand CRNATA les publie.

import { CATEGORIES, sanitizeCategories } from '#lib/shared/categories.js';
import { alertEmail } from '#lib/shared/emailTemplates.js';
import { filterByDepartments, sanitizeDepartments } from '#lib/shared/departments.js';
import { activityId, sendsKey } from '#lib/shared/activity.js';
import { StatsStore } from '#lib/shared/statsStore.js';
import {
	fftaEvent,
	readFftaAlerts,
	rememberPlaces,
	writeFftaAlerts
} from '#lib/shared/fftaAlerts.js';

const BATCH = 100; // limite de l'API batch de Resend
const RUNS = 'ffta/alert-runs/';
export const ALERT_RUN_ID_RE = /^[0-9a-f-]{36}$/;

/** Ce formulaire a-t-il déjà été envoyé ? */
export async function alertRunExists(store, runId) {
	return Boolean(await store.get(`${RUNS}${runId}.json`));
}

/**
 * Nouveaux mandats par discipline, au format CRNATA.
 * @param {Array<{ item: any, dep: string }>} selection
 */
export function eventsByCategory(selection) {
	const byCat = {};
	for (const { item, dep } of selection) (byCat[item.category] ??= []).push(fftaEvent(item, dep));
	return byCat;
}

/**
 * Abonnés confirmés concernés, avec les mandats qui les intéressent (disciplines et
 * départements de chacun).
 * @returns {Array<{ user: any, cats: string[], newEvents: Record<string, any[]>, knownEvents: Record<string, any[]> }>}
 */
export function alertTargets(subscribers, newByCat, crnata = {}) {
	const changed = Object.keys(newByCat);
	const targets = [];
	for (const user of subscribers) {
		if (user.status !== 'confirmed' || !user.token || !Array.isArray(user.categories)) continue;
		const userCats = sanitizeCategories(user.categories).filter((c) => changed.includes(c));
		if (userCats.length === 0) continue;
		const deps = sanitizeDepartments(user.departments);
		const pick = (byCat) =>
			filterByDepartments(Object.fromEntries(userCats.map((c) => [c, byCat[c] ?? []])), deps);
		const newEvents = pick(newByCat);
		const cats = userCats.filter((c) => newEvents[c].length > 0);
		if (cats.length) targets.push({ user, cats, newEvents, knownEvents: pick(crnata) });
	}
	return targets;
}

/** Email d'un abonné (aussi pour l'aperçu). */
export function fftaAlertEmail(baseUrl, { user, cats, newEvents, knownEvents }) {
	return alertEmail({
		baseUrl,
		token: user.token,
		categories: user.categories,
		departments: sanitizeDepartments(user.departments),
		changed: cats,
		newEvents,
		knownEvents,
		source: 'ffta.fr'
	});
}

/** Nombre d'abonnés concernés par mandat (identifiant ffta.fr). */
export function countByMandate(selection, targets) {
	return Object.fromEntries(
		selection.map(({ item }) => [
			item.id,
			targets.filter((t) =>
				(t.newEvents[item.category] ?? []).some((e) => e.href === item.mandateUrl)
			).length
		])
	);
}

/**
 * @param {{ store: any, mailer: any, from: string, baseUrl: string, runId: string,
 *   selection: Array<{ item: any, dep: string }>, subscribers: any[], crnata: Record<string, any[]>,
 *   now?: number }} p
 * @returns {Promise<{ ok: boolean, already?: boolean, run: any }>}
 */
export async function sendFftaAlert({
	store,
	mailer,
	from,
	baseUrl,
	runId,
	selection,
	subscribers,
	crnata,
	now = Date.now()
}) {
	const key = `${RUNS}${runId}.json`;
	const run = {
		id: runId,
		createdAt: now,
		mandates: selection.map(({ item }) => item.id),
		recipients: 0,
		sent: 0,
		status: 'sending',
		errors: []
	};
	// Réservation avant tout envoi (écriture seulement si absent).
	const created = await store.set(key, JSON.stringify(run), { onlyIfNew: true });
	if (created && created.modified === false) {
		return { ok: false, already: true, run: await store.get(key, { type: 'json' }) };
	}

	// Les mandats sont notés avant l'envoi : check-crnata ne les renverra pas, même si
	// l'envoi est interrompu.
	const alerts = await readFftaAlerts(store);
	for (const { item, dep } of selection) {
		alerts[item.id] = {
			id: item.id,
			category: item.category,
			start: item.dates.start,
			end: item.dates.end ?? item.dates.start,
			dep,
			place: item.place || item.name,
			name: item.name,
			mandateUrl: item.mandateUrl,
			sentAt: now,
			runId,
			recipients: 0
		};
	}
	await writeFftaAlerts(store, alerts);
	await rememberPlaces(
		store,
		selection.map(({ item, dep }) => ({ place: item.place, dep }))
	).catch((e) => console.error('Départements non retenus :', e));

	const newByCat = eventsByCategory(selection);
	const targets = alertTargets(subscribers, newByCat, crnata);
	run.recipients = targets.length;
	const sentIds = [];
	const alertsByCat = {};
	for (let i = 0; i < targets.length; i += BATCH) {
		const chunk = targets.slice(i, i + BATCH);
		const batch = chunk.map((t) => ({
			from,
			to: t.user.email,
			...fftaAlertEmail(baseUrl, t),
			headers: {
				'List-Unsubscribe': `<${baseUrl}/unsubscribe?t=${t.user.token}>`,
				'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
			}
		}));
		try {
			const res = await mailer.sendBatch(batch);
			if (res.status >= 200 && res.status < 300) {
				run.sent += batch.length;
				for (const t of chunk) {
					sentIds.push(activityId(t.user.token));
					for (const c of t.cats) alertsByCat[c] = (alertsByCat[c] ?? 0) + 1;
				}
			} else {
				run.errors.push(`Lot ${i / BATCH + 1} : ${res.status} ${String(res.text).slice(0, 200)}`);
			}
		} catch (e) {
			run.errors.push(`Lot ${i / BATCH + 1} : ${String(e?.message ?? e).slice(0, 200)}`);
		}
		await store.set(key, JSON.stringify(run));
	}

	run.status = run.errors.length ? (run.sent ? 'partial' : 'failed') : 'sent';
	run.finishedAt = Date.now();
	await store.set(key, JSON.stringify(run));

	const counts = countByMandate(selection, targets);
	const latest = await readFftaAlerts(store);
	for (const { item } of selection) {
		if (latest[item.id]) latest[item.id].recipients = counts[item.id];
	}
	await writeFftaAlerts(store, latest);
	await recordStats(store, { sentIds, alertsByCat, selection, now });
	return { ok: run.status === 'sent', run };
}

/** Comme check-crnata : alertes reçues par abonné et statistiques du mois. */
async function recordStats(store, { sentIds, alertsByCat, selection, now }) {
	try {
		if (sentIds.length) {
			const key = sendsKey(now);
			const month = (await store.get(key, { type: 'json' }).catch(() => null)) ?? {};
			for (const id of sentIds) (month[id] ??= []).push(now);
			await store.set(key, JSON.stringify(month));
		}
		const changes = { alerts: sentIds.length };
		// Mandat compté ici : quand CRNATA le publiera, il ne sera plus « nouveau ».
		for (const { item } of selection)
			changes[`mandates.${item.category}`] = (changes[`mandates.${item.category}`] ?? 0) + 1;
		for (const [cat, n] of Object.entries(alertsByCat)) changes[`alertsByCat.${cat}`] = n;
		await new StatsStore(store).increment(changes, now);
	} catch (e) {
		console.error('Enregistrement de l’activité impossible :', e);
	}
}

export const ALERTABLE_CATEGORIES = CATEGORIES.filter((c) => !c.disabled).map((c) => c.slug);
