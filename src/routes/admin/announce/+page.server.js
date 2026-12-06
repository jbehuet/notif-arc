import crypto from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { RESEND_FROM, APP_BASE_URL } from '$env/static/private';
import { Bucket } from '$lib/utils/bucket.js';
import { mailer } from '$lib/server/mailer.js';
import { siteUrl } from '$lib/server/config.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { CATEGORIES, sanitizeCategories } from '$lib/shared/categories.js';
import { announcementEmail } from '$lib/shared/emailTemplates.js';
import { hasPlaceholder } from '$lib/shared/announceTemplate.js';
import { shortDateTime } from '$lib/server/format.js';
import {
	CAMPAIGN_ID_RE,
	listCampaigns,
	recipients,
	testProfile,
	sendCampaign,
	sendTest
} from '$lib/server/announce.js';

// Accès réservé : vérifié par src/hooks.server.js (session admin), actions comprises.

export const load = async () => {
	const store = Bucket();
	const subscribers = await new SubscribersStore(store).list();
	const campaigns = await listCampaigns(store);
	return {
		formId: crypto.randomUUID(),
		total: recipients(subscribers).length,
		// Disciplines de chaque abonné confirmé (sans email) : compte exact selon le filtre.
		audience: recipients(subscribers).map((s) => sanitizeCategories(s.categories)),
		byCategory: Object.fromEntries(
			CATEGORIES.map((c) => [c.slug, recipients(subscribers, [c.slug]).length])
		),
		campaigns: campaigns.map((c) => ({
			id: c.id,
			subject: c.subject,
			when: shortDateTime(c.createdAt),
			recipients: c.recipients,
			sent: c.sent,
			status: c.status,
			categories: c.categories,
			errors: c.errors?.length ?? 0
		}))
	};
};

/** Lit et valide le formulaire. */
async function readForm(request) {
	const data = await request.formData();
	const subject = String(data.get('subject') ?? '').trim();
	const body = String(data.get('body') ?? '').trim();
	const categories = data.getAll('categories').map(String);
	const id = String(data.get('id') ?? '');
	const values = { subject, body, categories };
	let error = '';
	if (subject.length < 3 || subject.length > 120)
		error = 'L’objet doit faire entre 3 et 120 caractères.';
	else if (body.length < 10 || body.length > 10000)
		error = 'Le message doit faire entre 10 et 10 000 caractères.';
	return { values, id, data, error };
}

export const actions = {
	preview: async ({ request, url, locals }) => {
		const { values, error } = await readForm(request);
		if (error) return fail(400, { error, values });
		const profile = testProfile(await new SubscribersStore(Bucket()).list(), locals.admin?.email);
		const { html } = announcementEmail({
			baseUrl: siteUrl(url, APP_BASE_URL),
			token: profile.token,
			categories: profile.categories,
			departments: profile.departments,
			subject: values.subject,
			body: values.body
		});
		return { previewHtml: html, values, example: profile.example };
	},

	test: async ({ request, url, locals }) => {
		const { values, error } = await readForm(request);
		if (error) return fail(400, { error, values });
		const to = locals.admin?.email;
		if (!to) return fail(400, { error: 'Adresse de l’administrateur inconnue.', values });
		const profile = testProfile(await new SubscribersStore(Bucket()).list(), to);
		const ok = await sendTest({
			profile,
			mailer,
			from: RESEND_FROM,
			baseUrl: siteUrl(url, APP_BASE_URL),
			to,
			...values
		});
		return ok
			? {
					message: profile.example
						? `Email de test envoyé à ${to}. Cette adresse n’est pas abonnée : le pied de page montre un exemple (toutes les disciplines, liens inactifs).`
						: `Email de test envoyé à ${to}, avec vos propres préférences.`,
					tested: true,
					values
				}
			: fail(502, { error: 'L’envoi du test a échoué.', values });
	},

	send: async ({ request, url }) => {
		const { values, id, data, error } = await readForm(request);
		if (error) return fail(400, { error, values });
		if (!CAMPAIGN_ID_RE.test(id))
			return fail(400, { error: 'Formulaire expiré, rechargez la page.', values });
		if (data.get('confirm') !== 'on')
			return fail(400, { error: 'Cochez la case de confirmation avant l’envoi.', values });
		if (hasPlaceholder(values.subject) || hasPlaceholder(values.body))
			return fail(400, {
				error: 'Remplacez les passages « [à compléter] » du modèle avant l’envoi.',
				values
			});

		const store = Bucket();
		const subscribers = await new SubscribersStore(store).list();
		const result = await sendCampaign({
			store,
			mailer,
			from: RESEND_FROM,
			baseUrl: siteUrl(url, APP_BASE_URL),
			id,
			subscribers,
			...values
		});
		if (result.already) return { message: 'Ce message a déjà été envoyé.', sentId: id };
		const c = result.campaign;
		return result.ok
			? { message: `Message envoyé à ${c.sent} abonné${c.sent > 1 ? 's' : ''}.`, sentId: id }
			: fail(502, {
					error: `Envoi incomplet : ${c.sent} sur ${c.recipients}. Détail dans l’historique.`,
					values
				});
	}
};
