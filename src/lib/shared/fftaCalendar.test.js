import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
	FFTA_DEPARTMENTS,
	fetchFftaCalendar,
	fftaCategory,
	fftaUrl,
	findCrnataMandate,
	mandateStatus,
	normalizePlace,
	parseFftaDates,
	parseFftaPage
} from './fftaCalendar.js';

// Extraits de pages ffta.fr (décembre 2026), contacts des clubs retirés.
const page1 = readFileSync(new URL('../testing/fixtures/ffta-page1.html', import.meta.url), 'utf8');
const page2 = readFileSync(new URL('../testing/fixtures/ffta-page2.html', import.meta.url), 'utf8');

describe('parseFftaDates', () => {
	it('lit les formats de la liste ffta.fr', () => {
		expect(parseFftaDates('Le 12 décembre 2026')).toEqual({
			start: '2026-12-12',
			end: '2026-12-12'
		});
		expect(parseFftaDates('Du 12 au 13 décembre 2026')).toEqual({
			start: '2026-12-12',
			end: '2026-12-13'
		});
		expect(parseFftaDates('Du 30 novembre au 01 décembre 2026')).toEqual({
			start: '2026-11-30',
			end: '2026-12-01'
		});
		expect(parseFftaDates('Du 30 décembre 2026 au 02 janvier 2027')).toEqual({
			start: '2026-12-30',
			end: '2027-01-02'
		});
		expect(parseFftaDates('date à venir')).toBeNull();
	});
});

describe('parseFftaPage', () => {
	it('lit les compétitions, le mandat et la page suivante', () => {
		const { items, hasNext } = parseFftaPage(page1);
		expect(hasNext).toBe(true);
		expect(items).toHaveLength(6);
		expect(items[0]).toMatchObject({
			id: '25561',
			url: 'https://www.ffta.fr/epreuve/25561',
			name: 'CONCOURS 18M DECEMBRE 2026',
			place: 'RUELLE SUR TOUVRE',
			dates: { start: '2026-12-11', end: '2026-12-12' },
			discipline: 'Tir à 18m',
			category: 'tir18m',
			type: 'Individuel',
			club: 'LES ARCHERS DE LA TOUVRE',
			cancelled: false
		});
		expect(items[0].mandateUrl).toMatch(/^https:\/\/extranet\.ffta\.fr\/.*\.pdf$/);
		// Loisirs : pas une discipline suivie, pas de mandat publié.
		expect(items[1]).toMatchObject({ category: null, mandateUrl: null, place: 'MARMANDE' });
		// Lien en « /index.php/epreuve/… » : même identifiant.
		expect(items.find((i) => i.id === '25606')?.url).toContain('/epreuve/25606');
	});

	it('repère une compétition annulée et retire le code postal du lieu', () => {
		const { items } = parseFftaPage(page2);
		expect(items.find((i) => i.place === 'LA ROCHELLE')?.cancelled).toBe(true);
		expect(items.find((i) => i.name === '3D INDOOR')?.place).toBe('ARSAC');
	});

	it('retire un code postal placé après la ville', () => {
		const html = page1.replace('à RUELLE SUR TOUVRE</div>', 'à BRIVE LA GAILLARDE 19100</div>');
		expect(parseFftaPage(html).items[0].place).toBe('BRIVE LA GAILLARDE');
	});

	it('refuse une page qui n’est pas la liste (protection anti-robot…)', () => {
		expect(() => parseFftaPage('<html><body>Just a moment...</body></html>')).toThrow(
			'page ffta.fr inattendue'
		);
	});
});

