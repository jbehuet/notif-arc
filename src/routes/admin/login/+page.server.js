import { fail, redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, SESSION_DURATION_S } from '#lib/shared/adminAuth.js';
import { isAdminConfigured, login } from '#lib/server/adminAuth.js';

/** N'accepte que des chemins internes à l'admin comme destination après connexion. */
function safeNext(next) {
	return typeof next === 'string' && /^\/admin(\/[\w/-]*)?$/.test(next) && next !== '/admin/login'
		? next
		: '/admin/subscribers';
}

export const load = ({ locals, url }) => {
	if (locals.admin) redirect(303, safeNext(url.searchParams.get('next')));
	return { configured: isAdminConfigured() };
};

export const actions = {
	default: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const email = String(form.get('email') || '');
		const session = login(email, String(form.get('password') || ''));

		if (!session) {
			// Ralentit les essais de mots de passe à la chaîne.
			await new Promise((r) => setTimeout(r, 750));
			return fail(400, { email, error: true });
		}

		cookies.set(SESSION_COOKIE, session, {
			path: '/',
			httpOnly: true,
			secure: url.protocol === 'https:',
			sameSite: 'strict',
			maxAge: SESSION_DURATION_S
		});
		redirect(303, safeNext(url.searchParams.get('next')));
	}
};
