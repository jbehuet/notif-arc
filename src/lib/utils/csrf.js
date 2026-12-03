// Équivalent de la vérification d'origine intégrée à SvelteKit (désactivée dans
// svelte.config.js), avec une seule exception : le POST de désinscription.
// Les clients mail (Gmail, Outlook…) l'envoient depuis leurs serveurs, sans en-tête
// Origin (RFC 8058) ; l'action reste protégée par le token de l'abonné.

const FORM_CONTENT_TYPES = [
	'application/x-www-form-urlencoded',
	'multipart/form-data',
	'text/plain'
];

const UNSAFE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/** Chemins acceptant un POST de formulaire venant d'une autre origine. */
export const CROSS_SITE_FORM_ALLOWED_PATHS = ['/unsubscribe'];

/**
 * @param {Request} request
 * @param {URL} url
 * @returns {boolean} true si la requête doit être refusée
 */
export function isForbiddenCrossSiteForm(request, url) {
	if (!UNSAFE_METHODS.includes(request.method)) return false;

	const type = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
	if (!FORM_CONTENT_TYPES.includes(type)) return false;

	if (request.headers.get('origin') === url.origin) return false;

	return !(request.method === 'POST' && CROSS_SITE_FORM_ALLOWED_PATHS.includes(url.pathname));
}
