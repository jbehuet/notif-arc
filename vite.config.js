import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
	plugins: [sveltekit()],
	// Contexte de déploiement Netlify (production, deploy-preview, branch-deploy), connu
	// seulement au build. Absent en local et en test : « dev ».
	define: {
		'import.meta.env.NETLIFY_CONTEXT': JSON.stringify(process.env.CONTEXT || 'dev')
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
