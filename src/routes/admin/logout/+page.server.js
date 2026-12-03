import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE } from '$lib/shared/adminAuth.js';

export const load = () => redirect(303, '/admin/subscribers');

export const actions = {
	default: ({ cookies }) => {
		cookies.delete(SESSION_COOKIE, { path: '/' });
		redirect(303, '/admin/login');
	}
};
