<script>
	import { resolve } from '$app/paths';
	import Panel from '#lib/components/Panel.svelte';

	let { data } = $props();
	const ok = $derived(data.status !== 'error');
</script>

<svelte:head>
	<title>{data.title} - NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<Panel title={data.title}>
	<p class="na-message" class:ok class:ko={!ok}>
		{data.message}
		{#if data.email}<br /><strong>{data.email}</strong>{/if}
	</p>
	<div class="na-actions">
		<a class="na-btn" href={resolve('/')}>Retour à l’accueil</a>
	</div>
</Panel>
