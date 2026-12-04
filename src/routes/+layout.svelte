<script>
	import { page } from '$app/state';
	// Polices hébergées sur le site (pas d'appel à Google Fonts).
	import '@fontsource/inter/latin-400.css';
	import '@fontsource/inter/latin-500.css';
	import '@fontsource/inter/latin-600.css';
	import '@fontsource/outfit/latin-500.css';
	import '@fontsource/outfit/latin-600.css';
	import '@fontsource/outfit/latin-700.css';
	import '$styles/main.scss';
	import SiteHeader from '$lib/components/SiteHeader.svelte';
	import SiteFooter from '$lib/components/SiteFooter.svelte';

	let { data, children } = $props();

	// La page d'accueil gère sa propre largeur (sections pleine largeur).
	const isHome = $derived(page.route.id === '/');
	// L'administration a son propre en-tête (src/routes/admin/+layout.svelte).
	const isAdmin = $derived(page.route.id?.startsWith('/admin') ?? false);
</script>

<div class="site">
	{#if !data.runtime.isProduction}
		<div class="env-banner" role="note">
			{#if data.runtime.context === 'preview-donnees-prod'}
				Preview avec une <strong>copie</strong> des données de production (<code
					>{data.runtime.storeName}</code
				>) · la production n’est pas modifiée · emails écrits dans les logs, non envoyés
			{:else}
				Environnement de test ({data.runtime.context}) — données :
				<code>{data.runtime.storeName}</code>
				· emails écrits dans les logs, non envoyés
			{/if}
		</div>
	{/if}

	{#if isAdmin}
		{@render children()}
	{:else}
		<SiteHeader />

		<main class:container={!isHome}>
			{@render children()}
		</main>

		<SiteFooter />
	{/if}
</div>
