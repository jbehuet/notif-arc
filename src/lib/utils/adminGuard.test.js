import { describe, expect, it } from 'vitest';
import { adminAccess } from './adminGuard.js';

describe('adminAccess', () => {
	it('sans session : pages admin → connexion, API admin → 401', () => {
		expect(adminAccess('/admin', false)).toBe('login');
		expect(adminAccess('/admin/subscribers', false)).toBe('login');
		expect(adminAccess('/admin/events/__data.json', false)).toBe('login');
		expect(adminAccess('/admin/logout', false)).toBe('login');
		expect(adminAccess('/api/subscribers', false)).toBe('unauthorized');
		expect(adminAccess('/api/events', false)).toBe('unauthorized');
	});

	it('sans session : la connexion et le site public restent accessibles', () => {
		for (const path of [
			'/admin/login',
			'/',
			'/api/subscribe',
			'/api/preferences',
			'/unsubscribe',
			'/administration'
		]) {
			expect(adminAccess(path, false)).toBe('ok');
		}
	});

	it('avec session : tout est accessible', () => {
		expect(adminAccess('/admin/subscribers', true)).toBe('ok');
		expect(adminAccess('/api/subscribers', true)).toBe('ok');
	});
});
