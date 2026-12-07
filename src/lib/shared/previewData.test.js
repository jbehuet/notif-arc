import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '#lib/testing/memoryStore.js';
import { clearPreview, copyToPreview, previewStoreName } from './previewData.js';

describe('previewStoreName', () => {
	it('construit notif-arc-pr-<n>', () => {
		expect(previewStoreName(12)).toBe('notif-arc-pr-12');
		expect(previewStoreName(' 7 ')).toBe('notif-arc-pr-7');
	});

	it('refuse tout ce qui n’est pas un numéro de PR', () => {
		for (const pr of ['', '0', '-1', 'abc', '12;rm', '1/../x', undefined, '1234567']) {
			expect(() => previewStoreName(pr)).toThrow();
		}
	});
});

describe('copyToPreview', () => {
	it('copie abonnés et mandats, pas les logs, sans modifier la source', async () => {
		const prod = createMemoryStore({
			'subscribers.json': [{ email: 'a@b.fr' }],
			'nouvelle_aquitaine_events.json': { tir18m: [] },
			'logs/1.json': { traces: [] }
		});
		const before = JSON.stringify([...prod.data]);
		const preview = createMemoryStore({});

		const copied = await copyToPreview(prod, preview, 'notif-arc-pr-3');

		expect(copied).toEqual(['subscribers.json', 'nouvelle_aquitaine_events.json']);
		expect(preview.read('subscribers.json')).toEqual([{ email: 'a@b.fr' }]);
		expect(preview.read('logs/1.json')).toBeNull();
		expect(JSON.stringify([...prod.data])).toBe(before);
	});

	it('refuse d’écrire ailleurs que dans un store de preview', async () => {
		for (const name of ['notif-arc', 'notif-arc-staging', 'autre']) {
			await expect(
				copyToPreview(createMemoryStore({}), createMemoryStore({}), name)
			).rejects.toThrow();
		}
	});
});

describe('clearPreview', () => {
	it('vide le store de preview', async () => {
		const preview = createMemoryStore({ 'subscribers.json': [], 'x.json': {} });
		expect(await clearPreview(preview, 'notif-arc-pr-3')).toBe(2);
		expect((await preview.list()).blobs).toEqual([]);
	});

	it('refuse de vider la prod ou le staging', async () => {
		for (const name of ['notif-arc', 'notif-arc-staging']) {
			await expect(clearPreview(createMemoryStore({ a: 1 }), name)).rejects.toThrow();
		}
	});
});
