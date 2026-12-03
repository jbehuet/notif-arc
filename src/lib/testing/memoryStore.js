// Store Netlify Blobs en mémoire, pour les tests uniquement.
// Reproduit les écritures conditionnelles (ETag, onlyIfMatch, onlyIfNew) et rend la main
// à chaque opération, pour que des appels concurrents s'entrelacent comme en réel.
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export function createMemoryStore(initial = {}) {
	const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
	const versions = new Map([...data.keys()].map((k) => [k, 1]));
	const etagOf = (key) => `"v${versions.get(key)}"`;

	return {
		data,
		async get(key, opts) {
			await tick();
			if (!data.has(key)) return null;
			const raw = data.get(key);
			return opts?.type === 'json' ? JSON.parse(raw) : raw;
		},
		async getWithMetadata(key, opts) {
			await tick();
			if (!data.has(key)) return null;
			const raw = data.get(key);
			return {
				data: opts?.type === 'json' ? JSON.parse(raw) : raw,
				etag: etagOf(key),
				metadata: {}
			};
		},
		async set(key, value, opts = {}) {
			await tick();
			if (opts.onlyIfNew && data.has(key)) return { modified: false };
			if (opts.onlyIfMatch && (!data.has(key) || opts.onlyIfMatch !== etagOf(key))) {
				return { modified: false };
			}
			data.set(key, typeof value === 'string' ? value : JSON.stringify(value));
			versions.set(key, (versions.get(key) ?? 0) + 1);
			return { modified: true, etag: etagOf(key) };
		},
		async list() {
			await tick();
			return { blobs: [...data.keys()].map((key) => ({ key, etag: etagOf(key) })) };
		},
		async delete(key) {
			await tick();
			data.delete(key);
			versions.delete(key);
		},
		read(key) {
			return data.has(key) ? JSON.parse(data.get(key)) : null;
		}
	};
}
