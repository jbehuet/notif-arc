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
		logoAlt: 'Comité régional Nouvelle-Aquitaine de tir à l’arc',
		departments: [
			{ code: '16', name: 'Charente' },
			{ code: '17', name: 'Charente-Maritime' },
			{ code: '19', name: 'Corrèze' },
			{ code: '23', name: 'Creuse' },
			{ code: '24', name: 'Dordogne' },
			{ code: '33', name: 'Gironde' },
			{ code: '40', name: 'Landes' },
			{ code: '47', name: 'Lot-et-Garonne' },
			{ code: '64', name: 'Pyrénées-Atlantiques' },
			{ code: '79', name: 'Deux-Sèvres' },
			{ code: '86', name: 'Vienne' },
			{ code: '87', name: 'Haute-Vienne' }
		]
	}
];

export const DEFAULT_LEAGUES = [LEAGUES[0].slug];
