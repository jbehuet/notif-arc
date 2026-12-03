// Résumé des journaux de la tâche planifiée (clés « logs/<horodatage>.json », gardées 48 h),
// pour l'administration. Les traces sont des lignes « <date> - <message> ».

import { CATEGORIES } from './categories.js';

const label = (slug) => CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

/**
 * @param {string[]} traces
 * @returns {{ kind: 'skip' | 'none' | 'new' | 'error' | 'test' | 'other', ok: boolean, text: string }}
 */
export function summarizeRun(traces = []) {
	const lines = (Array.isArray(traces) ? traces : []).map((t) => String(t).replace(/^.*? - /, ''));
	const has = (re) => lines.some((l) => re.test(l));

	if (has(/→ skip/)) return { kind: 'skip', ok: true, text: 'Passage ignoré (trop rapproché).' };

	const paused = lines.find((l) => /^Alertes en pause/.test(l));
	if (paused && !has(/^Erreur \[/)) return { kind: 'paused', ok: true, text: `${paused}.` };

	// Disciplines non lues (crnata.fr en erreur, page modifiée) ou tâche interrompue.
	const failed = lines
		.map((l) => l.match(/^Erreur \[([^\]]+)\] : (.*)$/))
		.filter(Boolean)
		.map(([, cat, msg]) =>
			cat === '_run' ? `tâche interrompue (${msg})` : `${label(cat)} (${msg})`
		);
	if (failed.length) {
		return { kind: 'error', ok: false, text: `Échec de lecture : ${failed.join(' ; ')}.` };
	}
	if (has(/^Aucun nouvel événement/))
		return { kind: 'none', ok: true, text: 'Aucun nouveau mandat.' };

	const newByCat = new Map();
	for (const l of lines) {
		const m = l.match(/^Mandats \[([^\]]+)\] : (\d+) nouveaux/);
		if (m) newByCat.set(m[1], Number(m[2]));
	}
	const parts = [...newByCat].filter(([, n]) => n > 0).map(([c, n]) => `${n} ${label(c)}`);
	const total = [...newByCat.values()].reduce((a, b) => a + b, 0);

	const resendErrors = lines.filter((l) => /^Resend: (\d+)/.test(l) && !/^Resend: 2\d\d/.test(l));
	const sent = lines
		.map((l) => l.match(/^Envoyé à (\d+) utilisateur/))
		.filter(Boolean)
		.reduce((a, m) => a + Number(m[1]), 0);

	if (has(/\[Dry Run\]/))
		return { kind: 'test', ok: true, text: 'Vérification de test, aucun email envoyé.' };

	if (resendErrors.length)
		return {
			kind: 'error',
			ok: false,
			text: `Erreur d’envoi des emails (${resendErrors[0].replace(/^Resend: /, '').slice(0, 80)}).`
		};

	if (total > 0)
		return {
			kind: 'new',
			ok: true,
			text: `${plural(total, 'nouveau mandat', 'nouveaux mandats')} (${parts.join(', ')}), ${plural(sent, 'email envoyé', 'emails envoyés')}.`
		};

	return { kind: 'other', ok: true, text: lines.at(-1) ?? 'Passage sans détail.' };
}

/** Horodatage d'une clé « logs/1733212860000.json ». */
export function runTime(key) {
	const n = Number(String(key).split('/')[1]?.replace('.json', ''));
	return Number.isFinite(n) ? n : null;
}
