<script>
	import { enhance } from '$app/forms';
	import { CATEGORIES } from '$lib/shared/categories.js';

	let { data, form } = $props();

	const TEMPLATE = {
		subject: 'NotifArc fait peau neuve',
		body: `Bonjour,

NotifArc vient de changer de look. Voici ce qui change pour vous :
- un site plus lisible, sur ordinateur comme sur mobile ;
- des emails plus clairs : l’objet indique les nouveaux mandats et leur ville ;
- **nouveau** : choisissez vos départements pour ne recevoir que les mandats qui vous intéressent.

Pour choisir vos départements ou changer vos disciplines, utilisez le bouton « Gérer mes préférences » en bas de cet email.

**Bientôt** : un récapitulatif hebdomadaire, pour ceux qui préfèrent un seul email par semaine.

Une idée, une remarque ? Répondez simplement à cet email.

Jérôme, pour NotifArc`
	};

	const categories = CATEGORIES.filter((c) => !c.disabled);
	const STATUS = { sent: 'Envoyé', partial: 'Incomplet', failed: 'Échec', sending: 'En cours' };

	// Le formulaire garde sa saisie entre les actions (aperçu, test).
	let subject = $state(form?.values?.subject ?? '');
	let body = $state(form?.values?.body ?? '');
	let picked = $state(form?.values?.categories ?? []);
	let confirmed = $state(false);
	let tested = $state(false);
	let busy = $state('');

	const count = $derived(
		picked.length === 0
			? data.total
			: data.audience.filter((cats) => cats.some((c) => picked.includes(c))).length
	);

	/** Hauteur de l'aperçu = hauteur de l'email. */
	function fit(e) {
		const doc = e.currentTarget.contentDocument;
		if (doc) e.currentTarget.style.height = `${doc.documentElement.scrollHeight + 4}px`;
	}

	function useTemplate() {
		subject = TEMPLATE.subject;
		body = TEMPLATE.body;
	}

	const testInSubject = $derived(/\[\s*test\s*\]|^\s*test\b/i.test(subject));

	const submit =
		() =>
		({ action }) => {
			busy = action.search.replace('?/', '');
			return async ({ result, update }) => {
				if (result.type === 'success' && result.data?.tested) tested = true;
				if (result.type === 'success' && result.data?.sentId) {
					subject = '';
					body = '';
					picked = [];
					confirmed = false;
					tested = false;
				}
				busy = '';
				await update({ reset: false });
			};
		};
</script>

