// Copie des données de production pour une preview « /preview » d'une pull request.
// Source : le store de prod, en lecture seule. Destination : notif-arc-pr-<numéro>, jamais un autre store.
import { PROD_STORE } from './runtimeConfig.js';

/** Fichiers copiés (les logs ne le sont pas). */
export const PREVIEW_KEYS = ['subscribers.json', 'nouvelle_aquitaine_events.json'];

const PREVIEW_STORE_RE = /^notif-arc-pr-[1-9]\d{0,5}$/;

/** @param {string | number} pr numéro de pull request */
export function previewStoreName(pr) {
	const name = `${PROD_STORE}-pr-${String(pr).trim()}`;
	if (!PREVIEW_STORE_RE.test(name)) throw new Error(`Numéro de PR invalide : ${pr}`);
	return name;
}

export const isPreviewStoreName = (name) => PREVIEW_STORE_RE.test(String(name));

/**
 * @param {{ get: Function }} prodStore store de prod (lecture seule)
 * @param {{ set: Function }} previewStore store notif-arc-pr-<n>
 * @param {string} previewName nom du store de destination (vérifié)
 */
export async function copyToPreview(prodStore, previewStore, previewName) {
	if (!isPreviewStoreName(previewName))
		throw new Error(`Store de destination refusé : ${previewName}`);
	const copied = [];
	for (const key of PREVIEW_KEYS) {
		const value = await prodStore.get(key, { type: 'text' });
		if (value !== null && value !== undefined) {
			await previewStore.set(key, value);
			copied.push(key);
		}
	}
	return copied;
}

/**
 * Supprime tout le contenu d'un store de preview.
 * @param {{ list: Function, delete: Function }} previewStore
 * @param {string} previewName
 */
export async function clearPreview(previewStore, previewName) {
	if (!isPreviewStoreName(previewName)) throw new Error(`Store refusé : ${previewName}`);
	const { blobs } = await previewStore.list();
	await Promise.all(blobs.map((b) => previewStore.delete(b.key)));
	return blobs.length;
}
