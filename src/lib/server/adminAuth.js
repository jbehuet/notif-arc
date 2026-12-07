import { ADMIN_EMAIL, ADMIN_PASSWORD_HASH, SECRET_KEY } from '$app/env/private';
import { createSession, verifySession, verifyPassword, safeEqual } from '#lib/shared/adminAuth.js';

// Variables Netlify (interface, lues à l'exécution) :
// ADMIN_EMAIL, ADMIN_PASSWORD_HASH (généré avec `npm run admin:password`).
function settings() {
	return {
		email: (ADMIN_EMAIL || '').trim().toLowerCase(),
		passwordHash: (ADMIN_PASSWORD_HASH || '').trim(),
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
