// Utilisé UNIQUEMENT par le workflow GitHub « /preview » (.github/workflows/preview-donnees-prod.yml).
//   node scripts/preview-data.mjs copy <PR>    copie la prod vers notif-arc-pr-<PR>
//   node scripts/preview-data.mjs delete <PR>  supprime notif-arc-pr-<PR>
import { getStore } from '@netlify/blobs';
import { PROD_STORE } from '../src/lib/shared/runtimeConfig.js';
import { clearPreview, copyToPreview, previewStoreName } from '../src/lib/shared/previewData.js';

const [command, pr] = process.argv.slice(2);
const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
if (!siteID || !token) {
	console.error('NETLIFY_SITE_ID et NETLIFY_AUTH_TOKEN sont requis.');
	process.exit(1);
}

const target = previewStoreName(pr);
const store = (name) => getStore({ name, siteID, token });

if (command === 'copy') {
	const copied = await copyToPreview(store(PROD_STORE), store(target), target);
	console.log(`Copie ${PROD_STORE} → ${target} : ${copied.join(', ') || 'rien à copier'}`);
} else if (command === 'delete') {
	const count = await clearPreview(store(target), target);
	console.log(`${target} : ${count} fichier(s) supprimé(s)`);
} else {
	console.error('Usage : preview-data.mjs copy|delete <numéro de PR>');
	process.exit(1);
}
