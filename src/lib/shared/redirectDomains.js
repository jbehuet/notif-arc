// Domaines vers lesquels la page /r (liens des emails) peut rediriger.
// Chaque domaine autorise aussi ses sous-domaines (ex. « ffta.fr » couvre
// « www.ffta.fr » et « extranet.ffta.fr », où sont hébergés les mandats).
// Ajouter ici le domaine de chaque nouvelle source de mandats (site de ligue, etc.).
export const REDIRECT_DOMAINS = [
	'crnata.fr', // Comité régional Nouvelle-Aquitaine
	'ffta.fr' // Fédération : calendrier national et mandats (extranet.ffta.fr)
];
