import { describe, expect, it } from 'vitest';
import { sanitizeCategories } from './categories.js';

describe('sanitizeCategories', () => {
	it('garde les catégories connues', () => {
		expect(sanitizeCategories(['tir18m', 'nature'])).toEqual(['tir18m', 'nature']);
	});

	it('retire les valeurs inconnues et les doublons', () => {
		expect(sanitizeCategories(['tir18m', 'inconnue', 'tir18m', 42, null])).toEqual(['tir18m']);
	});

	it('renvoie un tableau vide pour une valeur qui n’est pas un tableau', () => {
		for (const v of ['tir18m', null, undefined, 42, { tir18m: true }]) {
			expect(sanitizeCategories(v)).toEqual([]);
		}
	});
});
