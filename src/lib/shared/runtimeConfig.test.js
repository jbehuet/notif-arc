import { describe, expect, it } from 'vitest';
import { PROD_STORE, STAGING_STORE, resolveRuntimeConfig } from './runtimeConfig.js';

describe('resolveRuntimeConfig', () => {
	it('production sans configuration : comportement actuel (store de prod, envoi réel)', () => {
		expect(resolveRuntimeConfig({ context: 'production' })).toMatchObject({
			isProduction: true,
			storeName: PROD_STORE,
			emailMode: 'send'
		});
	});

	it('production : store et mode configurables', () => {
		expect(
			resolveRuntimeConfig({ context: 'production', storeName: 'autre', emailMode: 'log' })
		).toMatchObject({ storeName: 'autre', emailMode: 'log' });
	});

	it('hors production : jamais le store de prod, jamais d’envoi réel', () => {
		for (const context of ['deploy-preview', 'branch-deploy', 'dev', undefined, '']) {
			const cfg = resolveRuntimeConfig({ context, storeName: PROD_STORE, emailMode: 'send' });
			expect(cfg).toMatchObject({
				isProduction: false,
				storeName: STAGING_STORE,
				emailMode: 'log'
			});
		}
	});

	it('hors production : un autre store de test peut être choisi', () => {
		expect(
			resolveRuntimeConfig({ context: 'deploy-preview', storeName: 'notif-arc-dev' }).storeName
		).toBe('notif-arc-dev');
	});
});
