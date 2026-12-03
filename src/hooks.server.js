import { text } from '@sveltejs/kit';
import { isForbiddenCrossSiteForm } from '$lib/utils/csrf.js';

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
	if (isForbiddenCrossSiteForm(event.request, event.url)) {
		return text(`Cross-site ${event.request.method} form submissions are forbidden`, {
			status: 403
		});
	}
	return resolve(event);
}
