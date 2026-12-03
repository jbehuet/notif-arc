import { describe, expect, it } from 'vitest';
import {
	SESSION_DURATION_S,
	createSession,
	hashPassword,
	verifyPassword,
	verifySession
} from './adminAuth.js';

const passwordHash = hashPassword('un-mot-de-passe-solide');
const opts = { email: 'admin@exemple.fr', secret: 'secret', passwordHash };

describe('mot de passe', () => {
	it('vérifie le bon mot de passe et refuse les autres', () => {
		expect(passwordHash).toMatch(/^scrypt:16384:8:1:/);
		expect(verifyPassword('un-mot-de-passe-solide', passwordHash)).toBe(true);
		expect(verifyPassword('un-mot-de-passe-solidE', passwordHash)).toBe(false);
		expect(verifyPassword('', passwordHash)).toBe(false);
	});

	it('refuse un hachage absent ou mal formé', () => {
		for (const stored of [undefined, '', 'abc', 'scrypt:1:2', 'bcrypt:a:b:c:d:e']) {
			expect(verifyPassword('x', stored)).toBe(false);
		}
	});

	it('produit un sel différent à chaque fois', () => {
		expect(hashPassword('x')).not.toBe(hashPassword('x'));
	});
});

describe('session', () => {
	it('une session valide est reconnue', () => {
		const cookie = createSession(opts);
		expect(verifySession(cookie, opts)).toEqual({ email: 'admin@exemple.fr' });
	});

	it('expire au bout de 7 jours', () => {
		const now = Date.now();
		const cookie = createSession({ ...opts, now });
		expect(
			verifySession(cookie, { ...opts, now: now + (SESSION_DURATION_S - 60) * 1000 })
		).not.toBeNull();
		expect(
			verifySession(cookie, { ...opts, now: now + (SESSION_DURATION_S + 1) * 1000 })
		).toBeNull();
	});

	it('refuse une session modifiée ou signée avec une autre clé', () => {
		const cookie = createSession(opts);
		const [payload, sig] = cookie.split('.');
		const forged = Buffer.from(
			JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url')), exp: 9999999999 })
		).toString('base64url');
		expect(verifySession(`${forged}.${sig}`, opts)).toBeNull();
		expect(verifySession(createSession({ ...opts, secret: 'autre' }), opts)).toBeNull();
		expect(verifySession('n.importe.quoi', opts)).toBeNull();
		expect(verifySession(undefined, opts)).toBeNull();
	});

	it('changer le mot de passe déconnecte les sessions ouvertes', () => {
		const cookie = createSession(opts);
		expect(verifySession(cookie, { ...opts, passwordHash: hashPassword('nouveau') })).toBeNull();
	});

	it('changer l’email admin déconnecte les sessions ouvertes', () => {
		const cookie = createSession(opts);
		expect(verifySession(cookie, { ...opts, email: 'autre@exemple.fr' })).toBeNull();
	});
});
