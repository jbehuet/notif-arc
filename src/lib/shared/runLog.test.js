import { describe, expect, it } from 'vitest';
import { runTime, summarizeRun } from './runLog.js';

const T = '03/12/2026 07:01:00';

describe('résumé des passages de la tâche planifiée', () => {
	it('aucun nouveau mandat', () => {
		const r = summarizeRun([
			`${T} - start runCheck`,
			`${T} - Aucun nouvel événement — pas de notification.`
		]);
		expect(r).toMatchObject({ kind: 'none', ok: true, text: 'Aucun nouveau mandat.' });
	});

	it('nouveaux mandats et emails envoyés', () => {
		const r = summarizeRun([
			`${T} - Catégories avec nouveautés : tir18m,nature`,
			`${T} - Mandats [tir18m] : 2 nouveaux et 20 connus`,
			`${T} - Mandats [nature] : 1 nouveaux et 0 connus`,
			`${T} - Resend: 200 : {}`,
			`${T} - Envoyé à 30 utilisateur(s) pour [tir18m]`,
			`${T} - Mandats [tir18m] : 2 nouveaux et 20 connus`,
			`${T} - Resend: 200 : {}`,
			`${T} - Envoyé à 4 utilisateur(s) pour [nature,tir18m]`
		]);
		expect(r).toMatchObject({
			kind: 'new',
			ok: true,
			text: '3 nouveaux mandats (2 Tir à 18m, 1 Nature), 34 emails envoyés.'
		});
	});

	it('erreur Resend', () => {
		const r = summarizeRun([
			`${T} - Mandats [tir18m] : 1 nouveaux et 0 connus`,
			`${T} - Resend: 429 : rate`
		]);
		expect(r.ok).toBe(false);
		expect(r.kind).toBe('error');
	});

	it('passage ignoré', () => {
		expect(summarizeRun([`${T} - Dernier run 12.0 min → skip`]).kind).toBe('skip');
	});

	it('horodatage de la clé', () => {
		expect(runTime('logs/1733212860000.json')).toBe(1733212860000);
		expect(runTime('logs/x.json')).toBeNull();
	});
});
