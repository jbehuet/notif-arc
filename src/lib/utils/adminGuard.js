// Routes réservées à l'administration.
const PUBLIC_ADMIN_PATHS = ['/admin/login'];
const ADMIN_API_PREFIXES = ['/api/subscribers', '/api/events'];

const matches = (pathname, prefix) => pathname === prefix || pathname.startsWith(prefix + '/');

/**
 * @param {string} pathname
 * @param {boolean} isAdmin session admin valide
 * @returns {'ok' | 'login' | 'unauthorized'}
 */
export function adminAccess(pathname, isAdmin) {
	if (isAdmin) return 'ok';
	if (ADMIN_API_PREFIXES.some((p) => matches(pathname, p))) return 'unauthorized';
	if (matches(pathname, '/admin') && !PUBLIC_ADMIN_PATHS.some((p) => matches(pathname, p))) {
		return 'login';
	}
	return 'ok';
}
