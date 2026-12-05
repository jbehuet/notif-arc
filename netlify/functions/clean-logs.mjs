// Netlify Scheduled Function — Clean logs
import { getStore } from '@netlify/blobs';
import {
	CLICKS_PREFIX,
	SENDS_PREFIX,
	isExpiredClick,
	isExpiredSends
} from '../../src/lib/shared/activity.js';
import { SettingsStore, retentionDays } from '../../src/lib/shared/settings.js';

export async function handler() {
	const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === '1';
	return await purgeLogs(DRY_RUN);
}

export async function purgeLogs(dryRun = false) {
	const store = getStore({
		name: process.env.BLOBS_STORE_NAME || 'notif-arc',
		siteID: process.env.NETLIFY_SITE_ID,
		token: process.env.NETLIFY_AUTH_TOKEN
	});
	const cutoff = Date.now() - 48 * 60 * 60 * 1000;

	// Suppression anciens logs ---
	const { blobs: logs } = await store.list({ prefix: 'logs/' });
	const logsToDelete = logs.filter((b) => {
		if (!b.key.startsWith('logs/')) return false;
		const idPart = b.key.slice('logs/'.length).replace('.json', '');
		const ts = Number(idPart);
		return !isNaN(ts) && ts < cutoff;
	});

	console.log(`[purge] ${logsToDelete.length} logs à supprimer (plus vieux que 48h)`);

	if (!dryRun) {
		await Promise.allSettled(logsToDelete.map((b) => store.delete(b.key)));
	} else {
		logsToDelete.forEach((b) => console.log('DRY-RUN →', b.key));
	}

	console.log(`[purge] Logs ${logsToDelete.length} supprimés`);

	// Clics des abonnés plus vieux que la durée de conservation (voir activity.js) ---
	const keepDays = retentionDays(await new SettingsStore(store).get());
	const { blobs: clicks } = await store.list({ prefix: CLICKS_PREFIX });
	const clicksToDelete = clicks.filter((b) => isExpiredClick(b.key, Date.now(), keepDays));
	console.log(`[purge] ${clicksToDelete.length} clics à supprimer`);
	if (!dryRun) {
		await Promise.allSettled(clicksToDelete.map((b) => store.delete(b.key)));
	}

	// Alertes reçues par abonné (un fichier par mois), même durée de conservation ---
	const { blobs: sends } = await store.list({ prefix: SENDS_PREFIX });
	const sendsToDelete = sends.filter((b) => isExpiredSends(b.key, Date.now(), keepDays));
	if (!dryRun) {
		await Promise.allSettled(sendsToDelete.map((b) => store.delete(b.key)));
	}

	return {
		statusCode: 200,
		body: JSON.stringify({
			dryRun: dryRun,
			deletedLogs: dryRun ? 0 : logsToDelete.length,
			deletedClicks: dryRun ? 0 : clicksToDelete.length,
			deletedSendMonths: dryRun ? 0 : sendsToDelete.length
		})
	};
}
