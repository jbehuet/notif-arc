import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { recentRuns } from '#lib/server/runs.js';
import { shortDateTime } from '#lib/server/format.js';
import { verifyCrnata } from '#lib/server/verifyCrnata.js';

export const load = async () => {
	// Accès réservé : vérifié par src/hooks.server.js (session admin).
	const store = Bucket();
	const events = await new EventsStore(store).get();
	const runs = await recentRuns(store);
	return {
		events,
		savedAt: events.savedAt ?? null,
		runs: runs.map((r) => ({ ...r, when: shortDateTime(r.time) }))
	};
};

export const actions = {
	// « Vérifier maintenant » : lecture seule, aucun enregistrement ni email.
	verify: async () => {
		const report = await verifyCrnata({ store: Bucket() });
		return { report: { ...report, when: shortDateTime(report.checkedAt) } };
	}
};
