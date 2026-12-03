// Mocks communs aux tests de routes : store en mémoire, variables d'env factices,
// et interception des appels à l'API Resend (aucun email réel n'est envoyé).
import { vi } from 'vitest';
import { createMemoryStore } from './memoryStore.js';

export const state = { store: createMemoryStore(), emails: [] };

vi.mock('$lib/utils/bucket.js', () => ({ Bucket: () => state.store }));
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
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url, init) => {
			state.emails.push({ url, body: JSON.parse(init.body) });
			return new Response('{}', { status: 200 });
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
