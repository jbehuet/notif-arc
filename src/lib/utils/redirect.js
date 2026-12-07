import { REDIRECT_DOMAINS } from '#lib/shared/redirectDomains.js';

/**
 * @param {string} hostname
 * @param {string[]} domains
 */
function isAllowedHost(hostname, domains) {
	const host = hostname.toLowerCase();
	return domains.some((d) => host === d || host.endsWith('.' + d));
}

/**
 * Renvoie l'URL de destination si elle pointe vers un domaine autorisé, sinon null.
 * @param {string | null | undefined} to
 * @param {string[]} [domains]
 * @returns {string | null}
 */
export function safeRedirectTarget(to, domains = REDIRECT_DOMAINS) {
	if (!to) return null;
	let url;
	try {
		url = new URL(to);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	if (!isAllowedHost(url.hostname, domains)) return null;
	return url.href;
}
