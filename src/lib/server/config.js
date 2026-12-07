import { BLOBS_STORE_NAME, EMAIL_MODE } from '$app/env/private';
import { resolveRuntimeConfig } from '#lib/shared/runtimeConfig.js';

// Contexte Netlify figé au moment du build (voir vite.config.js) : il n'est pas
// disponible à l'exécution, et une preview ne doit jamais se croire en production.
export const config = resolveRuntimeConfig({
	context: import.meta.env.NETLIFY_CONTEXT,
	// Preview « /preview » : store de la copie, figé au build.
	storeName: import.meta.env.NOTIFARC_PREVIEW_STORE || BLOBS_STORE_NAME,
	emailMode: EMAIL_MODE
});

export const PROD_URL = 'https://www.notif-arc.fr';

/**
 * Adresse du site à utiliser dans les liens des emails : le site de production en prod,
 * le site courant ailleurs (preview, local), pour tester les parcours sans toucher à la prod.
 * @param {URL} url URL de la requête en cours
 * @param {string} [prodBase] adresse de prod configurée (APP_BASE_URL)
 */
export function siteUrl(url, prodBase = PROD_URL) {
	return config.isProduction ? prodBase || url.origin : url.origin;
}
