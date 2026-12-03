import { describe, expect, it } from 'vitest';
import {
	alertEmail,
	alertSubject,
	confirmationEmail,
	escapeHtml,
	mandateLink,
	welcomeEmail
} from './emailTemplates.js';
import { activityId } from './activity.js';

const BASE = 'https://test.local';
const ev = (slug, title, date) => ({
	href: `https://www.crnata.fr/evenements/${slug}/`,
	title,
	date
});
const MERIGNAC = ev('merignac-33', 'Mérignac (33)', '- 12/12/2026 - 13/12/2026');
const STMEDARD = ev('st-medard-33', 'St Médard en Jalles (33)', '- 19/12/2026 - 20/12/2026');
const ASIUS = ev('asius-79', 'Asius (79)', '- 05/12/2026 - 06/12/2026');

describe('gabarits des emails', () => {
	it('échappe le HTML', () => {
		expect(escapeHtml('<b>"A" & \'B\'</b>')).toBe(
			'&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;'
		);
	});

	it('encode la cible des liens /r', () => {
		expect(mandateLink(BASE, 'https://www.crnata.fr/a/?x=1&y=2')).toBe(
			`${BASE}/r?to=${encodeURIComponent('https://www.crnata.fr/a/?x=1&y=2')}`
		);
	});

	it('email de confirmation et de rappel', () => {
		const link = `${BASE}/confirm?token=abc`;
		const mail = confirmationEmail({ baseUrl: BASE, link });
		expect(mail.subject).toBe('Confirmez votre inscription à NotifArc');
		expect(mail.html).toContain(`href="${link}"`);
		expect(mail.text).toContain(link);
		expect(mail.html).not.toContain('/unsubscribe');

		const rappel = confirmationEmail({ baseUrl: BASE, link, reminder: true });
		expect(rappel.subject).toBe('Rappel : confirmez votre inscription à NotifArc');
	});

	it('objet de l’alerte selon le nombre de mandats et de disciplines', () => {
		const tir18m = { category: { label: 'Tir à 18m' } };
		const nature = { category: { label: 'Nature' } };
		const place = (city, dep) => ({ city, dep });
		expect(alertSubject([{ ...tir18m, list: [place('Mérignac', '33')] }])).toBe(
			'Nouveau mandat Tir à 18m : Mérignac (33)'
		);
		expect(
			alertSubject([{ ...tir18m, list: [place('Mérignac', '33'), place('Asius', '79')] }])
		).toBe('2 nouveaux mandats Tir à 18m : Mérignac, Asius');
		expect(
			alertSubject([
				{ ...tir18m, list: [place('A', '33'), place('B', '33'), place('C', '33')] },
				{ ...nature, list: [place('D', '33')] }
			])
		).toBe('4 nouveaux mandats : A, B et 2 autres');
	});

	it('alerte : nouveaux mandats détaillés, déjà connus en une ligne, liens de l’abonné', () => {
		const mail = alertEmail({
			baseUrl: BASE,
			token: 'tok/+=',
			categories: ['tir18m', 'nature'],
			changed: ['tir18m'],
			newEvents: { tir18m: [STMEDARD, MERIGNAC] },
			knownEvents: { tir18m: [ASIUS] }
		});
		expect(mail.subject).toBe('2 nouveaux mandats Tir à 18m : Mérignac, St Médard en Jalles');
		expect(mail.html).toContain(mandateLink(BASE, MERIGNAC.href).replace(/&/g, '&amp;'));
		expect(mail.html).not.toContain(mandateLink(BASE, ASIUS.href));
		expect(mail.html).toContain('1 autre mandat Tir à 18m est déjà en ligne.');
		expect(mail.html).toContain(`${BASE}/unsubscribe?t=${encodeURIComponent('tok/+=')}`);
		expect(mail.html).toContain(`${BASE}/preferences?t=${encodeURIComponent('tok/+=')}`);
		expect(mail.html).toContain('Vos alertes');
		expect(mail.html).toContain('Tir à 18m, Nature');
		expect(mail.html).toContain('Toute la ligue Nouvelle-Aquitaine');
		// Mérignac (12 déc.) avant St Médard (19 déc.)
		expect(mail.html.indexOf('Mérignac')).toBeLessThan(mail.html.indexOf('St Médard'));
		expect(mail.text).toContain('Se désinscrire : https://test.local/unsubscribe?t=');
		// Liens des mandats avec l'identifiant d'activité de l'abonné et la discipline.
		const tracked = mandateLink(BASE, MERIGNAC.href, {
			id: activityId('tok/+='),
			category: 'tir18m'
		});
		expect(tracked).toMatch(/&a=[0-9a-f]{16}&c=tir18m$/);
		expect(mail.html).toContain(tracked.replace(/&/g, '&amp;'));
		expect(mail.text).toContain(tracked);
		expect(mail.html).not.toContain('tok/+=&');
	});

	it('alerte : un titre de mandat ne peut pas injecter de HTML', () => {
		const mail = alertEmail({
			baseUrl: BASE,
			token: 't',
			categories: ['tir18m'],
			changed: ['tir18m'],
			newEvents: { tir18m: [ev('x', '<img src=x onerror=alert(1)> (33)', '- 01/01/2027')] },
			knownEvents: {}
		});
		expect(mail.html).not.toContain('<img src=x');
		expect(mail.html).toContain('&lt;img src=x');
	});

	it('bienvenue : mandats en ligne des disciplines de l’abonné', () => {
		const mail = welcomeEmail({
			baseUrl: BASE,
			token: 't',
			categories: ['tir18m', 'nature'],
			events: { tir18m: [MERIGNAC, ASIUS], nature: [], tir3d: [STMEDARD] }
		});
		expect(mail.subject).toBe('Bienvenue sur NotifArc');
		expect(mail.html).toContain('2 mandats sont déjà en ligne');
		expect(mail.html).toContain(mandateLink(BASE, ASIUS.href));
		expect(mail.html).not.toContain(mandateLink(BASE, STMEDARD.href));
	});

	it('aucun point médian dans les textes', () => {
		const mail = alertEmail({
			baseUrl: BASE,
			token: 't',
			categories: ['tir18m'],
			changed: ['tir18m'],
			newEvents: { tir18m: [MERIGNAC] },
			knownEvents: {}
		});
		expect(mail.html + mail.text).not.toMatch(/[·•]/);
	});
});
