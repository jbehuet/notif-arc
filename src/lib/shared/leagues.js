// Ligues dont NotifArc suit les mandats. Pour l'instant une seule : la Nouvelle-Aquitaine
// (mandats publiés par le CRNATA). Les abonnés n'ont pas encore de champ « ligues » :
// tous sont abonnés à la Nouvelle-Aquitaine.
export const LEAGUES = [
	{
		slug: 'nouvelle-aquitaine',
		label: 'Nouvelle-Aquitaine',
		source: 'crnata.fr',
		sourceUrl: 'https://www.crnata.fr',
		logo: '/ligues/crnata.png',
		logoAlt: 'Comité régional Nouvelle-Aquitaine de tir à l’arc'
	}
];

export const DEFAULT_LEAGUES = [LEAGUES[0].slug];
