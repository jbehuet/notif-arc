// Envoi des emails via l'API Resend, ou simple écriture dans les logs (mode « log »,
// utilisé hors production : aucun email réel, aucun quota Resend consommé).

const RESEND_URL = 'https://api.resend.com/emails';

/** Extrait les liens d'un email, pour pouvoir les suivre depuis les logs en test. */
function extractLinks(html = '') {
	return [...new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))];
}

/**
 * @param {{ apiKey: string, mode: 'send' | 'log', fetchImpl?: typeof fetch, logger?: Pick<Console, 'info'> }} options
 */
export function createMailer({ apiKey, mode, fetchImpl = fetch, logger = console }) {
	/** @param {any[]} emails */
	function log(emails) {
		for (const e of emails) {
			const to = Array.isArray(e.to) ? e.to.join(', ') : e.to;
			logger.info(
				`[email non envoyé, mode log] À : ${to} | Objet : ${e.subject}\n` +
					extractLinks(e.html)
						.map((l) => `  lien : ${l}`)
						.join('\n')
			);
		}
		return { status: 200, text: `log (${emails.length} email(s))` };
	}

	/** @param {string} url @param {unknown} body */
	async function post(url, body) {
		const resp = await fetchImpl(url, {
			method: 'POST',
			headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});
		return { status: resp.status, text: await resp.text() };
	}

	return {
		mode,
		/** Un email. */
		send(email) {
			return mode === 'send' ? post(RESEND_URL, email) : log([email]);
		},
		/** Plusieurs emails en un appel (API batch de Resend). */
		sendBatch(emails) {
			return mode === 'send' ? post(`${RESEND_URL}/batch`, emails) : log(emails);
		}
	};
}
