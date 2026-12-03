// Remplit le store de test avec des mandats d'exemple, pour les previews et le dev local.
// Usage : npm run seed:staging   (lit NETLIFY_SITE_ID et NETLIFY_AUTH_TOKEN dans .env.local)
// Refuse catégoriquement d'écrire dans le store de production.
import { getStore } from '@netlify/blobs';
import { PROD_STORE, STAGING_STORE } from '../src/lib/shared/runtimeConfig.js';

const name = process.env.BLOBS_STORE_NAME || STAGING_STORE;
if (name === PROD_STORE) {
	console.error(`Refusé : « ${PROD_STORE} » est le store de production.`);
	process.exit(1);
}
if (!process.env.NETLIFY_SITE_ID || !process.env.NETLIFY_AUTH_TOKEN) {
	console.error('NETLIFY_SITE_ID et NETLIFY_AUTH_TOKEN sont requis (voir .env.example).');
	process.exit(1);
}

const store = getStore({
	name,
	siteID: process.env.NETLIFY_SITE_ID,
	token: process.env.NETLIFY_AUTH_TOKEN
});

const ev = (slug, title, date) => ({
	href: `https://www.crnata.fr/evenements/${slug}/`,
	title,
	date
});
const events = {
	savedAt: new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }),
	// Volontairement ancien : la prochaine vérification ne sera pas ignorée.
	savedAtEpoch: 0,
	tir18m: [
		ev('exemple-le-bouscat-33', 'Le Bouscat (33)', '05/12/2026 - 06/12/2026'),
		ev('exemple-merignac-33', 'Mérignac (33)', '12/12/2026 - 13/12/2026'),
		ev('exemple-st-medard-en-jalles-33', 'St Médard en Jalles (33)', '19/12/2026 - 20/12/2026')
	],
	tae_50_70: [],
	campagne: [],
	nature: [ev('exemple-st-martin-de-laye-33', 'St Martin de Laye (33)', '13/12/2026')],
	tir3d: []
};

await store.set('nouvelle_aquitaine_events.json', JSON.stringify(events, null, 2));
if ((await store.get('subscribers.json')) === null) {
	await store.set('subscribers.json', '[]');
}
console.log(
	`Store « ${name} » initialisé avec ${events.tir18m.length + events.nature.length} mandats d'exemple.`
);
