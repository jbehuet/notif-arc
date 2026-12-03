import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import path from 'path';
import { buildTimeConfig } from './src/lib/shared/runtimeConfig.js';

const buildConfig = buildTimeConfig(process.env);

export default defineConfig({
	plugins: [sveltekit()],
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
