import { fail } from '@sveltejs/kit';
import { StatsStore } from '#lib/shared/statsStore.js';
import { Bucket } from '#lib/utils/bucket.js';
import { SubscribersStore } from '#lib/shared/subscribersStore.js';
import { sanitizeReason } from '#lib/shared/unsubscribeReasons.js';

// Une simple visite (GET) ne désinscrit plus : certains outils (antivirus, aperçus de
// liens) ouvrent les liens des emails automatiquement. La désinscription se fait en POST :
// - bouton de confirmation sur la page ;
// - désinscription en un clic des clients mail (RFC 8058), qui envoient un POST
//   « List-Unsubscribe=One-Click » sur l'URL de l'en-tête List-Unsubscribe.

export const load = async ({ url }) => {
	const token = url.searchParams.get('t') || '';
	if (!token) {
		return { status: 'error', message: 'Le lien est invalide.' };
	}

	const subscribersStore = new SubscribersStore(Bucket());
	const subscriber = await subscribersStore.getByToken(token);

	if (!subscriber) {
		return { status: 'error', message: 'Lien invalide.' };
	}

	if (subscriber.status === 'unsubscribed') {
		return {
			status: 'success',
			message: `${subscriber.email} est déjà désinscrit.`,
			email: subscriber.email
		};
	}

	return { status: 'confirm', email: subscriber.email, token };
};

export const actions = {
	default: async ({ request, url }) => {
		const form = await request.formData().catch(() => null);
		const token = String(form?.get('t') || url.searchParams.get('t') || '');
		if (!token) {
			return fail(400, { status: 'error', message: 'Le lien est invalide.' });
		}

		const subscribersStore = new SubscribersStore(Bucket());
		const subscriber = await subscribersStore.getByToken(token);

		if (!subscriber) {
			return fail(400, { status: 'error', message: 'Lien invalide.' });
		}

		if (subscriber.status !== 'unsubscribed') {
			await subscribersStore.createOrUpdate({
				...subscriber,
				status: 'unsubscribed',
				unsubscribedAt: Date.now()
			});
			// Motif facultatif : compté dans les statistiques, jamais enregistré sur l'abonné.
			const reason = sanitizeReason(String(form?.get('motif') ?? ''));
			await new StatsStore(Bucket()).increment({
				unsubscribes: 1,
				...(reason ? { [`reasons.${reason}`]: 1 } : {})
			});
		}

		return {
			status: 'success',
			message: `${subscriber.email} a bien été désinscrit.`,
			email: subscriber.email
		};
	}
};
