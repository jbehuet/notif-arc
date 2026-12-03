// Store Netlify Blobs en mémoire, pour les tests uniquement.
export function createMemoryStore(initial = {}) {
	const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
	return {
		data,
		async get(key, opts) {
			if (!data.has(key)) return null;
			const raw = data.get(key);
			return opts?.type === 'json' ? JSON.parse(raw) : raw;
		},
		async set(key, value) {
			data.set(key, typeof value === 'string' ? value : JSON.stringify(value));
		},
		read(key) {
			return data.has(key) ? JSON.parse(data.get(key)) : null;
		}
	};
}
