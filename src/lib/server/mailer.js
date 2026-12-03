import { RESEND_API_KEY } from '$env/static/private';
import { createMailer } from '$lib/shared/mailer.js';
import { config } from '$lib/server/config.js';

export const mailer = createMailer({ apiKey: RESEND_API_KEY, mode: config.emailMode });
