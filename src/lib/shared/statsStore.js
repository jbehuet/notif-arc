// Statistiques mensuelles anonymes, gardées sans limite de durée : « stats/AAAA-MM.json ».
// Uniquement des compteurs et des informations publiques, aucune donnée personnelle :
// { mandates: { discipline: n }, alerts: n, alertsByCat: { discipline: n },
//   clicks: { discipline: n }, signups: n, confirmations: n, unsubscribes: n, anonymized: n,
//   reasons: { motif: n },
//   top: { lien: { t: « Mérignac (33) », d: dates, c: discipline, n: clics } } }
// « top » garde une fiche du mandat cliqué : lisible même quand il n'est plus en ligne.
//
// Plusieurs écrivains (tâche planifiée, clics, inscriptions…) : écriture conditionnelle
// et nouvelles tentatives, comme pour subscribers.json.

const PREFIX = 'stats/';
/** Nombre maximal de mandats suivis par mois dans « top ». */
export const TOP_LIMIT = 200;
const MAX_ATTEMPTS = 8;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export const statsKey = (time = Date.now()) => {
	const d = new Date(time);
	return `${PREFIX}${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}.json`;
};

/**
 * Ajoute `changes` (chemins « a » ou « a.b » vers des nombres) au mois donné, et un clic à
 * la fiche du mandat `mandate` ({ href, title, date, category }).
 */
export function applyIncrements(stats, changes, mandate = null) {
	const next = structuredClone(stats ?? {});
	if (mandate?.href) {
		next.top = next.top && typeof next.top === 'object' ? next.top : {};
		const row = next.top[mandate.href];
		if (row) row.n = (Number(row.n) || 0) + 1;
		else if (Object.keys(next.top).length < TOP_LIMIT) {
			next.top[mandate.href] = {
				t: String(mandate.title ?? '').slice(0, 120),
				d: String(mandate.date ?? '').slice(0, 80),
				c: mandate.category ?? null,
				n: 1
			};
		}
	}
	for (const [path, n] of Object.entries(changes)) {
		if (!Number.isFinite(n) || n === 0) continue;
		const [a, b] = path.split('.');
		if (b) {
			next[a] = next[a] && typeof next[a] === 'object' ? next[a] : {};
			next[a][b] = (next[a][b] ?? 0) + n;
		} else {
			next[a] = (Number(next[a]) || 0) + n;
		}
	}
	return next;
}

export class StatsStore {
	constructor(store, { retryDelayMs = 50 } = {}) {
		this.store = store;
		this.retryDelayMs = retryDelayMs;
	}

	/**
	 * Incrémente des compteurs du mois. Ne lève jamais d'erreur : une statistique perdue ne
	 * doit pas faire échouer une inscription, un clic ou un envoi.
	 */
	async increment(changes, time = Date.now(), { mandate = null } = {}) {
		const key = statsKey(time);
		try {
			for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
				const current = await this.readForUpdate(key);
				const body = JSON.stringify(applyIncrements(current?.data, changes, mandate));
				const result = current
					? await this.store.set(key, body, { onlyIfMatch: current.etag })
					: await this.store.set(key, body, { onlyIfNew: true });
				if (result?.modified !== false) return true;
				await pause(this.retryDelayMs * 2 ** (attempt - 1) * Math.random());
			}
		} catch (e) {
			console.error('Statistiques non enregistrées :', e?.message ?? e);
		}
		return false;
	}

	/** Tous les mois enregistrés, du plus ancien au plus récent. */
	async months() {
		const { blobs = [] } = (await this.store.list({ prefix: PREFIX })) ?? {};
		const keys = blobs
			.map((b) => b.key)
			.filter((k) => /^stats\/\d{4}-\d{2}\.json$/.test(k))
			.sort();
		const items = await Promise.all(
			keys.map(async (k) => ({
				month: k.slice(PREFIX.length, -5),
				...((await this.store.get(k, { type: 'json' }).catch(() => null)) ?? {})
			}))
		);
		return items;
	}

	async readForUpdate(key) {
		try {
			return await this.store.getWithMetadata(key, { type: 'json', consistency: 'strong' });
		} catch (err) {
			if (err?.name !== 'BlobsConsistencyError') throw err;
			return await this.store.getWithMetadata(key, { type: 'json' });
		}
	}
}
