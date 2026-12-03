import adapter from '@sveltejs/adapter-netlify';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		adapter: adapter(),
		// La vérification d'origine des formulaires est faite dans src/hooks.server.js,
		// pour autoriser la désinscription en un clic depuis les clients mail (RFC 8058).
		csrf: {
			trustedOrigins: ['*']
		}
	}
};

export default config;
