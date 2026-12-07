<script>
	import { resolve } from '$app/paths';
	import Panel from '#lib/components/Panel.svelte';
	import { UNSUBSCRIBE_REASONS } from '#lib/shared/unsubscribeReasons.js';

	let { data, form } = $props();

	// Après envoi du formulaire, on affiche le résultat de l'action ; sinon celui du chargement.
	const result = $derived(form ?? data);
</script>

<svelte:head>
	<title>Se désinscrire - NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<Panel title="Se désinscrire">
	{#if result.status === 'confirm'}
		<p>
			Voulez-vous vraiment ne plus recevoir les alertes NotifArc à l’adresse
			<strong>{result.email}</strong> ?
		</p>
		<form method="POST">
			<input type="hidden" name="t" value={result.token} />
			<fieldset class="reasons">
				<legend>Pourquoi partez-vous ? <span>(facultatif)</span></legend>
				{#each UNSUBSCRIBE_REASONS as r (r.key)}
					<label><input type="radio" name="motif" value={r.key} /> {r.label}</label>
				{/each}
			</fieldset>
			<div class="na-actions">
				<button type="submit" class="na-btn-danger">Confirmer la désinscription</button>
				<a class="na-btn-secondary" href={resolve('/')}>Rester inscrit</a>
			</div>
		</form>
	{:else}
		<p class="na-message" class:ok={result.status !== 'error'} class:ko={result.status === 'error'}>
			{result.message}
		</p>
		<div class="na-actions">
			<a class="na-btn-secondary" href={resolve('/')}>Retour à l’accueil</a>
		</div>
	{/if}
</Panel>

<style>
	p {
		margin: 0;
	}
	form {
		margin: 0;
	}
	.reasons {
		margin: 0.75rem 0 1.5rem;
		padding: 0;
		border: 0;
	}
	.reasons legend {
		margin-bottom: 0.5rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.reasons legend span {
		font-weight: 400;
		color: var(--na-muted);
	}
	.reasons label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0 0 0.4rem;
	}
	.reasons input {
		margin: 0;
	}
</style>
