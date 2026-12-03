import { describe, expect, it } from 'vitest';
import {
	departmentsLabel,
	filterByDepartments,
	matchesDepartments,
	sanitizeDepartments
} from './departments.js';

const ev = (title) => ({ href: `https://www.crnata.fr/evenements/${title}/`, title });

describe('filtre par département', () => {
	it('codes valides, sans doublon, dans l’ordre de la liste', () => {
		expect(sanitizeDepartments(['33', '24', '33', '75', 'x', 33])).toEqual(['24', '33']);
		expect(sanitizeDepartments(undefined)).toEqual([]);
		expect(sanitizeDepartments('33')).toEqual([]);
	});

	it('aucun département choisi = tous ; département illisible = toujours envoyé', () => {
		expect(matchesDepartments(ev('Mérignac (33)'), [])).toBe(true);
		expect(matchesDepartments(ev('Mérignac (33)'), ['33'])).toBe(true);
		expect(matchesDepartments(ev('Asius (79)'), ['33'])).toBe(false);
		expect(matchesDepartments(ev('Championnat régional'), ['33'])).toBe(true);
	});

	it('filtre des mandats par discipline et libellé', () => {
		expect(
			filterByDepartments({ tir18m: [ev('A (33)'), ev('B (40)')], nature: [ev('C (40)')] }, ['33'])
		).toEqual({ tir18m: [ev('A (33)')], nature: [] });
		expect(departmentsLabel(['33', '24'])).toBe('Dordogne (24), Gironde (33)');
		expect(departmentsLabel([])).toBe('');
	});
});
