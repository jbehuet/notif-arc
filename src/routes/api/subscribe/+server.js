import { json } from '@sveltejs/kit';
import { StatsStore } from '$lib/shared/statsStore.js';
import { mailer } from '$lib/server/mailer.js';
import { siteUrl } from '$lib/server/config.js';
import { signToken } from '$lib/utils/tokens.js';
import { Bucket } from '$lib/utils/bucket.js';
import { SECRET_KEY, APP_BASE_URL, RESEND_FROM } from '$env/static/private';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';
import { sanitizeCategories } from '$lib/shared/categories.js';
import { sanitizeDepartments } from '$lib/shared/departments.js';
import { confirmationEmail } from '$lib/shared/emailTemplates.js';

export const POST = async ({ request, url }) => {
	const body = await request.json().catch(() => ({}));

	// Champ piège invisible : rempli uniquement par les robots. On répond comme
	// d'habitude, sans rien enregistrer ni envoyer.
	if (String(body.honey || '').trim()) {
		return json({ message: 'Vérifiez votre boîte mail pour confirmer.' });
	}

	const clean = String(body.email || '')
		.trim()
		.toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
		return json({ message: 'Email invalide.' }, { status: 400 });
	}

	const categories = sanitizeCategories(body.categories);
	if (categories.length === 0) {
		return json({ message: 'Veuillez sélectionner au moins une catégorie.' }, { status: 400 });
	}

	const subscribersStore = new SubscribersStore(Bucket());
	const subscriber = await subscribersStore.get(clean);

	if (subscriber && subscriber.status === 'confirmed') {
		// Déjà inscrit
		return json({ message: 'Email déjà inscrit et confirmé.' });
	}

	await subscribersStore.createOrUpdate({
		...subscriber,
		email: clean,
		status: 'pending',
		categories,
		departments: sanitizeDepartments(body.departments),
		ts: Date.now()
	});
	if (subscriber?.status !== 'pending') {
		await new StatsStore(Bucket()).increment({ signups: 1 });
	}

	const token = signToken(clean, 'confirm', SECRET_KEY);
	const baseUrl = siteUrl(url, APP_BASE_URL);
	const link = `${baseUrl}/confirm?token=${token}`;

	await mailer.send({
		from: RESEND_FROM,
		to: [clean],
		...confirmationEmail({ baseUrl, link })
	});

	return json({ message: 'Vérifiez votre boîte mail pour confirmer.' });
};
