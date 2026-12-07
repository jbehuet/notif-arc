import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createMemoryStore } from '../../src/lib/testing/memoryStore.js';
import { FFTA_KEY } from '../../src/lib/shared/fftaCalendar.js';
import { saveFftaCalendar } from '../../src/lib/shared/fftaStore.js';

const state = { store: null, fail: false };
vi.mock('@netlify/blobs', () => ({ getStore: () => state.store }));

const page = readFileSync(
	new URL('../../src/lib/testing/fixtures/ffta-page2.html', import.meta.url),
	'utf8'
).replace(/<nav class="pager"[\s\S]*<\/nav>/, '');

const { handler } = await import('../functions/check-ffta.mjs');

describe('tâche planifiée check-ffta (mode fantôme)', () => {
	beforeEach(() => {
		state.store = createMemoryStore({});
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url) => {
				if (!String(url).startsWith('https://www.ffta.fr/')) throw new Error('appel inattendu');
				if (state.fail) return new Response('', { status: 403 });
				return new Response(
					new URL(url).searchParams.get('dep[]') === '34'
						? page
						: '<div class="view-competitions"></div>'
				);
			})
		);
		vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	it('enregistre le calendrier, sans rien envoyer ni toucher aux abonnés', async () => {
		const res = await handler();
		expect(res.statusCode).toBe(200);
		const saved = state.store.read(FFTA_KEY);
		expect(saved.ok).toBe(true);
		expect(saved.items).toHaveLength(5);
		expect(saved.items.every((i) => i.dep === '33')).toBe(true);
		expect([...state.store.data.keys()]).toEqual([FFTA_KEY]);
		// ffta.fr uniquement : aucun appel à Resend.
		expect(fetch.mock.calls.every(([u]) => String(u).startsWith('https://www.ffta.fr/'))).toBe(
			true
		);
	});

	it('garde le calendrier précédent si ffta.fr refuse toutes les lectures', async () => {
		await handler();
		state.fail = true;
		await handler();
		const saved = state.store.read(FFTA_KEY);
		expect(saved.ok).toBe(false);
		expect(Object.values(saved.errors)[0]).toBe('ffta.fr a répondu 403');
		expect(saved.items).toHaveLength(5);
	});

	it('remplace le calendrier après une lecture partielle', async () => {
		const store = createMemoryStore({});
		await saveFftaCalendar(store, { items: [{ id: '1' }], errors: {}, pages: 1 }, 1);
		await saveFftaCalendar(store, { items: [], errors: { 33: 'x' }, pages: 11 }, 2);
		expect(store.read(FFTA_KEY)).toMatchObject({ ok: false, items: [], lastSuccessAt: 2 });
	});
});
