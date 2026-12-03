<script>
	import { resolve } from '$app/paths';
	import Panel from '$lib/components/Panel.svelte';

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
		<form method="POST" class="na-actions">
			<input type="hidden" name="t" value={result.token} />
			<button type="submit" class="na-btn-danger">Confirmer la désinscription</button>
			<a class="na-btn-secondary" href={resolve('/')}>Rester inscrit</a>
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
</style>
