// Motifs de désinscription (facultatifs), comptés dans les statistiques mensuelles
// anonymes : rien n'est enregistré sur l'abonné.
export const UNSUBSCRIBE_REASONS = [
	{ key: 'trop', label: 'Trop d’emails' },
	{ key: 'concerne', label: 'Les mandats ne me concernent pas' },
	{ key: 'arret', label: 'Je ne tire plus en compétition' },
	{ key: 'autre', label: 'Autre raison' }
];

/** Motif valide, ou null. */
export const sanitizeReason = (value) =>
	UNSUBSCRIBE_REASONS.some((r) => r.key === value) ? value : null;
