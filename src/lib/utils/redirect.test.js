import { describe, expect, it } from 'vitest';
import { safeRedirectTarget } from './redirect.js';

describe('safeRedirectTarget', () => {
	it('accepte les domaines autorisés et leurs sous-domaines', () => {
		for (const url of [
			'https://www.crnata.fr/evenements/le-bouscat-33-6/',
			'https://crnata.fr/evenements/',
			'https://www.ffta.fr/competitions',
			'https://extranet.ffta.fr/medias/documents_epreuves/abc.pdf'
		]) {
			expect(safeRedirectTarget(url)).toBe(url);
		}
	});

	it('refuse les autres domaines et protocoles', () => {
		for (const to of [
			'https://exemple.com/',
			'https://www.crnata.fr.exemple.com/',
			'https://faux-crnata.fr/',
			'https://ffta.fr.exemple.com/',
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

	it('accepte une liste de domaines personnalisée (nouvelle ligue)', () => {
		const domains = ['crnata.fr', 'tiralarc-grand-est.fr'];
		expect(safeRedirectTarget('https://tiralarc-grand-est.fr/mandat.pdf', domains)).toBe(
			'https://tiralarc-grand-est.fr/mandat.pdf'
		);
		expect(safeRedirectTarget('https://www.ffta.fr/', domains)).toBeNull();
	});
});
