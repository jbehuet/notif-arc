import { env } from '$env/dynamic/private';
import { SECRET_KEY } from '$env/static/private';
import { createSession, verifySession, verifyPassword, safeEqual } from '$lib/shared/adminAuth.js';

// Variables Netlify (interface, lues à l'exécution) :
// ADMIN_EMAIL, ADMIN_PASSWORD_HASH (généré avec `npm run admin:password`).
function settings() {
	return {
		email: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
		passwordHash: (env.ADMIN_PASSWORD_HASH || '').trim(),
		secret: SECRET_KEY
	};
}

export const isAdminConfigured = () => {
	const s = settings();
	return Boolean(s.email && s.passwordHash && s.secret);
};

/** @returns {string | null} valeur du cookie de session si les identifiants sont bons */
export function login(email, password) {
	const s = settings();
	if (!isAdminConfigured()) return null;
	// Le mot de passe est toujours vérifié (même si l'email est faux) pour un temps de réponse constant.
	const passwordOk = verifyPassword(password, s.passwordHash);
	const emailOk = safeEqual(
		String(email || '')
			.trim()
			.toLowerCase(),
		s.email
	);
	return passwordOk && emailOk ? createSession(s) : null;
}

/** @param {string | undefined} cookie */
export function adminFromCookie(cookie) {
	return verifySession(cookie, settings());
}
