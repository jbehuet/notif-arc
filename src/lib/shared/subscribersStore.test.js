import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '$lib/testing/memoryStore.js';
import { SubscribersStore } from './subscribersStore.js';

const sub = (i) => ({ email: `archer${i}@exemple.fr`, status: 'pending', categories: ['tir18m'] });

describe('SubscribersStore', () => {
	it('20 inscriptions simultanées : aucune n’est perdue', async () => {
		const store = createMemoryStore({ 'subscribers.json': [] });
		const subscribers = new SubscribersStore(store, 'subscribers.json', { retryDelayMs: 1 });

		// 20 écritures sur 20 instances, comme 20 requêtes traitées en parallèle.
		await Promise.all(
			Array.from({ length: 20 }, (_, i) =>
				new SubscribersStore(store, 'subscribers.json', { retryDelayMs: 20 }).createOrUpdate(sub(i))
			)
		);

		expect((await subscribers.list()).map((s) => s.email).sort()).toEqual(
			Array.from({ length: 20 }, (_, i) => sub(i).email).sort()
		);
	});

	it('crée le fichier sur un store neuf', async () => {
		const store = createMemoryStore({});
		await new SubscribersStore(store).createOrUpdate(sub(1));
		expect(store.read('subscribers.json')).toEqual([sub(1)]);
	});

	it('met à jour un abonné existant sans toucher aux autres', async () => {
		const store = createMemoryStore({ 'subscribers.json': [sub(1), sub(2)] });
		await new SubscribersStore(store).createOrUpdate({ ...sub(1), status: 'confirmed' });
		const list = store.read('subscribers.json');
		expect(list).toHaveLength(2);
		expect(list.find((s) => s.email === sub(1).email).status).toBe('confirmed');
	});

	it('supprime un abonné', async () => {
		const store = createMemoryStore({ 'subscribers.json': [sub(1), sub(2)] });
		await new SubscribersStore(store).delete(sub(1).email);
		expect(store.read('subscribers.json')).toEqual([sub(2)]);
	});

	it('abandonne proprement si le fichier change à chaque tentative', async () => {
		const store = createMemoryStore({ 'subscribers.json': [] });
		const set = store.set;
		store.set = async (key, value, opts) =>
			opts?.onlyIfMatch ? { modified: false } : set(key, value, opts);
		await expect(
			new SubscribersStore(store, 'subscribers.json', { retryDelayMs: 1 }).createOrUpdate(sub(1))
		).rejects.toThrow(/trop de modifications simultanées/);
	});

	it('se rabat sur une lecture standard si la lecture forte est indisponible', async () => {
		const store = createMemoryStore({ 'subscribers.json': [] });
		const getWithMetadata = store.getWithMetadata;
		store.getWithMetadata = async (key, opts) => {
			if (opts?.consistency === 'strong') {
				const err = new Error('pas de lecture forte');
				err.name = 'BlobsConsistencyError';
				throw err;
			}
			return getWithMetadata(key, opts);
		};
		await new SubscribersStore(store).createOrUpdate(sub(1));
		expect(store.read('subscribers.json')).toEqual([sub(1)]);
	});
});
