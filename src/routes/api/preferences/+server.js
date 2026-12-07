import { json } from '@sveltejs/kit';
import { Bucket } from '#lib/utils/bucket.js';
import { SubscribersStore } from '#lib/shared/subscribersStore.js';
import { sanitizeCategories } from '#lib/shared/categories.js';
import { sanitizeDepartments } from '#lib/shared/departments.js';

export const POST = async ({ request }) => {
	const body = await request.json().catch(() => ({}));
	const clean = String(body.email || '')
		.trim()
		.toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
		return json({ message: 'Email invalide.' }, { status: 400 });
	}
	const token = String(body.token || '').trim();

	const subscribersStore = new SubscribersStore(Bucket());
	const subscriber = await subscribersStore.get(clean);
	if (!subscriber) {
		// n'existe pas
		return json({ message: "Cet email n'existe pas." });
	}

	if (subscriber.token != token) {
		return json({ message: 'Ce token est invalide.' });
	}

	const categories = sanitizeCategories(body.categories);
	if (categories.length === 0) {
		return json({ message: 'Veuillez sélectionner au moins une catégorie.' }, { status: 400 });
	}

	subscriber.categories = categories;
	// Champ absent (ancienne page encore ouverte) : on garde le choix enregistré.
	if (Array.isArray(body.departments)) {
		subscriber.departments = sanitizeDepartments(body.departments);
	}
	subscriber.preferencesUpdatedAt = Date.now();
	await subscribersStore.createOrUpdate(subscriber);
	return json({ message: 'Vos préférences ont bien été enregistrées.' });
};
