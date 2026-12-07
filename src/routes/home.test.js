import { describe, expect, it } from 'vitest';
import { reset } from '#lib/testing/setup.js';
import { load } from './+page.server.js';

describe('page d’accueil', () => {
	it('s’affiche avec un store vide (environnement de test neuf)', async () => {
		reset({});
		expect(await load()).toEqual({ events: {}, savedAt: null });
	});
});
