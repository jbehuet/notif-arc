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

	// Pauses entre les requêtes : temps simulé.
	const run = async () => {
		vi.useFakeTimers();
		try {
			const done = handler();
			await vi.runAllTimersAsync();
			return await done;
		} finally {
			vi.useRealTimers();
		}
	};

	it('enregistre le calendrier, sans rien envoyer ni toucher aux abonnés', async () => {
		const res = await run();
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
		await run();
		state.fail = true;
		await run();
		const saved = state.store.read(FFTA_KEY);
		expect(saved.ok).toBe(false);
		expect(Object.values(saved.errors)[0]).toBe('ffta.fr a répondu 403');
		expect(saved.items).toHaveLength(5);
	});

	it('lecture partielle : remplace les départements lus, garde les autres', async () => {
		const store = createMemoryStore({});
		const item = (id, dep) => ({ id, dep, dates: { start: `2027-01-0${id}` } });
		await saveFftaCalendar(
			store,
			{ items: [item('1', '33'), item('2', '16')], errors: {}, pages: 2, read: ['33', '16'] },
			1
		);
		await saveFftaCalendar(
			store,
			{ items: [item('3', '16')], errors: { 33: 'ffta.fr a répondu 403' }, pages: 1, read: ['16'] },
			2
		);
		const saved = store.read(FFTA_KEY);
		expect(saved.items.map((i) => i.id)).toEqual(['1', '3']);
		expect(saved.departments['16']).toEqual({ readAt: 2 });
		expect(saved.departments['33']).toMatchObject({ readAt: 1, failedAt: 2 });
		expect(saved).toMatchObject({ ok: false, lastSuccessAt: 2 });
	});
});
