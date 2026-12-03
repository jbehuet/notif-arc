import { error, json } from '@sveltejs/kit';
import { APP_BASE_URL, RESEND_FROM, SECRET_KEY } from '$env/static/private';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { mailer } from '$lib/server/mailer.js';
import { siteUrl } from '$lib/server/config.js';
import { Bucket } from '$lib/utils/bucket.js';
import { signToken } from '$lib/utils/tokens.js';
import { emailHeader } from '$lib/shared/email.js';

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

	if (status === 'unsubscribed') {
		const subscribersStore = new SubscribersStore(Bucket());
		const subscriber = await subscribersStore.get(email);
		if (!subscriber) {
			return json({ message: 'Subscriber non trouvé' });
		}

		subscriber.status = status;
		await subscribersStore.createOrUpdate(subscriber);
	} else if (status === 'pending') {
		const token = signToken(email, 'confirm', SECRET_KEY);
		const link = `${siteUrl(url, APP_BASE_URL)}/confirm?token=${token}`;

		await mailer.send({
			from: RESEND_FROM,
			to: [email],
			subject: '[Rappel] Confirmez votre souscription — NotifArc',
			html: `
            ${emailHeader()}
            <p>Bonjour,</p>
            <p>Il ne vous reste plus qu’une étape pour activer votre souscription à <a href="https://www.notif-arc.fr">NotifArc</a> confirmez votre adresse e-mail en cliquant sur le lien suivant :</p>
            <p><a href="${link}">Confirmer mon email</a></p>`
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

	const subscribersStore = new SubscribersStore(Bucket());
	await subscribersStore.delete(email);

	return json({ status: 200, message: `${email} supprimé` });
};
