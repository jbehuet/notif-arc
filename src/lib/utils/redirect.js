const ALLOWED_HOSTS = new Set(['crnata.fr', 'www.crnata.fr']);

/**
 * Renvoie l'URL de destination si elle pointe vers crnata.fr, sinon null.
 * @param {string | null | undefined} to
 * @returns {string | null}
 */
export function safeRedirectTarget(to) {
	if (!to) return null;
	let url;
	try {
		url = new URL(to);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	if (!ALLOWED_HOSTS.has(url.hostname)) return null;
	return url.href;
}
