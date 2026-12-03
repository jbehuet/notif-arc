import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '$lib/testing/memoryStore.js';
import { recentRuns } from './runs.js';

describe('derniers passages de la tâche planifiée', () => {
	it('du plus récent au plus ancien, sans les passages ignorés ni les autres fichiers', async () => {
		const store = createMemoryStore({
			'subscribers.json': [],
			'logs/1000.json': { traces: ['x - Aucun nouvel événement — pas de notification.'] },
			'logs/3000.json': { traces: ['x - Dernier run 2.0 min → skip'] },
			'logs/2000.json': {
				traces: ['x - Mandats [nature] : 1 nouveaux et 0 connus', 'x - Resend: 500 : ko']
			}
		});
		const runs = await recentRuns(store);
		expect(runs.map((r) => [r.time, r.kind])).toEqual([
			[2000, 'error'],
			[1000, 'none']
		]);
	});
});
