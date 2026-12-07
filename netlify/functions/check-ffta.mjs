// Netlify Scheduled Function — calendrier prévisionnel FFTA (mode fantôme : lecture seule
// de ffta.fr une fois par jour, résultat visible dans Admin > Mandats > Calendrier FFTA,
// aucun email).
import { getStore } from '@netlify/blobs';
import { fetchFftaCalendar } from '../../src/lib/shared/fftaCalendar.js';
import { saveFftaCalendar } from '../../src/lib/shared/fftaStore.js';
import { resolveRuntimeConfig } from '../../src/lib/shared/runtimeConfig.js';

const runtime = resolveRuntimeConfig({
	context: process.env.NOTIFARC_CONTEXT || 'production',
	storeName: process.env.BLOBS_STORE_NAME,
	emailMode: process.env.EMAIL_MODE
});

export async function handler() {
	const store = getStore({
		name: runtime.storeName,
		siteID: process.env.NETLIFY_SITE_ID,
		token: process.env.NETLIFY_AUTH_TOKEN
	});
	// Les fonctions planifiées sont coupées à 30 s.
	const result = await fetchFftaCalendar({
		fetchImpl: (...args) => fetch(...args),
		deadline: Date.now() + 25_000
	});
	const saved = await saveFftaCalendar(store, result);
	console.log(
		`[ffta] ${result.items.length} compétitions lues (${result.pages} pages), ${saved.items.length} affichées, erreur : ${result.error ?? 'aucune'}`
	);
	return {
		statusCode: 200,
		body: JSON.stringify({ items: saved.items.length, error: result.error })
	};
}
