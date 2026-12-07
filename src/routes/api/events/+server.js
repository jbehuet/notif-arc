import { error, json } from '@sveltejs/kit';
import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';

export const DELETE = async ({ request, locals }) => {
	const body = await request.json().catch(() => ({}));
	// Défense en profondeur : la session admin est déjà vérifiée par src/hooks.server.js.
	if (!locals.admin) error(401, 'Non autorisé');

	const category = String(body.category || '');
	const url = String(body.url || '');
	const eventsStore = new EventsStore(Bucket());
	await eventsStore.delete(category, url);

	return json({ status: 200, message: `${category} - ${url} supprimé` });
};
