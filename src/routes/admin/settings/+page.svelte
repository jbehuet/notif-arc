<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	const b = $derived(data.bounds);
</script>

<svelte:head>
	<title>Paramètres - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="page">
	<div>
		<h1>Paramètres</h1>
		<p class="sub">
			{data.updatedAt ? `Dernière modification le ${data.updatedAt}.` : 'Valeurs par défaut.'}
		</p>
	</div>

	<form
		method="POST"
		class="box"
		use:enhance={() =>
			async ({ update }) =>
				update({ reset: false })}
	>
		{#if form?.error}
			<p class="na-message ko" role="alert">{form.error}</p>
		{:else if form?.saved}
			<p class="na-message ok" role="status">Paramètres enregistrés.</p>
		{/if}

		<section class="setting">
			<div class="text">
				<label for="alertsPaused">Pause des alertes de mandats</label>
				<p class="help">
					Aucun email d’alerte n’est envoyé aux abonnés. La vérification continue et la liste du
					site reste à jour. À la reprise, les mandats publiés pendant la pause sont envoyés au
					passage suivant (s’ils sont toujours en ligne). Les emails de confirmation, de bienvenue
					et les messages ne sont pas concernés.
				</p>
			</div>
			<input
				id="alertsPaused"
				name="alertsPaused"
				type="checkbox"
				role="switch"
				checked={data.settings.alertsPaused}
			/>
		</section>

		<section class="setting">
			<div class="text">
				<label for="inactiveDays">Seuil d’inactivité</label>
				<p class="help">
					Un abonné confirmé sans clic depuis ce nombre de jours est marqué « Inactif ». Par défaut
					{b.inactiveDays.default} jours.
				</p>
			</div>
			<div class="number">
				<input
					id="inactiveDays"
					name="inactiveDays"
					type="number"
					min={b.inactiveDays.min}
					max={b.inactiveDays.max}
					value={data.settings.inactiveDays}
					aria-invalid={form?.field === 'inactiveDays' ? 'true' : undefined}
					required
				/>
				<span>jours</span>
			</div>
		</section>

		<section class="setting">
			<div class="text">
				<label for="clicksRetentionMonths">Conservation des clics</label>
				<p class="help">
					Les clics plus anciens sont supprimés chaque nuit. Doit rester plus long que le seuil
					d’inactivité pour que celui-ci ait un sens. Par défaut {b.clicksRetentionMonths.default} mois.
				</p>
			</div>
			<div class="number">
				<input
					id="clicksRetentionMonths"
					name="clicksRetentionMonths"
					type="number"
					min={b.clicksRetentionMonths.min}
					max={b.clicksRetentionMonths.max}
					value={data.settings.clicksRetentionMonths}
					aria-invalid={form?.field === 'clicksRetentionMonths' ? 'true' : undefined}
					required
				/>
				<span>mois</span>
			</div>
		</section>

		<div class="actions">
			<button type="submit" class="na-btn">Enregistrer</button>
		</div>
	</form>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		max-width: 52rem;
	}
	h1 {
		margin: 0 0 0.25rem;
		color: var(--na-ink);
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
	}
	.sub {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.box {
		margin: 0;
		padding: 0.5rem 1.25rem 1.25rem;
		border: 1px solid var(--na-border);
		border-radius: 16px;
		background: #fff;
	}
	.box > .na-message {
		margin: 0.75rem 0 0;
	}
	.setting {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1.5rem;
		margin: 0;
		padding: 1.125rem 0;
		border-bottom: 1px solid #eef2f1;
	}
	.text {
		flex: 1;
		min-width: 0;
	}
	label {
		margin: 0 0 0.25rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.help {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--na-muted);
	}
	.number {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.number input {
		width: 6rem;
		height: 2.75rem;
		margin: 0;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		text-align: right;
	}
	input[role='switch'] {
		flex: 0 0 auto;
		margin: 0;
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		padding-top: 1.125rem;
	}
	.actions .na-btn {
		width: auto;
		min-width: 12rem;
		margin: 0;
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.setting {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.75rem;
		}
		.actions .na-btn {
			width: 100%;
		}
	}
</style>
