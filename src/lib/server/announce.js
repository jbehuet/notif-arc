// Envoi d'un message de l'administrateur aux abonnés confirmés.
//
// Chaque envoi est enregistré dans « campaigns/<id>.json » (objet, texte, filtre,
// progression). L'identifiant vient du formulaire : un même formulaire envoyé deux fois
// (double clic, nouvel essai du navigateur) n'envoie pas deux fois.

import { CATEGORIES, sanitizeCategories } from '#lib/shared/categories.js';
import { announcementEmail } from '#lib/shared/emailTemplates.js';

const PREFIX = 'campaigns/';
const BATCH = 100; // limite de l'API batch de Resend
export const CAMPAIGN_ID_RE = /^[0-9a-f-]{36}$/;

/** Abonnés confirmés, éventuellement limités à ceux qui suivent une des disciplines. */
export function recipients(subscribers, categories = []) {
	const filter = sanitizeCategories(categories);
	return subscribers.filter(
		(s) =>
			s.status === 'confirmed' &&
			s.token &&
			(filter.length === 0 || sanitizeCategories(s.categories).some((c) => filter.includes(c)))
	);
}

export async function listCampaigns(store) {
	const { blobs = [] } = (await store.list({ prefix: PREFIX })) ?? {};
	const items = await Promise.all(
		blobs
			.filter((b) => b.key.startsWith(PREFIX))
			.map((b) => store.get(b.key, { type: 'json' }).catch(() => null))
	);
	return items.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt);
}

const headersFor = (baseUrl, token) => ({
	'List-Unsubscribe': `<${baseUrl}/unsubscribe?t=${token}>`,
	'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
});

/**
 * Profil utilisé pour l'aperçu et l'email de test : l'abonné qui a l'adresse de
 * l'administrateur s'il existe (vrais liens, vraies disciplines), sinon un exemple.
 * @returns {{ token: string, categories: string[], departments: string[], example: boolean }}
 */
export function testProfile(subscribers, email) {
	const me = subscribers.find(
		(s) => s.email === String(email ?? '').toLowerCase() && s.status === 'confirmed' && s.token
	);
	if (me) {
		return {
			token: me.token,
			categories: sanitizeCategories(me.categories),
			departments: me.departments ?? [],
			example: false
		};
	}
	return {
		token: 'exemple',
		categories: CATEGORIES.filter((c) => !c.disabled).map((c) => c.slug),
		departments: [],
		example: true
	};
}

/** Un exemplaire pour vérifier le rendu (à l'administrateur). */
export async function sendTest({ mailer, from, baseUrl, to, subject, body, profile }) {
	const res = await mailer.send({
		from,
		to: [to],
		...announcementEmail({
			baseUrl,
			token: profile.token,
			categories: profile.categories,
			departments: profile.departments,
			subject: `[Test] ${subject}`,
			body
		})
	});
	return res.status >= 200 && res.status < 300;
}

/**
 * @returns {Promise<{ ok: boolean, already?: boolean, campaign: any }>}
 */
export async function sendCampaign({
	store,
	mailer,
	from,
	baseUrl,
	id,
	subject,
	body,
	categories,
	subscribers
}) {
	const key = `${PREFIX}${id}.json`;
	const existing = await store.get(key, { type: 'json' });
	if (existing) return { ok: false, already: true, campaign: existing };

	const list = recipients(subscribers, categories);
	const campaign = {
		id,
		subject,
		body,
		categories: sanitizeCategories(categories),
		createdAt: Date.now(),
		recipients: list.length,
		sent: 0,
		status: 'sending',
		errors: []
	};
	// Réservation de l'identifiant avant tout envoi (écriture seulement si absent).
	const created = await store.set(key, JSON.stringify(campaign), { onlyIfNew: true });
	if (created && created.modified === false) {
		return { ok: false, already: true, campaign: await store.get(key, { type: 'json' }) };
	}

	for (let i = 0; i < list.length; i += BATCH) {
		const batch = list.slice(i, i + BATCH).map((s) => ({
			from,
			to: s.email,
			...announcementEmail({
				baseUrl,
				token: s.token,
				categories: s.categories,
				departments: s.departments,
				subject,
				body
			}),
			headers: headersFor(baseUrl, s.token)
		}));
		try {
			const res = await mailer.sendBatch(batch);
			if (res.status >= 200 && res.status < 300) campaign.sent += batch.length;
			else
				campaign.errors.push(
					`Lot ${i / BATCH + 1} : ${res.status} ${String(res.text).slice(0, 200)}`
				);
		} catch (e) {
			campaign.errors.push(`Lot ${i / BATCH + 1} : ${String(e?.message ?? e).slice(0, 200)}`);
		}
		await store.set(key, JSON.stringify(campaign));
	}

	campaign.status = campaign.errors.length ? (campaign.sent ? 'partial' : 'failed') : 'sent';
	campaign.finishedAt = Date.now();
	await store.set(key, JSON.stringify(campaign));
	return { ok: campaign.status === 'sent', campaign };
}
