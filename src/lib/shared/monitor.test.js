import { describe, expect, it } from 'vitest';
import { REALERT_AFTER, isUpcoming, nextMonitorState, suspiciousResult } from './monitor.js';

const NOW = Date.UTC(2026, 11, 3, 12);
const ev = (date) => ({ href: 'x', title: 'A (33)', date });

describe('surveillance de la vérification CRNATA', () => {
	it('mandat à venir ou passé', () => {
		expect(isUpcoming(ev('- 12/12/2026 - 13/12/2026'), NOW)).toBe(true);
		expect(isUpcoming(ev('- 01/11/2026 - 02/11/2026'), NOW)).toBe(false);
		expect(isUpcoming(ev('- 03/12/2026'), NOW)).toBe(true);
		expect(isUpcoming(ev('Date inconnue'), NOW)).toBe(true);
	});

	it('liste vide suspecte seulement s’il restait des mandats à venir', () => {
		expect(suspiciousResult([ev('- 12/12/2026')], [], NOW)).toBe(
			'aucun mandat trouvé alors que 1 mandat à venir était en ligne'
		);
		expect(suspiciousResult([ev('- 01/11/2026')], [], NOW)).toBeNull(); // fin de saison
		expect(suspiciousResult([], [], NOW)).toBeNull();
		expect(suspiciousResult([ev('- 12/12/2026')], [ev('- 13/12/2026')], NOW)).toBeNull();
	});

	it('alerte au premier échec, pas de nouvelle alerte avant 24 h, sauf nouvelle discipline', () => {
		const first = nextMonitorState({}, { nature: 'délai dépassé' }, NOW);
		expect(first.notify).toBe('alert');
		expect(first.state.failing.nature.since).toBe(NOW);

		const again = nextMonitorState(first.state, { nature: 'délai dépassé' }, NOW + 6 * 3600e3);
		expect(again.notify).toBeNull();
		expect(again.state.failing.nature.since).toBe(NOW);

		const other = nextMonitorState(again.state, { nature: 'x', tir3d: 'y' }, NOW + 7 * 3600e3);
		expect(other.notify).toBe('alert');

		const later = nextMonitorState(
			other.state,
			{ nature: 'x', tir3d: 'y' },
			NOW + 7 * 3600e3 + REALERT_AFTER
		);
		expect(later.notify).toBe('alert');
	});

	it('message de rétablissement quand tout repasse', () => {
		const failing = nextMonitorState({}, { nature: 'x' }, NOW).state;
		expect(nextMonitorState(failing, {}, NOW + 1).notify).toBe('recovered');
		expect(nextMonitorState({ failing: {} }, {}, NOW + 1).notify).toBeNull();
	});
});
