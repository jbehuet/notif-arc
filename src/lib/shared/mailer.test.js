import { describe, expect, it, vi } from 'vitest';
import { createMailer } from './mailer.js';

const email = {
	from: 'a@b.fr',
	to: ['x@y.fr'],
	subject: 'Sujet',
	html: '<a href="https://site/confirm?token=1">ok</a>'
};

describe('createMailer', () => {
	it('mode log : n’appelle pas Resend et écrit destinataire, objet et liens', async () => {
		const fetchImpl = vi.fn();
		const logger = { info: vi.fn() };
		const mailer = createMailer({ apiKey: 'k', mode: 'log', fetchImpl, logger });

		await mailer.send(email);
		await mailer.sendBatch([email, email]);

		expect(fetchImpl).not.toHaveBeenCalled();
		expect(logger.info).toHaveBeenCalledTimes(3);
		expect(logger.info.mock.calls[0][0]).toContain('x@y.fr');
		expect(logger.info.mock.calls[0][0]).toContain('https://site/confirm?token=1');
	});

	it('mode send : appelle l’API Resend (simple et batch)', async () => {
		const fetchImpl = vi.fn(async () => new Response('{"id":"1"}', { status: 200 }));
		const mailer = createMailer({ apiKey: 'k', mode: 'send', fetchImpl });

		expect(await mailer.send(email)).toEqual({ status: 200, text: '{"id":"1"}' });
		await mailer.sendBatch([email]);

		expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual([
			'https://api.resend.com/emails',
			'https://api.resend.com/emails/batch'
		]);
		expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer k');
		expect(JSON.parse(fetchImpl.mock.calls[1][1].body)).toEqual([email]);
	});
});
