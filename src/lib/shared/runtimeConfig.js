// Configuration selon l'environnement (production, preview Netlify, local).
// Partagé entre SvelteKit et les fonctions Netlify.

export const PROD_STORE = 'notif-arc';
export const STAGING_STORE = 'notif-arc-staging';

/**
 * Règles :
 * - production : store et mode d'envoi configurables (par défaut : store de prod, envoi réel) ;
 * - tout autre contexte (deploy-preview, branch-deploy, local, tests) : jamais le store de prod,
 *   et les emails sont seulement écrits dans les logs, quelle que soit la configuration.
 *
 * @param {{ context?: string, storeName?: string, emailMode?: string }} input
 * @returns {{ isProduction: boolean, context: string, storeName: string, emailMode: 'send' | 'log' }}
 */
export function resolveRuntimeConfig({ context, storeName, emailMode } = {}) {
	const ctx = context || 'dev';
	if (ctx === 'production') {
		return {
			isProduction: true,
			context: ctx,
			storeName: storeName || PROD_STORE,
			emailMode: emailMode === 'log' ? 'log' : 'send'
		};
	}
	return {
		isProduction: false,
		context: ctx,
		storeName: storeName && storeName !== PROD_STORE ? storeName : STAGING_STORE,
		emailMode: 'log'
	};
}

export const PROD_DATA_PREVIEW_CONTEXT = 'preview-donnees-prod';

/**
 * Valeurs figées au build (vite.config.js). Une preview « /preview » (variable
 * NOTIFARC_PREVIEW_STORE) n'est jamais considérée comme la production, quel que soit CONTEXT.
 * @param {Record<string, string | undefined>} buildEnv
 */
export function buildTimeConfig(buildEnv) {
	const previewStore = buildEnv.NOTIFARC_PREVIEW_STORE || '';
	return {
		context: previewStore ? PROD_DATA_PREVIEW_CONTEXT : buildEnv.CONTEXT || 'dev',
		previewStore
	};
}
