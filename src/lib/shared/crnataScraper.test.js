import { describe, expect, it } from 'vitest';
import { parseEventsPage, scrapePaginated } from './crnataScraper.js';

const page = (items, next) =>
	`<div class="em-taxonomy-events"><ul>${items
		.map(([href, title, date]) => `<li><a href="${href}">${title}</a>${date ?? ''}</li>`)
		.join('')}</ul></div>${next ? `<a class="next page-numbers" href="${next}">Suivant</a>` : ''}`;

describe('parseEventsPage', () => {
	it('lit lien, titre, date et page suivante', () => {
		const { events, next } = parseEventsPage(
			page(
				[
					['https://x/a/', 'Pau (64)', ' - 12/12/2026'],
					['https://x/b/', 'Dax (40)']
				],
				'/p/2/'
			)
		);
		expect(events).toEqual([
			{ href: 'https://x/a/', title: 'Pau (64)', date: '- 12/12/2026' },
			{ href: 'https://x/b/', title: 'Dax (40)', date: 'Date inconnue' }
		]);
		expect(next).toBe('/p/2/');
	});
});

describe('scrapePaginated', () => {
	it('suit la pagination et compte les pages', async () => {
		const pages = { '/c/': page([['a', 'A', ' 1']], '/c/2/'), '/c/2/': page([['b', 'B', ' 2']]) };
		const fetchImpl = async (url) => new Response(pages[url.replace('https://www.crnata.fr', '')]);
		const { events, pages: n } = await scrapePaginated('/c/', { fetchImpl });
		expect(events.map((e) => e.href)).toEqual(['a', 'b']);
		expect(n).toBe(2);
	});

	it('erreur lisible si crnata.fr répond en erreur', async () => {
		const fetchImpl = async () => new Response('x', { status: 503 });
		await expect(scrapePaginated('/c/', { fetchImpl })).rejects.toThrow('crnata.fr a répondu 503');
	});

	it('s’arrête à l’heure limite', async () => {
		const fetchImpl = async () => new Response(page([['a', 'A', ' 1']], '/c/2/'));
		await expect(scrapePaginated('/c/', { fetchImpl, deadline: Date.now() - 1 })).rejects.toThrow(
			'crnata.fr trop lent'
		);
	});
});
