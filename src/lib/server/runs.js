import { LogsStore } from '$lib/shared/logsStore.js';
import { runTime, summarizeRun } from '$lib/shared/runLog.js';

/**
 * Derniers passages de la tâche planifiée (48 h d'historique), du plus récent au plus ancien.
 * Les passages ignorés (trop rapprochés) ne sont pas affichés.
 * @param {any} store store Netlify Blobs (Bucket())
 */
export async function recentRuns(store, max = 12) {
	const { blobs = [] } = (await store.list({ prefix: 'logs/' })) ?? {};
	const keys = blobs
		.map((b) => ({ key: b.key, time: runTime(b.key) }))
		.filter((k) => k.key.startsWith('logs/') && k.time)
		.sort((a, b) => b.time - a.time)
		.slice(0, 40);

	const runs = [];
	for (const { key, time } of keys) {
		const log = await new LogsStore(store, key).read().catch(() => null);
		const summary = summarizeRun(log?.traces);
		if (summary.kind === 'skip') continue;
		runs.push({ time, ...summary });
		if (runs.length >= max) break;
	}
	return runs;
}
