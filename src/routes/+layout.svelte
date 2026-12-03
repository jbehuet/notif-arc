<script>
	import { resolve } from '$app/paths';
	import '$styles/main.scss';
	export let data;
</script>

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

<header class="container">
	<nav>
		<ul>
			<li class="logo">
				<a href={resolve('/')} class="item-center"
					><img src="/notif-arc-logo-512.png" width="68" /><strong>NotifArc</strong></a
				>
				<small>Ne manquez plus aucune compétition.</small>
			</li>
		</ul>
	</nav>
</header>

<main class="container">
	<slot />
	<footer class="container" style="text-align: right;">
		<small
			>par <a href="mailto:jbehuet@gmail.com">Jerome B.</a> © {new Date().getFullYear()} — NotifArc
			v0.3.1</small
		>
	</footer>
</main>
