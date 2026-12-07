import adapter from '@sveltejs/adapter-netlify';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import path from 'path';
import { buildTimeConfig } from './src/lib/shared/runtimeConfig.js';

const buildConfig = buildTimeConfig(process.env);

// Tests : valeurs factices pour les variables obligatoires de src/env.js (vérifiées au
// démarrage de Vite). Les tests remplacent de toute façon le module $app/env/private.
if (process.env.VITEST) {
	for (const name of [
		'NETLIFY_SITE_ID',
		'NETLIFY_AUTH_TOKEN',
		'RESEND_API_KEY',
		'RESEND_FROM',
		'SECRET_KEY',
		'APP_BASE_URL'
	])
		process.env[name] ??= 'test';
}

export default defineConfig({
	plugins: [
		// Configuration SvelteKit (dans svelte.config.js avant SvelteKit 3).
		sveltekit({
			// « publish » doit rester identique à celui de netlify.toml.
			adapter: adapter({ publish: 'build', nodeVersion: 'nodejs22.x' }),
			// La vérification d'origine des formulaires est faite dans src/hooks.server.js,
			// pour autoriser la désinscription en un clic depuis les clients mail (RFC 8058).
			csrf: {
				trustedOrigins: ['*']
			}
		})
	],
	// Contexte de déploiement Netlify (production, deploy-preview, branch-deploy), connu
	// seulement au build. Absent en local et en test : « dev ». Pour une preview « /preview »,
	// contexte hors prod et store de la copie des données (voir buildTimeConfig).
	define: {
		'import.meta.env.NETLIFY_CONTEXT': JSON.stringify(buildConfig.context),
		'import.meta.env.NOTIFARC_PREVIEW_STORE': JSON.stringify(buildConfig.previewStore)
	},
	resolve: {
		alias: {
			$styles: path.resolve('./src/styles')
		}
	},
	test: {
		include: ['src/**/*.test.js', 'netlify/tests/**/*.test.js'],
		environment: 'node'
	}
});
