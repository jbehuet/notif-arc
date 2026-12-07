import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '#lib/testing/memoryStore.js';
import { verifyCrnata } from './verifyCrnata.js';

const listing = (items) =>
	`<div class="em-taxonomy-events"><ul>${items
		.map(([href, date]) => `<li><a href="${href}">Lieu (33)</a>${date}</li>`)
		.join('')}</ul></div>`;

describe('verifyCrnata', () => {
	it('compare avec les mandats connus, sans rien écrire', async () => {
		const known = {
			tir18m: [{ href: 'old', title: 'Lieu (33)', date: '- 12/12/2099' }],
			nature: [{ href: 'n1', title: 'Lieu (33)', date: '- 12/12/2099' }]
		};
		const store = createMemoryStore({ 'nouvelle_aquitaine_events.json': known });
		const before = JSON.stringify([...store.data]);
		const fetchImpl = async (url) => {
			if (url.includes('tir-a-18m'))
				return new Response(
					listing([
						['old', ' - 12/12/2099'],
						['new', ' - 13/12/2099']
					])
				);
			if (url.includes('tir_3d')) return new Response('panne', { status: 500 });
			if (url.includes('tae')) return new Response(listing([['t', '']]));
			return new Response(listing([]));
		};
		const report = await verifyCrnata({ store, fetchImpl });
		const by = Object.fromEntries(report.results.map((r) => [r.slug, r]));

		expect(by.tir18m).toMatchObject({ ok: true, count: 2, newCount: 1, pages: 1 });
		expect(by.tir18m.newEvents).toEqual([
			{ title: 'Lieu (33)', date: '- 13/12/2099', href: 'new' }
		]);
		expect(by.tir3d).toMatchObject({ ok: false, message: 'crnata.fr a répondu 500' });
		// liste vide alors qu'un mandat à venir était connu : suspect
		expect(by.nature.ok).toBe(false);
		expect(by.nature.message).toContain('aucun mandat trouvé');
		// mandat sans date : signalé
		expect(by.tae_50_70.noDate).toBe(1);
		expect(report.ok).toBe(false);
		expect(JSON.stringify([...store.data])).toBe(before);
	});
});
