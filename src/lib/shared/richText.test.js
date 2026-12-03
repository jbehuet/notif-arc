import { describe, expect, it } from 'vitest';
import { richTextToHtml, richTextToText } from './richText.js';

describe('mise en forme des messages', () => {
	it('paragraphes, listes, gras, liens', () => {
		const html = richTextToHtml(
			'Bonjour,\nligne 2\n\n- un\n- **deux**\n\n[le site](https://www.notif-arc.fr/?a=1&b=2)'
		);
		expect(html).toBe(
			'<p style="">Bonjour,<br />ligne 2</p>\n' +
				'<ul style=""><li style="">un</li><li style=""><strong style="">deux</strong></li></ul>\n' +
				'<p style=""><a href="https://www.notif-arc.fr/?a=1&amp;b=2" style="">le site</a></p>'
		);
	});

	it('aucun HTML libre ni lien non http', () => {
		const html = richTextToHtml(
			'<script>alert(1)</script> [x](javascript:alert(1)) [y](https://a.fr/"onmouseover="z)'
		);
		expect(html).not.toContain('<script');
		expect(html).not.toContain('href="javascript');
		expect(html).not.toMatch(/href="[^"]*"onmouseover/);
	});

	it('version texte', () => {
		expect(richTextToText('**Bientôt** : [le site](https://a.fr)\n\n- un')).toBe(
			'Bientôt : le site (https://a.fr)\n\n- un'
		);
	});
});

describe('liste qui suit une ligne de texte', () => {
	it('sépare le texte et la liste, puis reprend un paragraphe', () => {
		expect(richTextToHtml('Voici :\n- un\n- deux\n\nFin')).toBe(
			'<p style="">Voici :</p>\n<ul style=""><li style="">un</li><li style="">deux</li></ul>\n<p style="">Fin</p>'
		);
		expect(richTextToText('Voici :\n- un\n\nFin')).toBe('Voici :\n- un\n\nFin');
	});
});
