import { describe, expect, it } from 'vitest';
import { safeRedirectTarget } from './redirect.js';

describe('safeRedirectTarget', () => {
	it('accepte les liens crnata.fr', () => {
		const url = 'https://www.crnata.fr/evenements/le-bouscat-33-6/';
		expect(safeRedirectTarget(url)).toBe(url);
		expect(safeRedirectTarget('https://crnata.fr/evenements/')).toBe(
			'https://crnata.fr/evenements/'
		);
	});

	it('refuse les autres domaines et protocoles', () => {
		for (const to of [
			'https://exemple.com/',
			'https://www.crnata.fr.exemple.com/',
			'https://exemple.com/?u=https://www.crnata.fr/',
			'javascript:alert(1)',
			'data:text/html,x',
			'//exemple.com',
			'/evenements/',
			'',
			null
		]) {
			expect(safeRedirectTarget(to)).toBeNull();
		}
	});
});
