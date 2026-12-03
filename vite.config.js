import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
	plugins: [sveltekit()],
	resolve: {
		alias: {
			$styles: path.resolve('./src/styles')
		}
	},
	test: {
		include: ['src/**/*.test.js', 'netlify/**/*.test.js'],
		environment: 'node'
	}
});