describe('rapprochement avec les mandats CRNATA', () => {
	it('normalise les lieux', () => {
		expect(normalizePlace('St Médard-en-Jalles')).toBe('SAINT MEDARD EN JALLES');
		expect(fftaCategory('Para-tir à l’arc à 18m')).toBe('tir18m');
		expect(fftaCategory('Tir 3d')).toBe('tir3d');
	});

	it('trouve le mandat par discipline, date et lieu', () => {
		const crnata = {
			tir18m: [
				{ href: 'c1', title: 'Mérignac (33)', date: '- 12/12/2026 - 13/12/2026' },
				{ href: 'c2', title: 'St Médard en Jalles (33)', date: '- 19/12/2026 - 20/12/2026' }
			]
		};
		const item = (place, start, category = 'tir18m') => ({ place, category, dates: { start } });
		expect(findCrnataMandate(item('MÉRIGNAC', '2026-12-12'), crnata)).toBe('c1');
		expect(findCrnataMandate(item('SAINT MEDARD EN JALLES', '2026-12-19'), crnata)).toBe('c2');
		expect(findCrnataMandate(item('MÉRIGNAC', '2026-12-13'), crnata)).toBeNull();
		expect(findCrnataMandate(item('MÉRIGNAC', '2026-12-12', 'nature'), crnata)).toBeNull();
	});

	it('donne un statut', () => {
		expect(mandateStatus({ cancelled: true }, 'c1')).toBe('cancelled');
		expect(mandateStatus({}, 'c1')).toBe('crnata');
		expect(mandateStatus({ mandateUrl: 'x.pdf' }, null)).toBe('ffta');
		expect(mandateStatus({}, null)).toBe('waiting');
	});
});

describe('fetchFftaCalendar', () => {
	it('lit chaque département, suit les pages et garde les erreurs à part', async () => {
		const urls = [];
		const lastPage = page2.replace(/<nav class="pager"[\s\S]*<\/nav>/, '');
		const fetchImpl = async (url) => {
			urls.push(url);
			const u = new URL(url);
			const dep = u.searchParams.get('dep[]');
			if (dep === '34') return new Response('panne', { status: 503 });
			if (dep === '16') return new Response(u.searchParams.get('page') === '0' ? page1 : lastPage);
			return new Response('<div class="view-competitions"></div>');
		};
		const now = Date.UTC(2026, 11, 7);
		const { items, errors, pages, read } = await fetchFftaCalendar({
			fetchImpl,
			now,
			sleep: async () => {}
		});
		expect(read).toHaveLength(11);
		expect(errors).toEqual({ 33: 'ffta.fr a répondu 503' });
		expect(items).toHaveLength(11);
		expect(items.every((i) => i.dep === '16')).toBe(true);
		expect(items[0].dates.start <= items.at(-1).dates.start).toBe(true);
		expect(pages).toBe(1 + 1 + (Object.keys(FFTA_DEPARTMENTS).length - 2));
		expect(urls[0]).toContain('start=2026-12-07');
		expect(urls[0]).toContain('end=2027-12-07');
	});

	it('réessaie une fois après un refus, lit d’abord les départements demandés', async () => {
		const calls = [];
		const pauses = [];
		const fetchImpl = async (url) => {
			const dep = new URL(url).searchParams.get('dep[]');
			calls.push(dep);
			// Premier appel refusé (rafale), le suivant accepté.
			if (calls.length === 1) return new Response('', { status: 403 });
			return new Response('<div class="view-competitions"></div>');
		};
		const { errors, read } = await fetchFftaCalendar({
			fetchImpl,
			order: ['87', '33'],
			sleep: async (ms) => pauses.push(ms)
		});
		expect(errors).toEqual({});
		expect(read.slice(0, 2)).toEqual(['87', '33']);
		expect(calls.slice(0, 3)).toEqual(['88', '88', '34']);
		expect(pauses.slice(0, 2)).toEqual([2500, 800]);
	});

	it('s’arrête à l’heure limite et signale les départements non lus', async () => {
		const fetchImpl = async () => new Response('<div class="view-competitions"></div>');
		let t = 0;
		const { errors, read } = await fetchFftaCalendar({
			fetchImpl,
			deadline: Date.now() + 1000,
			sleep: async () => {
				if (++t === 3) await new Promise((r) => setTimeout(r, 1100));
			}
		});
		expect(read).toHaveLength(3);
		expect(Object.values(errors)).toEqual(Array(9).fill('temps écoulé'));
	});

	it('construit l’adresse de la liste', () => {
		const url = new URL(fftaUrl({ dep: 34, start: '2026-12-07', end: '2027-12-07', page: 2 }));
		expect(url.searchParams.get('dep[]')).toBe('34');
		expect(url.searchParams.get('page')).toBe('2');
	});
});
