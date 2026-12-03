// Authentification de l'administration : mot de passe haché (scrypt) et session signée.
// Fonctions pures (aucune dépendance à SvelteKit), partagées avec le script de hachage.
import crypto from 'node:crypto';

export const SESSION_COOKIE = 'notifarc_admin';
export const SESSION_DURATION_S = 7 * 24 * 60 * 60; // 7 jours

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 };

const b64 = (buf) => Buffer.from(buf).toString('base64url');

/**
 * Hache un mot de passe. Format : scrypt:N:r:p:sel:hachage (base64url).
 * @param {string} password
 */
export function hashPassword(password) {
	const salt = crypto.randomBytes(16);
	const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, {
		N: SCRYPT.N,
		r: SCRYPT.r,
		p: SCRYPT.p
	});
	return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, b64(salt), b64(hash)].join(':');
}

/**
 * @param {string} password
 * @param {string | undefined} stored hachage au format de hashPassword
 */
export function verifyPassword(password, stored) {
	const parts = String(stored || '').split(':');
	if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
	const [, N, r, p, salt, hash] = parts;
	try {
		const expected = Buffer.from(hash, 'base64url');
		const actual = crypto.scryptSync(
			String(password),
			Buffer.from(salt, 'base64url'),
			expected.length,
			{
				N: Number(N),
				r: Number(r),
				p: Number(p),
				maxmem: 64 * 1024 * 1024
			}
		);
		return crypto.timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}

/** Compare deux chaînes en temps constant. */
export function safeEqual(a, b) {
	const ha = crypto.createHash('sha256').update(String(a)).digest();
	const hb = crypto.createHash('sha256').update(String(b)).digest();
	return crypto.timingSafeEqual(ha, hb);
}

/**
 * Empreinte du mot de passe courant, incluse dans la session :
 * changer le mot de passe déconnecte toutes les sessions ouvertes.
 */
function passwordFingerprint(passwordHash) {
	return crypto.createHash('sha256').update(String(passwordHash)).digest('base64url').slice(0, 16);
}

function sign(payload, secret) {
	return crypto
		.createHmac('sha256', String(secret))
		.update(`admin-session:${payload}`)
		.digest('base64url');
}

/**
 * @param {{ email: string, secret: string, passwordHash: string, now?: number }} options
 * @returns {string} valeur du cookie de session
 */
export function createSession({ email, secret, passwordHash, now = Date.now() }) {
	const payload = b64(
		JSON.stringify({
			email,
			exp: Math.floor(now / 1000) + SESSION_DURATION_S,
			pwd: passwordFingerprint(passwordHash)
		})
	);
	return `${payload}.${sign(payload, secret)}`;
}

/**
 * @param {string | undefined} cookie
 * @param {{ email: string, secret: string, passwordHash: string, now?: number }} options
 * @returns {{ email: string } | null}
 */
export function verifySession(cookie, { email, secret, passwordHash, now = Date.now() }) {
	if (!cookie || !secret || !passwordHash) return null;
	const [payload, signature] = String(cookie).split('.');
	if (!payload || !signature || !safeEqual(signature, sign(payload, secret))) return null;
	try {
		const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
		if (typeof data.exp !== 'number' || data.exp * 1000 <= now) return null;
		if (data.pwd !== passwordFingerprint(passwordHash)) return null;
		if (!safeEqual(String(data.email).toLowerCase(), String(email).toLowerCase())) return null;
		return { email: data.email };
	} catch {
		return null;
	}
}
