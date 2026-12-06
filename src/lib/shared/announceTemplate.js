// Modèle proposé dans Admin > Messages : générique, à compléter avant l'envoi.

export const ANNOUNCE_TEMPLATE = {
	subject: 'Du nouveau sur NotifArc',
	body: `Bonjour,

[à compléter : ce que vous annoncez, en une ou deux phrases]

Ce que cela change pour vous :
- [à compléter]
- [à compléter]

Vos disciplines et vos départements se règlent avec le bouton « Gérer mes préférences » en bas de cet email.

Une idée, une remarque ? Répondez simplement à cet email.

Jérôme, pour NotifArc`
};

/** Vrai si le texte contient encore un passage « [à compléter] » du modèle. */
export const hasPlaceholder = (text) => /\[à compléter/i.test(String(text ?? ''));
