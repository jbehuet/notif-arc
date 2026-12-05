// Gabarits des emails NotifArc (confirmation, rappel, bienvenue, alerte).
//
// Partagé entre SvelteKit et les fonctions Netlify : imports relatifs uniquement.
// HTML pour clients mail : tableaux, styles en ligne, pas de flex ni de CSS externe
// (Outlook, Gmail). Chaque email a aussi une version texte.

import { CATEGORIES, sanitizeCategories } from './categories.js';
import { formatEvents } from './eventFormat.js';
import { LEAGUES } from './leagues.js';
import { activityId } from './activity.js';
import { departmentsLabel, filterByDepartments } from './departments.js';
import { richTextToHtml, richTextToText } from './richText.js';

const C = {
	ink: '#12232B',
	text2: '#3D4F56',
	muted: '#5A6B71',
	teal: '#2B6F71',
	brand: '#3A9092',
	bg: '#EEF2F1',
	soft: '#F5F7F6',
	dateBg: '#EEF4F3',
	border: '#E2E8E6',
	danger: '#A8361B'
};
const FONT = "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";
const TITLE_FONT = "Outfit, 'Segoe UI', Helvetica, Arial, sans-serif";

const LEAGUE = LEAGUES[0];

/** Échappe un texte pour l'insérer dans du HTML (contenu ou attribut). */
export function escapeHtml(value) {
	return String(value ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

const categoryOf = (slug) => CATEGORIES.find((c) => c.slug === slug);

/**
 * Lien de redirection suivi (/r) vers la page du mandat. Avec `track`, le lien porte
 * l'identifiant d'activité de l'abonné et la discipline (voir activity.js).
 * @param {string} baseUrl
 * @param {string} href
 * @param {{ id?: string, category?: string }} [track]
 */
export function mandateLink(baseUrl, href, track = {}) {
	let url = `${baseUrl}/r?to=${encodeURIComponent(href)}`;
	if (track.id) url += `&a=${track.id}`;
	if (track.id && track.category) url += `&c=${encodeURIComponent(track.category)}`;
	return url;
}

const plural = (n, one, many) => (n > 1 ? many : one);

/** « Mérignac (33) » */
const placeLabel = (e) => (e.dep ? `${e.city} (${e.dep})` : e.city);

/** « 12–13 déc. » ou la date brute si elle n'a pas pu être lue. */
const dateLabel = (e) => (e.days ? `${e.days} ${e.month}` : e.rawDate);

// --- briques HTML ---

function button(href, label) {
	return `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td bgcolor="${C.teal}" style="border-radius:10px;">
<a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

function heading(text) {
	return `<h1 style="margin:0 0 8px;font-family:${TITLE_FONT};font-size:26px;line-height:1.25;font-weight:700;color:${C.ink};">${escapeHtml(text)}</h1>`;
}

function paragraph(html, { color = C.text2, size = 15, margin = '0 0 20px' } = {}) {
	return `<p style="margin:${margin};font-family:${FONT};font-size:${size}px;line-height:1.55;color:${color};">${html}</p>`;
}

function categoryTitle(category) {
	return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 10px;"><tr>
<td width="10" style="width:10px;"><div style="width:10px;height:10px;border-radius:5px;background:${category.color};font-size:0;line-height:0;">&nbsp;</div></td>
<td style="padding-left:8px;font-family:${FONT};font-size:16px;font-weight:600;color:${C.ink};">${escapeHtml(category.label)}</td>
</tr></table>`;
}

/** Carte d'un nouveau mandat : bloc date, lieu, bouton. */
function mandateCard(baseUrl, e, track) {
	const date = e.days
		? `<div style="font-family:${TITLE_FONT};font-size:17px;font-weight:700;color:${C.ink};line-height:1.2;">${escapeHtml(e.days)}</div>
<div style="font-family:${FONT};font-size:12px;font-weight:600;color:${C.teal};text-transform:uppercase;">${escapeHtml(e.month)}</div>`
		: `<div style="font-family:${FONT};font-size:12px;color:${C.muted};">${escapeHtml(e.rawDate) || '&nbsp;'}</div>`;
	return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 10px;border:1px solid ${C.border};border-radius:12px;border-collapse:separate;"><tr>
<td width="68" valign="middle" style="width:68px;padding:12px 0 12px 12px;">
<table role="presentation" width="68" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="${C.dateBg}" style="padding:8px 4px;border-radius:10px;">${date}</td></tr></table>
</td>
<td valign="middle" style="padding:12px 14px;font-family:${FONT};font-size:16px;font-weight:600;color:${C.ink};"><a href="${escapeHtml(mandateLink(baseUrl, e.href, track))}" style="color:${C.ink};text-decoration:none;">${escapeHtml(placeLabel(e))}</a></td>
<td align="right" valign="middle" style="padding:12px 12px 12px 0;white-space:nowrap;">
<a href="${escapeHtml(mandateLink(baseUrl, e.href, track))}" style="display:inline-block;padding:9px 14px;border-radius:9px;background:${C.teal};font-family:${FONT};font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">Voir</a>
</td></tr></table>`;
}

/** Ligne compacte d'un mandat déjà en ligne (email de bienvenue). */
function mandateLine(baseUrl, e, track) {
	return `<tr>
<td width="96" valign="top" style="width:96px;padding:7px 0;border-top:1px solid ${C.border};font-family:${FONT};font-size:14px;color:${C.muted};white-space:nowrap;">${escapeHtml(dateLabel(e))}</td>
<td valign="top" style="padding:7px 0;border-top:1px solid ${C.border};font-family:${FONT};font-size:15px;"><a href="${escapeHtml(mandateLink(baseUrl, e.href, track))}" style="color:${C.teal};font-weight:600;text-decoration:none;">${escapeHtml(placeLabel(e))}</a></td>
</tr>`;
}

function note(html) {
	return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 24px;"><tr>
<td bgcolor="${C.soft}" style="padding:14px 18px;border-radius:12px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.text2};">${html}</td>
</tr></table>`;
}

function link(href, label, color = C.teal) {
	return `<a href="${escapeHtml(href)}" style="color:${color};text-decoration:underline;">${escapeHtml(label)}</a>`;
}

/**
 * Pied de page. Avec un abonné (token) : encadré « Vos alertes » (disciplines,
 * départements) avec le bouton « Gérer mes préférences » bien visible, puis la
 * désinscription en petit. Sans abonné (email de confirmation) : mention du projet.
 */
function footer({ baseUrl, token, categories, departments }) {
	if (!token) {
		return `NotifArc - Projet indépendant.<br />Une question ? Répondez simplement à cet email.`;
	}
	const labels = sanitizeCategories(categories)
		.map((s) => categoryOf(s)?.label)
		.filter(Boolean);
	const deps = departmentsLabel(departments);
	const t = encodeURIComponent(token);
	return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px;"><tr>
<td bgcolor="${C.soft}" style="padding:16px 18px;border-radius:12px;font-family:${FONT};">
<div style="font-size:14px;font-weight:600;color:${C.ink};margin:0 0 4px;">Vos alertes</div>
${labels.length ? `<div style="font-size:14px;line-height:1.5;color:${C.text2};">${escapeHtml(labels.join(', '))}</div>` : ''}
<div style="font-size:14px;line-height:1.5;color:${C.text2};margin:0 0 12px;">${escapeHtml(deps ? `Départements : ${deps}` : `Toute la ligue ${LEAGUE.label}`)}</div>
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td style="border:1.5px solid ${C.teal};border-radius:10px;background:#FFFFFF;">
<a href="${escapeHtml(`${baseUrl}/preferences?t=${t}`)}" style="display:inline-block;padding:10px 18px;font-family:${FONT};font-size:14px;font-weight:600;color:${C.teal};text-decoration:none;border-radius:10px;">Gérer mes préférences</a>
</td></tr></table>
</td></tr></table>
Une suggestion ? Répondez simplement à cet email.<br />
<span style="font-size:12px;">Vous ne souhaitez plus recevoir ces emails ? ${link(`${baseUrl}/unsubscribe?t=${t}`, 'Se désinscrire', C.muted)}</span>`;
}

/** Document complet : fond, carte blanche, en-tête NotifArc, contenu, pied de page. */
function layout({ baseUrl, preheader, title, content, footerHtml }) {
	return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<style>
@media (max-width: 480px) {
.na-outer { padding: 12px 6px !important; }
.na-pad { padding-left: 18px !important; padding-right: 18px !important; }
}
</style>
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg};">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};"><tr><td class="na-outer" align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#FFFFFF;border:1px solid ${C.border};border-radius:16px;border-collapse:separate;">
<tr><td class="na-pad" style="padding:20px 28px;border-bottom:1px solid ${C.border};">
<a href="${escapeHtml(baseUrl)}" style="text-decoration:none;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td valign="middle"><img src="${escapeHtml(baseUrl)}/notif-arc-logo-512.png" width="36" height="36" alt="" style="display:block;border:0;" /></td>
<td valign="middle" style="padding-left:10px;font-family:${TITLE_FONT};font-size:22px;font-weight:700;color:${C.brand};">NotifArc</td>
</tr></table>
</a>
</td></tr>
<tr><td class="na-pad" style="padding:28px 28px 8px;">
${content}
</td></tr>
<tr><td class="na-pad" style="padding:18px 28px 24px;border-top:1px solid ${C.border};font-family:${FONT};font-size:13px;line-height:1.65;color:${C.muted};">
${footerHtml}
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

function textFooter({ baseUrl, token, categories, departments }) {
	if (!token) return 'NotifArc - Projet indépendant.';
	const labels = sanitizeCategories(categories)
		.map((s) => categoryOf(s)?.label)
		.filter(Boolean);
	const t = encodeURIComponent(token);
	const deps = departmentsLabel(departments);
	return [
		`Vos alertes : ${labels.join(', ')}. ${deps ? `Départements : ${deps}.` : `Toute la ligue ${LEAGUE.label}.`}`,
		`Gérer mes préférences : ${baseUrl}/preferences?t=${t}`,
		'',
		`Se désinscrire : ${baseUrl}/unsubscribe?t=${t}`
	].join('\n');
}

// --- emails ---

/**
 * Email de confirmation d'inscription (ou de rappel, envoyé depuis l'admin).
 * @param {{ baseUrl: string, link: string, reminder?: boolean }} p
 */
export function confirmationEmail({ baseUrl, link: confirmLink, reminder = false }) {
	const subject = reminder
		? 'Rappel : confirmez votre inscription à NotifArc'
		: 'Confirmez votre inscription à NotifArc';
	const title = reminder ? 'Il ne reste qu’une étape' : 'Confirmez votre adresse';
	const intro = reminder
		? 'Votre inscription aux alertes NotifArc n’est pas encore confirmée. Confirmez votre adresse pour recevoir un email dès qu’un mandat est publié.'
		: 'Pour recevoir un email dès qu’un mandat est publié, confirmez votre adresse.';
	const content = `${heading(title)}
${paragraph(escapeHtml(intro), { margin: '0 0 24px' })}
${button(confirmLink, 'Confirmer mon adresse')}
${paragraph('Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet email.', { color: C.muted, size: 13, margin: '24px 0 20px' })}`;
	return {
		subject,
		html: layout({ baseUrl, preheader: intro, title: subject, content, footerHtml: footer({}) }),
		text: `${title}\n\n${intro}\n\nConfirmer mon adresse : ${confirmLink}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez simplement cet email.\n\n${textFooter({})}`
	};
}

/**
 * Email de bienvenue après confirmation, avec les mandats déjà en ligne.
 * @param {{ baseUrl: string, token: string, categories: string[], events: Record<string, any> }} p
 */
export function welcomeEmail({ baseUrl, token, categories, departments, events }) {
	const slugs = sanitizeCategories(categories);
	const id = activityId(token);
	const inDeps = filterByDepartments(events, departments);
	const sections = slugs
		.map((slug) => ({ category: categoryOf(slug), list: formatEvents(inDeps[slug]) }))
		.filter((s) => s.category && s.list.length > 0);
	const total = sections.reduce((n, s) => n + s.list.length, 0);

	const subject = 'Bienvenue sur NotifArc';
	const intro =
		total > 0
			? `Vous recevrez un email dès qu’un mandat est publié dans vos disciplines. ${total} ${plural(total, 'mandat est', 'mandats sont')} déjà en ligne :`
			: 'Vous recevrez un email dès qu’un mandat est publié dans vos disciplines.';

	const content = `${heading('Inscription confirmée')}
${paragraph(escapeHtml(intro), { margin: '0 0 24px' })}
${sections
	.map(
		(s) => `${categoryTitle(s.category)}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;">${s.list.map((e) => mandateLine(baseUrl, e, { id, category: s.category.slug })).join('')}</table>`
	)
	.join('\n')}`;

	const text = [
		'Inscription confirmée',
		intro,
		...sections.map(
			(s) =>
				`${s.category.label}\n${s.list.map((e) => `- ${dateLabel(e)} ${placeLabel(e)} : ${mandateLink(baseUrl, e.href, { id, category: s.category.slug })}`).join('\n')}`
		),
		textFooter({ baseUrl, token, categories, departments })
	].join('\n\n');

	return {
		subject,
		html: layout({
			baseUrl,
			preheader: intro,
			title: subject,
			content,
			footerHtml: footer({ baseUrl, token, categories, departments })
		}),
		text
	};
}

/** « Mérignac, St Médard en Jalles » ou « Mérignac, Asius et 3 autres ». */
function citiesSummary(list) {
	const cities = [...new Set(list.map((e) => e.city))];
	if (cities.length <= 3) return cities.join(', ');
	return `${cities.slice(0, 2).join(', ')} et ${cities.length - 2} autres`;
}

/**
 * Objet de l'alerte, ex. « 2 nouveaux mandats Tir à 18m : Mérignac, St Médard en Jalles ».
 * @param {{ category: any, list: any[] }[]} sections disciplines ayant de nouveaux mandats
 */
export function alertSubject(sections) {
	const all = sections.flatMap((s) => s.list);
	const n = all.length;
	if (n === 0) return 'NotifArc : mandats en ligne';
	const what = sections.length === 1 ? ` ${sections[0].category.label}` : '';
	if (n === 1) return `Nouveau mandat${what} : ${placeLabel(all[0])}`;
	return `${n} nouveaux mandats${what} : ${citiesSummary(all)}`;
}

/**
 * Alerte : nouveaux mandats détaillés, déjà connus résumés en une ligne.
 * @param {{
 *   baseUrl: string, token: string, categories: string[],
 *   changed: string[], newEvents: Record<string, any[]>, knownEvents: Record<string, any[]>
 * }} p `categories` : disciplines de l'abonné ; `changed` : celles à présenter.
 */
export function alertEmail({
	baseUrl,
	token,
	categories,
	departments,
	changed,
	newEvents,
	knownEvents
}) {
	const id = activityId(token);
	const sections = sanitizeCategories(changed)
		.map((slug) => ({
			category: categoryOf(slug),
			list: formatEvents(newEvents?.[slug]),
			known: (knownEvents?.[slug] ?? []).length
		}))
		.filter((s) => s.category && s.list.length > 0);
	const n = sections.reduce((t, s) => t + s.list.length, 0);

	const subject = alertSubject(sections);
	const title = n === 1 ? 'Nouveau mandat' : `${n} nouveaux mandats`;
	const intro = `${plural(n, 'Publié', 'Publiés')} sur ${LEAGUE.source} pour la ligue ${LEAGUE.label}.`;
	const listUrl = `${baseUrl}/#mandats`;

	const knownLine = (s) =>
		s.known > 0
			? `${s.known} ${plural(s.known, 'autre mandat', 'autres mandats')} ${escapeHtml(s.category.label)} ${plural(s.known, 'est', 'sont')} déjà en ligne. ${link(listUrl, 'Voir la liste complète')}`
			: '';

	const content = `${heading(title)}
${paragraph(escapeHtml(intro), { margin: '0 0 24px' })}
${sections
	.map(
		(s) => `${categoryTitle(s.category)}
${s.list.map((e) => mandateCard(baseUrl, e, { id, category: s.category.slug })).join('\n')}
${s.known > 0 ? note(knownLine(s)) : '<div style="height:16px;line-height:16px;font-size:0;">&nbsp;</div>'}`
	)
	.join('\n')}`;

	const text = [
		title,
		intro,
		...sections.map((s) =>
			[
				s.category.label,
				...s.list.map(
					(e) =>
						`- ${dateLabel(e)} ${placeLabel(e)} : ${mandateLink(baseUrl, e.href, { id, category: s.category.slug })}`
				),
				s.known > 0
					? `${s.known} ${plural(s.known, 'autre mandat', 'autres mandats')} déjà en ligne : ${listUrl}`
					: ''
			]
				.filter(Boolean)
				.join('\n')
		),
		textFooter({ baseUrl, token, categories, departments })
	].join('\n\n');

	return {
		subject,
		html: layout({
			baseUrl,
			preheader: subject,
			title: subject,
			content,
			footerHtml: footer({ baseUrl, token, categories, departments })
		}),
		text
	};
}

/**
 * Message de l'administrateur à ses abonnés (nouveautés du service).
 * @param {{ baseUrl: string, token: string, categories: string[], departments?: string[], subject: string, body: string }} p
 *   `body` : texte mis en forme avec la syntaxe de richText.js.
 */
export function announcementEmail({ baseUrl, token, categories, departments, subject, body }) {
	const html = richTextToHtml(body, {
		p: `margin:0 0 16px;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.text2};`,
		ul: `margin:0 0 16px;padding-left:22px;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.text2};`,
		li: 'margin:0 0 6px;',
		a: `color:${C.teal};text-decoration:underline;`,
		strong: `color:${C.ink};`
	});
	const text = richTextToText(body);
	const content = `${heading(subject)}
<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>
${html}
<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>`;
	return {
		subject,
		html: layout({
			baseUrl,
			preheader: text.split('\n')[0].slice(0, 140),
			title: subject,
			content,
			footerHtml: footer({ baseUrl, token, categories, departments })
		}),
		text: `${subject}\n\n${text}\n\n${textFooter({ baseUrl, token, categories, departments })}`
	};
}

const MONITOR_FOOTER = 'Email automatique de surveillance NotifArc, envoyé à l’administrateur.';

/**
 * Email à l'administrateur : vérification CRNATA en échec, ou rétablie.
 * @param {{ baseUrl: string, kind: 'alert' | 'recovered', failures?: { label: string, message: string, since: string }[] }} p
 */
export function monitorEmail({ baseUrl, kind, failures = [] }) {
	const adminUrl = `${baseUrl}/admin/events`;
	if (kind === 'recovered') {
		const subject = 'NotifArc : vérification CRNATA rétablie';
		const intro =
			'Le dernier passage a lu toutes les disciplines sans erreur. Les alertes reprennent normalement.';
		return {
			subject,
			html: layout({
				baseUrl,
				preheader: intro,
				title: subject,
				content: `${heading('Vérification rétablie')}\n${paragraph(escapeHtml(intro), { margin: '0 0 24px' })}\n${button(adminUrl, 'Voir les mandats')}\n<div style="height:20px;"></div>`,
				footerHtml: MONITOR_FOOTER
			}),
			text: `Vérification rétablie\n\n${intro}\n\n${adminUrl}`
		};
	}

	const subject = `NotifArc : échec de la vérification CRNATA (${failures.map((f) => f.label).join(', ')})`;
	const intro =
		'La vérification automatique n’a pas pu lire ces disciplines. Tant que le problème dure, les abonnés ne reçoivent pas d’alerte pour elles. Les mandats déjà connus sont conservés.';
	const rows = failures
		.map(
			(f) => `<tr>
<td valign="top" style="padding:8px 0;border-top:1px solid ${C.border};font-family:${FONT};font-size:14px;font-weight:600;color:${C.ink};white-space:nowrap;">${escapeHtml(f.label)}</td>
<td valign="top" style="padding:8px 0 8px 14px;border-top:1px solid ${C.border};font-family:${FONT};font-size:14px;color:${C.text2};">${escapeHtml(f.message)}<br /><span style="font-size:12px;color:${C.muted};">depuis le ${escapeHtml(f.since)}</span></td>
</tr>`
		)
		.join('');
	const content = `${heading('Échec de la vérification CRNATA')}
${paragraph(escapeHtml(intro), { margin: '0 0 16px' })}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">${rows}</table>
${paragraph('Si crnata.fr a changé sa mise en page, le code de lecture est à adapter. Prochain rappel dans 24 h si le problème continue.', { color: C.muted, size: 13, margin: '0 0 20px' })}
${button(adminUrl, 'Voir les dernières vérifications')}
<div style="height:20px;"></div>`;
	return {
		subject,
		html: layout({
			baseUrl,
			preheader: intro,
			title: subject,
			content,
			footerHtml: MONITOR_FOOTER
		}),
		text: [
			'Échec de la vérification CRNATA',
			intro,
			failures.map((f) => `- ${f.label} : ${f.message} (depuis le ${f.since})`).join('\n'),
			`Dernières vérifications : ${adminUrl}`
		].join('\n\n')
	};
}

/**
 * Lien « Gérer mes préférences » envoyé par l'administrateur (abonné qui demande à changer
 * ses disciplines ou ses départements).
 * @param {{ baseUrl: string, token: string, categories: string[], departments?: string[] }} p
 */
export function preferencesLinkEmail({ baseUrl, token, categories, departments }) {
	const subject = 'Vos préférences NotifArc';
	const url = `${baseUrl}/preferences?t=${encodeURIComponent(token)}`;
	const intro =
		'Voici votre lien pour gérer vos alertes NotifArc : choisir vos disciplines et vos départements, ou vous désinscrire.';
	const content = `${heading('Vos préférences')}
${paragraph(escapeHtml(intro), { margin: '0 0 24px' })}
${button(url, 'Gérer mes préférences')}
<div style="height:20px;line-height:20px;font-size:0;">&nbsp;</div>`;
	return {
		subject,
		html: layout({
			baseUrl,
			preheader: intro,
			title: subject,
			content,
			footerHtml: footer({ baseUrl, token, categories, departments })
		}),
		text: `Vos préférences\n\n${intro}\n\nGérer mes préférences : ${url}\n\n${textFooter({ baseUrl, token, categories, departments })}`
	};
}
