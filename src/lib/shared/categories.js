export const CRNATA_URLS = {
	tir18m: '/evenements/categories/tir-a-18m/',
	tae_50_70: '/evenements/categories/tae_50_70/',
	campagne: '/evenements/categories/tir_campagne',
	nature: '/evenements/categories/nature',
	tir3d: '/evenements/categories/tir_3d'
};

export const CATEGORIES = [
	{
		slug: 'tir18m',
		label: 'Tir à 18m',
		subtitle: 'Compétitions en salle',
		emoji: '🎯',
		disabled: false
	},
	{
		slug: 'tae_50_70',
		label: 'Tir extérieur',
		subtitle: '50/70m plein air',
		emoji: '☀️',
		disabled: false
	},
	{
		slug: 'campagne',
		label: 'Tir campagne',
		subtitle: 'Tir en campagne',
		emoji: '🌲',
		disabled: false
	},
	{
		slug: 'nature',
		label: 'Nature',
		subtitle: 'Parcours nature plein air',
		emoji: '🦌',
		disabled: false
	},
	{ slug: 'tir3d', label: 'Tir 3D', subtitle: 'Parcours 3D', emoji: '🦉', disabled: false }
];

const VALID_SLUGS = new Set(CATEGORIES.map((c) => c.slug));

/**
 * Ne garde que les catégories connues, sans doublon.
 * Toute valeur qui n'est pas un tableau donne un tableau vide.
 * @param {unknown} input
 * @returns {string[]}
 */
export function sanitizeCategories(input) {
	if (!Array.isArray(input)) return [];
	return [...new Set(input.filter((c) => typeof c === 'string' && VALID_SLUGS.has(c)))];
}
