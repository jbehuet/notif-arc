import { describe, expect, it } from 'vitest';
import {
	firstCategoryWithEvents,
	formatEvent,
	formatEvents,
	parseDates,
	parsePlace
} from './eventFormat.js';

describe('parsePlace', () => {
	it('sépare ville et département', () => {
		expect(parsePlace('Le Bouscat (33)')).toEqual({ city: 'Le Bouscat', dep: '33' });
		expect(parsePlace('St Médard en Jalles (33)')).toEqual({
			city: 'St Médard en Jalles',
			dep: '33'
		});
		expect(parsePlace('Ajaccio (2a)')).toEqual({ city: 'Ajaccio', dep: '2A' });
	});

	it('garde le titre tel quel sans département', () => {
		expect(parsePlace('Championnat régional')).toEqual({ city: 'Championnat régional', dep: '' });
	});
});

describe('parseDates', () => {
	it('un week-end dans le mois', () => {
		expect(parseDates('- 05/12/2026 - 06/12/2026')).toMatchObject({ days: '05–06', month: 'déc.' });
	});

	it('un seul jour', () => {
		expect(parseDates('- 13/12/2026 - Toute la journée')).toMatchObject({
			days: '13',
			month: 'déc.'
		});
	});

	it('à cheval sur deux mois', () => {
		expect(parseDates('30/11/2026 - 01/12/2026')).toMatchObject({
			days: '30–01',
			month: 'nov.–déc.'
		});
	});

	it('date illisible', () => {
		expect(parseDates('Date inconnue')).toBeNull();
	});
});

describe('formatEvents', () => {
	it('trie par date de début et garde le texte brut si la date est illisible', () => {
		const list = formatEvents([
			{ href: 'b', title: 'B (33)', date: '- 12/12/2026 - 13/12/2026' },
			{ href: 'x', title: 'X (40)', date: 'Date inconnue' },
			{ href: 'a', title: 'A (79)', date: '- 05/12/2026 - 06/12/2026' }
		]);
		expect(list.map((e) => e.href)).toEqual(['a', 'b', 'x']);
		expect(list[2]).toMatchObject({ city: 'X', days: '', rawDate: 'Date inconnue' });
	});

	it('accepte une liste absente', () => {
		expect(formatEvents(undefined)).toEqual([]);
	});

	it('formatEvent conserve le lien', () => {
		expect(formatEvent({ href: 'h', title: 'A (33)', date: '01/01/2027' }).href).toBe('h');
	});
});

describe('firstCategoryWithEvents', () => {
	const cats = [{ slug: 'tir18m' }, { slug: 'tae_50_70' }, { slug: 'nature' }];

	it('ouvre la première discipline qui a des mandats', () => {
		expect(firstCategoryWithEvents(cats, { tir18m: [1], nature: [1] })).toBe('tir18m');
		expect(firstCategoryWithEvents(cats, { tir18m: [], tae_50_70: [], nature: [1] })).toBe(
			'nature'
		);
	});

	it('aucune si tout est vide', () => {
		expect(firstCategoryWithEvents(cats, {})).toBeNull();
	});
});
