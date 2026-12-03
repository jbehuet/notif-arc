import { getStore } from '@netlify/blobs';
import { NETLIFY_SITE_ID, NETLIFY_AUTH_TOKEN } from '$env/static/private';
import { config } from '$lib/server/config.js';

// Store de prod uniquement en production ; ailleurs, store de test (voir runtimeConfig.js).
export const Bucket = () =>
	getStore({
		name: config.storeName,
		siteID: NETLIFY_SITE_ID,
		token: NETLIFY_AUTH_TOKEN
	});
