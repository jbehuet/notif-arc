// Netlify Scheduled Function — calendrier prévisionnel FFTA (mode fantôme : lecture seule
// de ffta.fr, résultat visible dans Admin > Calendrier FFTA, aucun email).
import { getStore } from '@netlify/blobs';
import { FFTA_DEPARTMENTS, fetchFftaCalendar } from '../../src/lib/shared/fftaCalendar.js';
import {
	readFftaCalendar,
	readingOrder,
	saveFftaCalendar
} from '../../src/lib/shared/fftaStore.js';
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
	// Les fonctions planifiées sont coupées à 30 s ; départements lus depuis le plus
	// longtemps d'abord.
	const previous = await readFftaCalendar(store);
	const result = await fetchFftaCalendar({
		fetchImpl: (...args) => fetch(...args),
		deadline: Date.now() + 25_000,
		order: readingOrder(previous, Object.values(FFTA_DEPARTMENTS))
	});
	const saved = await saveFftaCalendar(store, result);
	console.log(
		`[ffta] ${saved.items.length} compétitions, ${result.pages} pages, erreurs : ${JSON.stringify(result.errors)}`
	);
	return {
		statusCode: 200,
		body: JSON.stringify({ items: saved.items.length, errors: result.errors })
	};
}
