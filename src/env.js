// Variables d'environnement (SvelteKit 3), toutes privées : importées depuis
// « $app/env/private », jamais envoyées au navigateur. Valeurs dans l'interface Netlify
// (ou .env.local en local).
import { defineEnvVars } from '@sveltejs/kit/env';

// Lues au build et figées dans le code (comme $env/static/private avant SvelteKit 3).
// Obligatoires : le build échoue s'il en manque une (comme avant).
const atBuild = { static: true };
// Facultatives : absentes = valeur par défaut du code.
const optional = { schema: (/** @type {string | undefined} */ value) => value };

export const variables = defineEnvVars({
	NETLIFY_SITE_ID: { ...atBuild, description: 'Site Netlify (Netlify Blobs)' },
	NETLIFY_AUTH_TOKEN: { ...atBuild, description: 'Jeton Netlify (Netlify Blobs)' },
	RESEND_API_KEY: { ...atBuild, description: 'Clé API Resend' },
	RESEND_FROM: { ...atBuild, description: 'Expéditeur des emails' },
	SECRET_KEY: { ...atBuild, description: 'Signature des liens et de la session admin' },
	APP_BASE_URL: { ...atBuild, description: 'Adresse du site de production' },

	// Lues à l'exécution.
	ADMIN_EMAIL: { ...optional, description: 'Email de connexion à l’administration' },
	ADMIN_PASSWORD_HASH: {
		...optional,
		description: 'Mot de passe admin haché (npm run admin:password)'
	},
	BLOBS_STORE_NAME: {
		...optional,
		description: 'Store Netlify Blobs (hors production : store de test)'
	},
	EMAIL_MODE: { ...optional, description: 'Mode d’envoi des emails (« log » : rien n’est envoyé)' }
});