<svelte:head>
	<title>Messages - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="page">
	<div>
		<h1>Message aux abonnés</h1>
		<p class="sub">
			Pour présenter les nouveautés de NotifArc. Envoyé aux abonnés confirmés, avec le pied de page
			habituel (préférences, désinscription).
		</p>
	</div>

	<div class="layout">
		<form method="POST" action="?/preview" class="box editor" use:enhance={submit()}>
			<input type="hidden" name="id" value={data.formId} />

			{#if form?.error}
				<p class="na-message ko" role="alert">{form.error}</p>
			{:else if form?.message}
				<p class="na-message ok" role="status">{form.message}</p>
			{/if}

			<div class="field">
				<div class="label-row">
					<label for="subject">Objet</label>
					<button type="button" class="link" onclick={useTemplate}>Utiliser un modèle</button>
				</div>
				<input id="subject" name="subject" bind:value={subject} maxlength="120" required />
			</div>

			<div class="field">
				<label for="body">Message</label>
				<textarea id="body" name="body" bind:value={body} rows="14" required></textarea>
				<p class="help">
					Ligne vide = nouveau paragraphe. « - » en début de ligne = liste. **gras**. Lien :
					[texte](https://…).
				</p>
			</div>

			<fieldset class="field">
				<legend>Destinataires</legend>
				<div class="chips">
					{#each categories as c (c.slug)}
						<label class="chip">
							<input type="checkbox" name="categories" value={c.slug} bind:group={picked} />
							<span class="dot" style="background: {c.color}"></span>
							{c.label}
							<span class="n">{data.byCategory[c.slug] ?? 0}</span>
							<span class="check" aria-hidden="true">✓</span>
						</label>
					{/each}
				</div>
				<p class="help">
					{#if picked.length === 0}
						Aucune discipline cochée : <strong>tous les abonnés confirmés ({data.total})</strong>.
					{:else}
						Abonnés qui suivent au moins une discipline cochée :
						<strong>{count}</strong>.
					{/if}
				</p>
			</fieldset>

			<div class="actions">
				<button type="submit" class="na-btn-secondary" disabled={busy !== ''}>
					{busy === 'preview' ? 'Aperçu…' : 'Aperçu'}
				</button>
				<button type="submit" formaction="?/test" class="na-btn-secondary" disabled={busy !== ''}>
					{busy === 'test' ? 'Envoi…' : 'M’envoyer un test'}
				</button>
			</div>

			<div class="send">
				<label class="confirm">
					<input type="checkbox" name="confirm" bind:checked={confirmed} />
					J’ai vérifié l’email de test et je veux envoyer à {count}
					abonné{count > 1 ? 's' : ''} le message « <strong>{subject || '…'}</strong> ».
				</label>
				<button
					type="submit"
					formaction="?/send"
					class="na-btn"
					disabled={busy !== '' || !confirmed || !tested || count === 0 || testInSubject}
				>
					{busy === 'send' ? 'Envoi en cours…' : `Envoyer à ${count} abonné${count > 1 ? 's' : ''}`}
				</button>
				{#if testInSubject}
					<p class="help warn">L’objet contient « test » : corrigez-le avant l’envoi.</p>
				{/if}
				{#if !tested}
					<p class="help">Envoyez-vous d’abord un test pour débloquer l’envoi.</p>
				{/if}
				{#if count > 100}
					<p class="help warn">
						Plus de 100 destinataires : vérifiez le quota quotidien de votre offre Resend. Les
						alertes de mandats du jour utilisent le même quota.
					</p>
				{/if}
			</div>
		</form>

		<section class="box preview">
			<h2>Aperçu</h2>
			{#if form?.previewHtml}
				<!-- Scripts interdits ; même origine seulement pour ajuster la hauteur au contenu. -->
				<iframe
					title="Aperçu de l’email"
					srcdoc={form.previewHtml}
					sandbox="allow-same-origin"
					onload={fit}
				></iframe>
				<p class="help preview-note">
					{form.example
						? 'Votre adresse d’administrateur n’est pas abonnée : le pied de page montre un exemple.'
						: 'Pied de page avec vos propres préférences d’abonné.'}
				</p>
			{:else}
				<p class="empty">
					Cliquez sur « Aperçu » pour voir l’email tel que les abonnés le recevront.
				</p>
			{/if}
		</section>
	</div>

	<section class="box">
		<h2>Historique</h2>
		{#if data.campaigns.length}
			<div class="scroll">
				<table>
					<thead>
						<tr>
							<th scope="col">Date</th>
							<th scope="col">Objet</th>
							<th scope="col">Envoyés</th>
							<th scope="col">Statut</th>
						</tr>
					</thead>
					<tbody>
						{#each data.campaigns as c (c.id)}
							<tr>
								<td class="nowrap">{c.when}</td>
								<td>{c.subject}</td>
								<td class="nowrap">{c.sent} / {c.recipients}</td>
								<td>
									<span class="status status-{c.status}">{STATUS[c.status] ?? c.status}</span>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="empty">Aucun message envoyé pour l’instant.</p>
		{/if}
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}
	h1,
	h2 {
		color: var(--na-ink);
	}
	h1 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-family: var(--na-font-title);
		font-size: 1.25rem;
		font-weight: 600;
	}
	.sub {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.5rem;
		align-items: start;
	}
	.box {
		margin: 0;
		padding: 1.25rem;
		border: 1px solid var(--na-border);
		border-radius: 16px;
		background: #fff;
	}
	.editor {
		display: flex;
		flex-direction: column;
		gap: 1.125rem;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		border: 0;
	}
	.label-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	label,
	legend {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}
	legend {
		margin-bottom: 0.375rem;
	}
	.field input,
	.field textarea {
		margin: 0;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		font-size: 0.9375rem;
	}
	.field input {
		height: 2.75rem;
	}
	textarea {
		line-height: 1.5;
		resize: vertical;
	}
	.help {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.warn {
		color: #8a5508;
	}
	.link {
		width: auto;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--na-teal);
		font-size: 0.8125rem;
		font-weight: 600;
		text-decoration: underline;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		width: auto;
		min-height: 2.5rem;
		padding: 0 0.75rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		background: #fff;
		font-weight: 600;
		cursor: pointer;
	}
	/* Case masquée : la puce entière sert de case à cocher. */
	.chip input {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: 0;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.chip:has(input:focus-visible) {
		outline: 3px solid color-mix(in srgb, var(--na-teal) 45%, transparent);
		outline-offset: 2px;
	}
	.check {
		display: none;
		color: var(--na-teal);
	}
	.chip:has(input:checked) .check {
		display: inline;
	}
	.chip:has(input:checked) {
		border-color: var(--na-teal);
		background: #f2f8f7;
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.n {
		color: var(--na-muted);
		font-weight: 500;
	}
	.actions {
		display: flex;
		gap: 0.75rem;
	}
	.actions button {
		flex: 1;
		width: auto;
		margin: 0;
	}
	.send {
		display: flex;
		flex-direction: column;
		gap: 0.625rem;
		padding-top: 1rem;
		border-top: 1px solid var(--na-border);
	}
	.confirm {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		font-weight: 500;
		line-height: 1.45;
	}
	.confirm input {
		flex: 0 0 auto;
		margin: 0.15rem 0 0;
	}
	.send .na-btn {
		width: 100%;
		margin: 0;
	}
	iframe {
		display: block;
		width: 100%;
		height: 640px;
		min-height: 320px;
		border: 1px solid var(--na-border);
		border-radius: 12px;
		background: #eef2f1;
	}
	.preview-note {
		margin-top: 0.5rem;
	}
	.empty {
		margin: 0;
		padding: 2.5rem 1rem;
		border-radius: 12px;
		background: var(--na-bg);
		text-align: center;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		margin: 0;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	th {
		padding: 0.625rem 0.75rem;
		background: #fafbfb;
		color: var(--na-muted);
		font-weight: 600;
		text-align: left;
		border: 0;
	}
	td {
		padding: 0.625rem 0.75rem;
		border: 0;
		border-top: 1px solid #eef2f1;
	}
	.nowrap {
		white-space: nowrap;
	}
	.status {
		display: inline-flex;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		background: #eef2f1;
		color: var(--na-muted);
	}
	.status-sent {
		background: #e2f2e8;
		color: #1f5e40;
	}
	.status-partial,
	.status-failed {
		background: #fbe9e4;
		color: #8a2a12;
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.actions {
			flex-direction: column;
		}
	}
</style>
