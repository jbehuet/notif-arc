import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createMemoryStore } from '../../src/lib/testing/memoryStore.js';
import { FFTA_KEY } from '../../src/lib/shared/fftaCalendar.js';
import { saveFftaCalendar } from '../../src/lib/shared/fftaStore.js';

const state = { store: null, fail: false };
vi.mock('@netlify/blobs', () => ({ getStore: () => state.store }));

const fixture = (name) =>
	readFileSync(new URL(`../../src/lib/testing/fixtures/${name}`, import.meta.url), 'utf8');
const page1 = fixture('ffta-page1.html');
const page2 = fixture('ffta-page2.html').replace(/<nav class="pager"[\s\S]*<\/nav>/, '');

const { handler } = await import('../functions/check-ffta.mjs');

describe('tâche planifiée check-ffta (mode fantôme)', () => {
	beforeEach(() => {
		state.store = createMemoryStore({});
		state.fail = false;
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url) => {
				if (!String(url).startsWith('https://www.ffta.fr/')) throw new Error('appel inattendu');
				if (state.fail) return new Response('', { status: 403 });
				return new Response(new URL(url).searchParams.get('page') === '0' ? page1 : page2);
			})
		);
		vi.spyOn(console, 'log').mockImplementation(() => {});
	});

	// Pause entre les pages : temps simulé.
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

	it('enregistre le calendrier en 2 requêtes, sans rien envoyer ni toucher aux abonnés', async () => {
		const res = await run();
		expect(res.statusCode).toBe(200);
		const saved = state.store.read(FFTA_KEY);
		expect(saved).toMatchObject({ ok: true, error: null, pages: 2 });
		expect(saved.items).toHaveLength(11);
		expect([...state.store.data.keys()]).toEqual([FFTA_KEY]);
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	it('refus de ffta.fr : une seule requête, calendrier précédent gardé', async () => {
		await run();
		fetch.mockClear();
		state.fail = true;
		await run();
		expect(fetch).toHaveBeenCalledTimes(1);
		const saved = state.store.read(FFTA_KEY);
		expect(saved).toMatchObject({ ok: false, error: 'ffta.fr a répondu 403' });
		expect(saved.items).toHaveLength(11);
	});

	it('lecture interrompue : compétitions lues mises à jour, les autres gardées', async () => {
		const store = createMemoryStore({});
		const item = (id, name) => ({ id, name, dates: { start: `2027-01-0${id}` } });
		await saveFftaCalendar(
			store,
			{ items: [item('1', 'a'), item('2', 'b')], error: null, pages: 1, complete: true },
			1
		);
		await saveFftaCalendar(
			store,
			{ items: [item('2', 'b2')], error: 'ffta.fr a répondu 403', pages: 1, complete: false },
			2
		);
		const saved = store.read(FFTA_KEY);
		expect(saved.items.map((i) => i.name)).toEqual(['a', 'b2']);
		expect(saved).toMatchObject({ ok: false, lastCompleteAt: 1 });
		// Lecture complète : remplace tout.
		await saveFftaCalendar(
			store,
			{ items: [item('3', 'c')], error: null, pages: 1, complete: true },
			3
		);
		expect(store.read(FFTA_KEY).items.map((i) => i.name)).toEqual(['c']);
	});
});
