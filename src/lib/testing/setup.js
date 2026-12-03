// Mocks communs aux tests de routes : store en mémoire, variables d'env factices,
// et interception du mailer (aucun email réel n'est envoyé, aucun appel réseau).
import { vi } from 'vitest';
import { createMemoryStore } from './memoryStore.js';

export const state = { store: createMemoryStore(), emails: [] };

vi.mock('$lib/utils/bucket.js', () => ({ Bucket: () => state.store }));
vi.mock('$lib/server/mailer.js', () => ({
	mailer: {
		send: async (email) => {
			state.emails.push({ body: email });
			return { status: 200, text: '' };
		},
		sendBatch: async (emails) => {
			for (const email of emails) state.emails.push({ body: email });
			return { status: 200, text: '' };
		}
	}
}));
vi.mock('$env/static/private', () => ({
	SECRET_KEY: 'test-secret',
	APP_BASE_URL: 'https://test.local',
	RESEND_API_KEY: 'test',
	RESEND_FROM: 'test@test.local',
	ADMIN_TOKEN: 'admin',
	NETLIFY_SITE_ID: 'x',
	NETLIFY_AUTH_TOKEN: 'x'
}));

export function reset(initial = {}) {
	state.store = createMemoryStore(initial);
	state.emails = [];
	// Tout appel réseau inattendu fait échouer le test.
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url) => {
			throw new Error(`Appel réseau inattendu : ${url}`);
		})
	);
}

export function jsonRequest(body) {
	return new Request('https://test.local/api', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
}
