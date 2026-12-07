import { describe, expect, it } from 'vitest';
import { reset, jsonRequest } from '#lib/testing/setup.js';
import { DELETE } from './+server.js';

describe('DELETE /api/events', () => {
	it('refuse sans session admin, même avec l’ancien token', async () => {
		reset({ 'nouvelle_aquitaine_events.json': { tir18m: [{ href: 'h' }] } });
		await expect(
			DELETE({ request: jsonRequest({ category: 'tir18m', url: 'h', token: 'admin' }), locals: {} })
		).rejects.toMatchObject({ status: 401 });
	});
});
