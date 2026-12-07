import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, SESSION_COOKIE, verifySession } from '#lib/shared/adminAuth.js';

const env = vi.hoisted(() => ({}));
vi.mock('$app/env/private', () => ({
	get ADMIN_EMAIL() {
		return env.ADMIN_EMAIL;
	},
	get ADMIN_PASSWORD_HASH() {
		return env.ADMIN_PASSWORD_HASH;
	},
	SECRET_KEY: 'test-secret',
	BLOBS_STORE_NAME: undefined,
	EMAIL_MODE: undefined
}));

const { actions, load } = await import('./+page.server.js');

const PASSWORD = 'un-mot-de-passe-solide';
const HASH = hashPassword(PASSWORD);

function cookiesJar() {
	const jar = {};
	return {
		jar,
		set: (name, value, opts) => (jar[name] = { value, opts }),
		get: (n) => jar[n]?.value
	};
}

async function submit(email, password, next = '') {
	const url = new URL(`https://www.notif-arc.fr/admin/login${next ? `?next=${next}` : ''}`);
	const request = new Request(url, {
		method: 'POST',
		body: new URLSearchParams({ email, password })
	});
	const cookies = cookiesJar();
	try {
		const result = await actions.default({ request, cookies, url });
		return { result, cookies };
	} catch (e) {
		return { redirect: e, cookies };
	}
}

describe('/admin/login', () => {
	beforeEach(() => {
		env.ADMIN_EMAIL = 'admin@exemple.fr';
		env.ADMIN_PASSWORD_HASH = HASH;
	});

	it('bons identifiants : cookie de session sécurisé et redirection', async () => {
		const { redirect, cookies } = await submit('Admin@Exemple.fr', PASSWORD);
		expect(redirect).toMatchObject({ status: 303, location: '/admin/subscribers' });

		const { value, opts } = cookies.jar[SESSION_COOKIE];
		expect(opts).toMatchObject({ httpOnly: true, secure: true, sameSite: 'strict', path: '/' });
		expect(
			verifySession(value, { email: 'admin@exemple.fr', secret: 'test-secret', passwordHash: HASH })
		).not.toBeNull();
	});

	it('mauvais mot de passe ou mauvais email : refus, aucun cookie', async () => {
		for (const [email, password] of [
			['admin@exemple.fr', 'faux'],
			['autre@exemple.fr', PASSWORD]
		]) {
			const { result, cookies } = await submit(email, password);
			expect(result.status).toBe(400);
			expect(cookies.jar[SESSION_COOKIE]).toBeUndefined();
		}
	});

	it('redirige vers la page demandée, uniquement dans l’admin', async () => {
		expect((await submit('admin@exemple.fr', PASSWORD, '/admin/events')).redirect.location).toBe(
			'/admin/events'
		);
		for (const next of ['https://exemple.com', '//exemple.com', '/api/events', '/admin/login']) {
			expect(
				(await submit('admin@exemple.fr', PASSWORD, encodeURIComponent(next))).redirect.location
			).toBe('/admin/subscribers');
		}
	});

	it('admin non configuré : connexion impossible', async () => {
		env.ADMIN_PASSWORD_HASH = '';
		expect(load({ locals: {}, url: new URL('https://x/admin/login') })).toEqual({
			configured: false
		});
		const { result } = await submit('admin@exemple.fr', PASSWORD);
		expect(result.status).toBe(400);
	});
});
