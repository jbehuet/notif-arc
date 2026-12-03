// Mise en forme minimale des messages rédigés dans l'admin (envoi aux abonnés).
// Syntaxe : paragraphes séparés par une ligne vide, listes avec « - », **gras**,
// liens [texte](https://…). Tout le reste est échappé : aucun HTML libre.

const esc = (v) =>
	String(v ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');

const LINK_RE = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** Mise en forme d'une ligne (texte déjà échappé). */
function inline(text, { linkStyle = '', strongStyle = '' } = {}) {
	return esc(text)
		.replace(LINK_RE, (_, label, url) => `<a href="${url}" style="${linkStyle}">${label}</a>`)
		.replace(/\*\*([^*\n]+)\*\*/g, `<strong style="${strongStyle}">$1</strong>`);
}

/**
 * Découpe en blocs : { type: 'p', lines } ou { type: 'ul', items }. Une liste peut suivre
 * directement une ligne de texte (« Voici ce qui change : » puis « - … »).
 */
function blocks(source) {
	const out = [];
	const chunks = String(source ?? '')
		.replace(/\r\n?/g, '\n')
		.split(/\n\s*\n/);
	chunks.forEach((chunk, n) => {
		for (const line of chunk.split('\n').map((l) => l.trim())) {
			if (!line) continue;
			const isItem = /^[-*] /.test(line);
			const type = isItem ? 'ul' : 'p';
			const last = out.at(-1);
			if (last && last.type === type && last.chunk === n) {
				(isItem ? last.items : last.lines).push(isItem ? line.slice(2) : line);
			} else {
				out.push(
					isItem ? { type, chunk: n, items: [line.slice(2)] } : { type, chunk: n, lines: [line] }
				);
			}
		}
	});
	return out;
}

/**
 * HTML pour email (styles en ligne).
 * @param {string} source
 * @param {{ p?: string, ul?: string, li?: string, a?: string, strong?: string }} [styles]
 */
export function richTextToHtml(source, styles = {}) {
	const opts = { linkStyle: styles.a ?? '', strongStyle: styles.strong ?? '' };
	return blocks(source)
		.map((b) =>
			b.type === 'ul'
				? `<ul style="${styles.ul ?? ''}">${b.items.map((i) => `<li style="${styles.li ?? ''}">${inline(i, opts)}</li>`).join('')}</ul>`
				: `<p style="${styles.p ?? ''}">${b.lines.map((l) => inline(l, opts)).join('<br />')}</p>`
		)
		.join('\n');
}

/** Version texte : liens « texte (url) », gras sans astérisques. */
export function richTextToText(source) {
	const list = blocks(source);
	return list
		.map(
			(b, i) =>
				(i > 0 ? (list[i - 1].chunk === b.chunk ? '\n' : '\n\n') : '') +
				(b.type === 'ul' ? b.items.map((it) => `- ${it}`) : b.lines)
					.map((l) => l.replace(LINK_RE, '$1 ($2)').replace(/\*\*([^*\n]+)\*\*/g, '$1'))
					.join('\n')
		)
		.join('');
}
