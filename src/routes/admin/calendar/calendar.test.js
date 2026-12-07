import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { state, reset } from '#lib/testing/setup.js';
import { FFTA_KEY } from '#lib/shared/fftaCalendar.js';
import { actions, load, _READ_INTERVAL_MS } from './+page.server.js';

const page = readFileSync(
	new URL('../../../lib/testing/fixtures/ffta-page2.html', import.meta.url),
	'utf8'
).replace(/<nav class="pager"[\s\S]*<\/nav>/, '');

describe('Admin > Calendrier FFTA', () => {
	beforeEach(() => {
		reset();
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url) => {
				if (!String(url).startsWith('https://www.ffta.fr/')) throw new Error('appel inattendu');
				return new Response(page);
			})
		);
	});

	it('lecture manuelle : une recherche, calendrier enregistré', async () => {
		const res = await actions.read();
		expect(res).toMatchObject({ read: true, pages: 1, count: 5, error: null });
		expect(fetch).toHaveBeenCalledTimes(1);
		expect(state.store.read(FFTA_KEY).items).toHaveLength(5);
	});

	it('au plus une lecture par heure', async () => {
		state.store.data.set(FFTA_KEY, JSON.stringify({ fetchedAt: Date.now() - 10 * 60 * 1000 }));
		const res = await actions.read();
		expect(res.status).toBe(429);
		expect(fetch).not.toHaveBeenCalled();
		expect((await load()).nextReadAt).toBeTruthy();

		state.store.data.set(
			FFTA_KEY,
			JSON.stringify({ fetchedAt: Date.now() - _READ_INTERVAL_MS - 1 })
		);
		expect((await load()).nextReadAt).toBeNull();
		expect(await actions.read()).toMatchObject({ read: true });
	});
});
