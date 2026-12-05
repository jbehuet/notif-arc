import { error, json } from '@sveltejs/kit';
import { StatsStore } from '$lib/shared/statsStore.js';
import { APP_BASE_URL, RESEND_FROM, SECRET_KEY } from '$env/static/private';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { mailer } from '$lib/server/mailer.js';
import { siteUrl } from '$lib/server/config.js';
import { Bucket } from '$lib/utils/bucket.js';
import { signToken } from '$lib/utils/tokens.js';
import { confirmationEmail, preferencesLinkEmail } from '$lib/shared/emailTemplates.js';

export const PUT = async ({ request, url, locals }) => {
	const body = await request.json().catch(() => ({}));
	// Défense en profondeur : la session admin est déjà vérifiée par src/hooks.server.js.
	if (!locals.admin) error(401, 'Non autorisé');

	const email = String(body.email || '')
		.trim()
		.toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return json({ message: 'Email invalide.' }, { status: 400 });
	}

	const status = String(body.status || '').trim();

	if (body.action === 'preferences-link') {
		// Lien « Gérer mes préférences » renvoyé à un abonné confirmé.
		const subscriber = await new SubscribersStore(Bucket()).get(email);
		if (!subscriber || subscriber.status !== 'confirmed' || !subscriber.token) {
			return json({ message: 'Abonné confirmé introuvable.' }, { status: 404 });
		}
		const baseUrl = siteUrl(url, APP_BASE_URL);
		await mailer.send({
			from: RESEND_FROM,
			to: [email],
			...preferencesLinkEmail({
				baseUrl,
				token: subscriber.token,
				categories: subscriber.categories,
				departments: subscriber.departments
			}),
			headers: {
				'List-Unsubscribe': `<${baseUrl}/unsubscribe?t=${subscriber.token}>`,
				'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
			}
		});
		return json({ status: 200, message: 'Lien envoyé' });
	}

	if (status === 'unsubscribed') {
		const subscribersStore = new SubscribersStore(Bucket());
		const subscriber = await subscribersStore.get(email);
		if (!subscriber) {
			return json({ message: 'Subscriber non trouvé' });
		}

		if (subscriber.status !== 'unsubscribed') {
			subscriber.status = status;
			subscriber.unsubscribedAt = Date.now();
			await subscribersStore.createOrUpdate(subscriber);
			await new StatsStore(Bucket()).increment({ unsubscribes: 1 });
		}
	} else if (status === 'pending') {
		const token = signToken(email, 'confirm', SECRET_KEY);
		const baseUrl = siteUrl(url, APP_BASE_URL);
		const link = `${baseUrl}/confirm?token=${token}`;

		await mailer.send({
			from: RESEND_FROM,
			to: [email],
			...confirmationEmail({ baseUrl, link, reminder: true })
		});
	}

	return json({ status: 200, message: 'Subscriber updated' });
};

export const DELETE = async ({ request, locals }) => {
	const body = await request.json().catch(() => ({}));
	// Défense en profondeur : la session admin est déjà vérifiée par src/hooks.server.js.
	if (!locals.admin) error(401, 'Non autorisé');

	const email = String(body.email || '')
		.trim()
		.toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return json({ message: 'Email invalide.' }, { status: 400 });
	}

	// Suppression sur demande : anonymisation (la ligne reste dans l'historique).
	const found = await new SubscribersStore(Bucket()).anonymize(email);
	if (!found) return json({ message: 'Abonné introuvable.' }, { status: 404 });
	await new StatsStore(Bucket()).increment({ anonymized: 1 });

	return json({ status: 200, message: 'Abonné anonymisé' });
};
