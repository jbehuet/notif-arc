<script>
	import { resolve } from '$app/paths';
	export let data;
	export let form;

	// Après envoi du formulaire, on affiche le résultat de l'action ; sinon celui du chargement.
	$: result = form ?? data;
</script>

<main class="container">
	<article>
		<header>
			<strong>Se désinscrire</strong>
			<span>🚫</span>
		</header>
		{#if result.status === 'confirm'}
			<p>
				Voulez-vous vraiment ne plus recevoir les alertes NotifArc à l’adresse
				<strong>{result.email}</strong> ?
			</p>
			<form method="POST">
				<input type="hidden" name="t" value={result.token} />
				<button type="submit">Confirmer la désinscription</button>
			</form>
			<a href={resolve('/')} role="button" class="outline">Rester inscrit</a>
		{:else}
			<p class={result.status}>
				{result.message}
			</p>
			<a href={resolve('/')} role="button" class="outline">Retour à l’accueil</a>
		{/if}
	</article>
</main>
