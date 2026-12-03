// Netlify Scheduled Function — NotifArc / CRNATA 18m
import { reportCrash, runCheck } from './_check-crnata-core.mjs';

export async function handler() {
	const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === '1';
	try {
		return await runCheck({ dryRun: DRY_RUN });
	} catch (error) {
		// Erreur inattendue (store, envoi…) : journal + email à l'administrateur.
		if (!DRY_RUN) await reportCrash(error);
		return { statusCode: 500, body: 'erreur' };
	}
}
