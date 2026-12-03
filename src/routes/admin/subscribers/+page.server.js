import { Bucket } from '$lib/utils/bucket.js';
import { SubscribersStore } from '$lib/shared/subscribersStore.js';

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const subscribersStore = new SubscribersStore(Bucket());
	const list = await subscribersStore.list();

	const confirmed = list.filter((s) => s.status === 'confirmed').length;
	const pending = list.filter((s) => s.status === 'pending').length;
	const unsubscribed = list.filter((s) => s.status === 'unsubscribed').length;

	// Tri simple par date
	list.sort((a, b) => {
		return (b.ts || 0) - (a.ts || 0);
	});

	return {
		subscribers: list,
		meta: { total: list.length, confirmed, pending, unsubscribed }
	};
};
