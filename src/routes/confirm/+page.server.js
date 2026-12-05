import { verifyToken, newManageToken } from '$lib/utils/tokens.js';
import { StatsStore } from '$lib/shared/statsStore.js';
import { mailer } from '$lib/server/mailer.js';
import { siteUrl } from '$lib/server/config.js';
import { Bucket } from '$lib/utils/bucket.js';
import { welcomeEmail } from '$lib/shared/emailTemplates.js';
import { RESEND_FROM, SECRET_KEY } from '$env/static/private';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { EventsStore } from '$lib/shared/eventsStore.js';
import { sanitizeCategories } from '$lib/shared/categories.js';

export const load = async ({ url }) => {
	const v = verifyToken(url.searchParams.get('token') || '', SECRET_KEY);
	if (!v || v.action !== 'confirm') {
		return { status: 'error', title: 'Lien invalide', message: 'Le lien est invalide ou expiré.' };
	}

	const subscribersStore = new SubscribersStore(Bucket());
	const subscriber = await subscribersStore.get(v.email);

	if (!subscriber)
		return {
			status: 'error',
			title: 'Adresse introuvable',
			message: "Cette adresse n'existe pas."
		};

	if (subscriber.status === 'confirmed') {
		// Lien déjà utilisé : rien à faire, pas de second email de bienvenue.
		return {
			status: 'ok',
			title: 'Inscription déjà confirmée',
			message: 'Vous recevez déjà les alertes NotifArc.',
			email: v.email
		};
	}

	// Un seul token, utilisé à la fois dans l'en-tête List-Unsubscribe et le pied de l'email.
	const token = newManageToken();
	await subscribersStore.createOrUpdate({
		...subscriber,
		status: 'confirmed',
		token,
		confirmedAt: Date.now()
	});
	await new StatsStore(Bucket()).increment({ confirmations: 1 });

	const eventsStore = new EventsStore(Bucket());
	const content = (await eventsStore.get()) ?? {};

	const subCategories = sanitizeCategories(subscriber.categories).filter(
		(slug) => (content[slug]?.length ?? 0) > 0
	);
	const base = siteUrl(url);
	if (subCategories.length > 0) {
		// Email de bienvenue avec les mandats déjà en ligne
		await mailer.send({
			from: RESEND_FROM,
			to: [v.email],
			headers: {
				'List-Unsubscribe': `<${base}/unsubscribe?t=${token}>`,
				'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
			},
			...welcomeEmail({
				baseUrl: base,
				token,
				categories: sanitizeCategories(subscriber.categories),
				departments: subscriber.departments,
				events: content
			})
		});
	}

	return {
		status: 'ok',
		title: 'Inscription confirmée',
		message: 'Vous recevrez désormais les alertes NotifArc.',
		email: v.email
	};
};
