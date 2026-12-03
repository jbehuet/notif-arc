// Filtre des alertes par département.
//
// Champ optionnel des abonnés : `departments: ['33', '24']`. Absent ou vide = tous les
// départements (comportement d'avant : aucune migration nécessaire).
// Le département d'un mandat vient de son titre CRNATA, ex. « Mérignac (33) ». Un mandat
// dont le département n'est pas lisible est toujours envoyé, pour ne rien manquer.

import { LEAGUES } from './leagues.js';
import { parsePlace } from './eventFormat.js';

export const DEPARTMENTS = LEAGUES.flatMap((l) => l.departments ?? []);
const CODES = new Set(DEPARTMENTS.map((d) => d.code));

/** Codes valides, sans doublon, dans l'ordre de la liste. */
export function sanitizeDepartments(input) {
	const wanted = new Set((Array.isArray(input) ? input : []).map((v) => String(v).trim()));
	return DEPARTMENTS.map((d) => d.code).filter((c) => wanted.has(c) && CODES.has(c));
}

/** Le mandat concerne-t-il un des départements choisis ? */
export function matchesDepartments(event, departments) {
	const deps = sanitizeDepartments(departments);
	if (deps.length === 0) return true;
	const { dep } = parsePlace(event?.title);
	return !dep || deps.includes(dep);
}

/** Mandats par discipline, limités aux départements choisis. */
export function filterByDepartments(eventsByCategory, departments) {
	return Object.fromEntries(
		Object.entries(eventsByCategory ?? {}).map(([cat, list]) => [
			cat,
			(Array.isArray(list) ? list : []).filter((e) => matchesDepartments(e, departments))
		])
	);
}

/** « Gironde (33), Dordogne (24) » */
export function departmentsLabel(departments) {
	return sanitizeDepartments(departments)
		.map((c) => {
			const d = DEPARTMENTS.find((x) => x.code === c);
			return `${d.name} (${c})`;
		})
		.join(', ');
}
