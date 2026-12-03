import { json, text } from '@sveltejs/kit';
import { isForbiddenCrossSiteForm } from '$lib/utils/csrf.js';
import { adminAccess } from '$lib/utils/adminGuard.js';
import { adminFromCookie } from '$lib/server/adminAuth.js';
import { SESSION_COOKIE } from '$lib/shared/adminAuth.js';

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
	if (isForbiddenCrossSiteForm(event.request, event.url)) {
		return text(`Cross-site ${event.request.method} form submissions are forbidden`, {
			status: 403
		});
	}

	event.locals.admin = adminFromCookie(event.cookies.get(SESSION_COOKIE));

	const access = adminAccess(event.url.pathname, Boolean(event.locals.admin));
	if (access === 'unauthorized') {
		return json({ message: 'Non autorisé' }, { status: 401 });
	}
	if (access === 'login') {
		return new Response(null, {
			status: 303,
			headers: { location: `/admin/login?next=${encodeURIComponent(event.url.pathname)}` }
		});
	}

	return resolve(event);
}
