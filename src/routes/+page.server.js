import { Bucket } from '#lib/utils/bucket.js';
import { EventsStore } from '#lib/shared/eventsStore.js';
import { pendingFftaEvents, readFftaAlerts } from '#lib/shared/fftaAlerts.js';

export const load = async () => {
	const store = Bucket();
	const content = await new EventsStore(store).get();
	// Mandats alertés depuis ffta.fr, en attendant leur publication sur CRNATA.
	const today = new Date().toISOString().slice(0, 10);
	const ffta = pendingFftaEvents(await readFftaAlerts(store).catch(() => ({})), today);
	const events = { ...content };
	for (const [cat, list] of Object.entries(ffta)) {
		events[cat] = [...(Array.isArray(events[cat]) ? events[cat] : []), ...list];
	}
	return {
		events,
		savedAt: content.savedAt ?? null
	};
};
