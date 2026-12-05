import crypto from 'node:crypto';
// Liste des abonnés, stockée dans un seul fichier JSON (Netlify Blobs).
//
// Les modifications utilisent une écriture conditionnelle : on relit le fichier avec sa
// version (ETag), on applique la modification, et on n'écrit que si personne ne l'a modifié
// entre-temps. Sinon on recommence. Deux inscriptions simultanées ne s'écrasent donc plus.

const MAX_ATTEMPTS = 8;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class SubscribersStore {
	constructor(store, key = 'subscribers.json', { retryDelayMs = 50 } = {}) {
		this.store = store;
		this.key = key;
		this.retryDelayMs = retryDelayMs;
	}

	async list() {
		return await this.read();
	}

	async get(email) {
		const list = await this.read();
		return list.find((s) => s.email === email);
	}

	async getByToken(token) {
		const list = await this.read();
		return list.find((s) => s.token === token);
	}

	async createOrUpdate(subscriber) {
		return this.mutate((list) => [...list.filter((r) => r.email !== subscriber.email), subscriber]);
	}

	async delete(email) {
		return this.mutate((list) => list.filter((r) => r.email !== email));
	}

	/**
	 * Suppression sur demande : l'adresse et le jeton sont effacés, la ligne reste dans
	 * l'historique sans donnée personnelle (statut, dates, préférences). Les clics passés ne
	 * peuvent plus être reliés à personne (l'identifiant d'activité dérive du jeton).
	 * @returns {Promise<boolean>} false si l'adresse est inconnue
	 */
	async anonymize(email, now = Date.now()) {
		let found = false;
		await this.mutate((list) =>
			list.map((r) => {
				if (r.email !== email) return r;
				found = true;
				return {
					email: `anonyme-${crypto.randomUUID().slice(0, 8)}`,
					status: 'unsubscribed',
					anonymized: true,
					categories: r.categories ?? [],
					departments: r.departments ?? [],
					ts: r.ts,
					confirmedAt: r.confirmedAt,
					unsubscribedAt: r.unsubscribedAt,
					anonymizedAt: now
				};
			})
		);
		return found;
	}

	// --- internes ---
	async read() {
		// Store neuf (environnement de test) : liste vide.
		return (await this.store.get(this.key, { type: 'json' })) ?? [];
	}

	/**
	 * Applique `change` à la liste la plus récente et l'écrit seulement si elle n'a pas été
	 * modifiée entre-temps ; recommence sinon.
	 * @param {(list: any[]) => any[]} change
	 */
	async mutate(change) {
		for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
			const current = await this.readForUpdate();
			const next = change(current?.data ?? []);
			const body = JSON.stringify(next, null, 2);

			const result = current
				? await this.store.set(this.key, body, { onlyIfMatch: current.etag })
				: await this.store.set(this.key, body, { onlyIfNew: true });

			if (result?.modified !== false) return;

			// Conflit : quelqu'un a écrit en même temps. Attente aléatoire et croissante
			// (50 ms, 100 ms, 200 ms…) pour que les écritures concurrentes se décalent.
			await pause(this.retryDelayMs * 2 ** (attempt - 1) * Math.random());
		}
		throw new Error(
			`Écriture de ${this.key} impossible : trop de modifications simultanées, réessayez.`
		);
	}

	/** Lecture la plus fraîche possible, avec la version (ETag) du fichier. */
	async readForUpdate() {
		try {
			return await this.store.getWithMetadata(this.key, { type: 'json', consistency: 'strong' });
		} catch (err) {
			// Environnement sans lecture « forte » disponible : lecture standard. En cas de
			// donnée périmée, l'écriture conditionnelle échoue et on relit.
			if (err?.name !== 'BlobsConsistencyError') throw err;
			return await this.store.getWithMetadata(this.key, { type: 'json' });
		}
	}
}
