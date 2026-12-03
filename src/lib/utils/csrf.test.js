import { describe, expect, it } from 'vitest';
import { isForbiddenCrossSiteForm } from './csrf.js';

const ORIGIN = 'https://www.notif-arc.fr';

function req(path, { method = 'POST', type = 'application/x-www-form-urlencoded', origin } = {}) {
	const headers = new Headers();
	if (type) headers.set('content-type', type);
	if (origin) headers.set('origin', origin);
	const url = new URL(path, ORIGIN);
	return [new Request(url, { method, headers }), url];
}

describe('isForbiddenCrossSiteForm', () => {
	it('autorise un formulaire envoyé depuis le site', () => {
		expect(isForbiddenCrossSiteForm(...req('/preferences', { origin: ORIGIN }))).toBe(false);
	});

	it('refuse un formulaire venant d’un autre site ou sans origine', () => {
		expect(
			isForbiddenCrossSiteForm(...req('/preferences', { origin: 'https://exemple.com' }))
		).toBe(true);
		expect(isForbiddenCrossSiteForm(...req('/preferences'))).toBe(true);
	});

	it('autorise la désinscription en un clic sans origine (RFC 8058)', () => {
		expect(isForbiddenCrossSiteForm(...req('/unsubscribe?t=abc'))).toBe(false);
	});

	it('ne touche pas aux requêtes JSON ni aux GET', () => {
		expect(isForbiddenCrossSiteForm(...req('/api/subscribe', { type: 'application/json' }))).toBe(
			false
		);
		expect(isForbiddenCrossSiteForm(...req('/preferences', { method: 'GET', type: null }))).toBe(
			false
		);
	});

	it('n’autorise que le POST sur /unsubscribe', () => {
		expect(isForbiddenCrossSiteForm(...req('/unsubscribe?t=abc', { method: 'DELETE' }))).toBe(true);
	});
});
