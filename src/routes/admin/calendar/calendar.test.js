import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { state, reset } from '#lib/testing/setup.js';
import { FFTA_KEY } from '#lib/shared/fftaCalendar.js';
import { fftaStaleDays, importFftaItems } from '#lib/shared/fftaStore.js';
import { actions, load } from './+page.server.js';

const fixture = (name) =>
	readFileSync(new URL(`../../../lib/testing/fixtures/${name}`, import.meta.url), 'utf8');

function upload(files) {
	const form = new FormData();
	for (const [name, html] of files)
		form.append('pages', new File([html], name, { type: 'text/html' }));
	return actions.import({
		request: new Request('https://test.local', { method: 'POST', body: form })
	});
}

describe('Admin > Calendrier FFTA (import)', () => {
	beforeEach(() => reset());
	afterEach(() => vi.useRealTimers());

	it('importe plusieurs pages enregistrées, sans appel réseau', async () => {
		const res = await upload([
			['p1.html', fixture('ffta-page1.html')],
			['p2.html', fixture('ffta-page2.html')]
		]);
		expect(res).toMatchObject({ imported: true, files: 2, count: 11, added: 11, rejected: [] });
		expect(state.store.read(FFTA_KEY).items).toHaveLength(11);
		expect(fetch).not.toHaveBeenCalled();
	});
	it('l’import retient les villes des mandats CRNATA en ligne', async () => {
		state.store.data.set(
			'nouvelle_aquitaine_events.json',
			JSON.stringify({
				tir18m: [{ href: 'c1', title: 'Montpon Ménestrol (24)', date: '- 01/02/2027' }]
			})
		);
		await upload([['p1.html', fixture('ffta-page1.html')]]);
		expect(state.store.read('ffta/places.json').places).toEqual({ 'MONTPON MENESTROL': '24' });
	});

	it('ignore un fichier qui n’est pas la liste, refuse un import sans compétition', async () => {
		const res = await upload([
			['p1.html', fixture('ffta-page1.html')],
			['autre.html', '<html>Just a moment...</html>']
		]);
		expect(res).toMatchObject({ count: 6, rejected: ['autre.html'] });
		const ko = await upload([['autre.html', '<html></html>']]);
		expect(ko.status).toBe(400);
		expect(ko.data.error).toContain('autre.html');
	});

	it('réimport : met à jour les compétitions connues, garde les autres', async () => {
		await upload([['p1.html', fixture('ffta-page1.html')]]);
		const cancelled = fixture('ffta-page1.html').replace(
			'competition_item__head--valid',
			'competition_item__head--cancel'
		);
		const res = await upload([['p1.html', cancelled]]);
		expect(res).toMatchObject({ count: 6, added: 0 });
		const items = state.store.read(FFTA_KEY).items;
		expect(items).toHaveLength(6);
		expect(items.filter((i) => i.cancelled)).toHaveLength(1);
	});

	it('signale un calendrier ancien', async () => {
		const day = 86_400_000;
		expect(fftaStaleDays(null)).toBe(Infinity);
		expect(fftaStaleDays({ importedAt: Date.now() - 2 * day })).toBeNull();
		expect(fftaStaleDays({ importedAt: Date.now() - 9 * day })).toBe(9);
		// Ancienne version (lecture automatique) : date de lecture.
		expect(fftaStaleDays({ fetchedAt: Date.now() - 8 * day })).toBe(8);

		await importFftaItems(state.store, [], Date.now() - 10 * day);
		expect((await load()).staleDays).toBe(10);
	});

	it('synchronisation : liens CRNATA, mandat ffta.fr absent de CRNATA, CRNATA absent de ffta.fr', async () => {
		// Pages enregistrées en décembre 2026 : « aujourd'hui » fixé à cette date.
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-07T08:00:00Z'));
		await upload([['p1.html', fixture('ffta-page1.html')]]);
		state.store.data.set(
			'nouvelle_aquitaine_events.json',
			JSON.stringify({
				tir18m: [
					{ href: 'c-merignac', title: 'Mérignac (33)', date: '- 12/12/2026 - 13/12/2026' },
					{ href: 'c-pau', title: 'Pau (64)', date: '- 12/12/2026 - 13/12/2026' }
				]
			})
		);
		const data = await load();
		const merignac = data.items.find((i) => i.place === 'MÉRIGNAC');
		expect(merignac).toMatchObject({ crnataHref: 'c-merignac', status: 'crnata', dep: '33' });
		// Ruelle : mandat PDF sur ffta.fr, pas sur CRNATA.
		expect(data.items.find((i) => i.place === 'RUELLE SUR TOUVRE')?.status).toBe('ffta');
		expect(data.crnataOnly.map((e) => e.place)).toEqual(['Pau (64)']);
		expect(new URL(data.openUrl).searchParams.getAll('dep[]')).toHaveLength(12);
	});

	it('rapprochement manuel : lier puis délier un mandat CRNATA mal orthographié', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-07T08:00:00Z'));
		await upload([['p2.html', fixture('ffta-page2.html')]]);
		const href = 'c-montpon';
		state.store.data.set(
			'nouvelle_aquitaine_events.json',
			JSON.stringify({
				tir18m: [{ href, title: 'Montpon Ménestrol (24)', date: '- 10/01/2027' }]
			})
		);
		let data = await load();
		const only = data.crnataOnly.find((e) => e.href === href);
		expect(only.candidates[0].label).toContain('MONTPON MENESTEROL');

		const form = (fields) => {
			const f = new FormData();
			for (const [k, v] of Object.entries(fields)) f.set(k, v);
			return { request: new Request('https://test.local', { method: 'POST', body: f }) };
		};
		expect(await actions.link(form({ href, id: only.candidates[0].id }))).toEqual({ linked: true });
		data = await load();
		expect(data.crnataOnly).toEqual([]);
		const item = data.items.find((i) => i.id === only.candidates[0].id);
		expect(item).toMatchObject({ crnataHref: href, manualLink: true, dep: '24', status: 'crnata' });

		await actions.unlink(form({ href }));
		expect((await load()).crnataOnly.map((e) => e.href)).toEqual([href]);
		expect((await actions.link(form({ href: 'inconnu', id: '1' }))).status).toBe(400);
	});
});
