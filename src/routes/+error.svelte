<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Panel from '#lib/components/Panel.svelte';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Page introuvable' : 'Erreur'} - NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<Panel
	title={notFound ? 'Page introuvable' : 'Une erreur est survenue'}
	subtitle={notFound
		? 'Cette adresse ne correspond à aucune page de NotifArc.'
		: 'Veuillez réessayer dans quelques instants.'}
>
	<div class="na-actions">
		<a class="na-btn" href={resolve('/')}>Retour à l’accueil</a>
	</div>
</Panel>
