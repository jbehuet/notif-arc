<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	const isHome = $derived(page.route.id === '/');
</script>

<header class="site-header">
	<div class="inner">
		<a href={resolve('/')} class="brand">
			<img src="/notif-arc-logo-512.png" alt="" width="56" height="56" />
			<span class="name">NotifArc</span>
			<small>Ne manquez plus aucune compétition.</small>
		</a>
		<nav aria-label="Navigation principale">
			{#if isHome}<a href="#mandats">Mandats</a>{/if}
		</nav>
	</div>
</header>

<style>
	.site-header {
		background: var(--na-night);
		color: #fff;
	}
	/* Liseré aux couleurs de la cible. */
	.site-header::before {
		content: '';
		display: block;
		height: 6px;
		background: var(--na-stripe);
	}
	.inner {
		max-width: 1120px;
		margin: 0 auto;
		padding: 0.875rem 1.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
	}
	.brand {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		column-gap: 0.875rem;
		text-decoration: none;
		color: #fff;
	}
	.brand:hover {
		color: #fff;
	}
	/* Logo dans une pastille blanche : lisible sur le bandeau. */
	.brand img {
		grid-row: 1 / span 2;
		width: 56px;
		height: 56px;
		padding: 5px;
		border-radius: 50%;
		background: #fff;
	}
	.name {
		align-self: end;
		font-family: var(--na-font-title);
		font-weight: 700;
		font-size: 2rem;
		line-height: 1;
	}
	.brand small {
		align-self: start;
		margin-top: 0.125rem;
		font-size: 0.9375rem;
		color: #b9c4d6;
	}
	nav {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		font-weight: 500;
	}
	nav a {
		color: #fff;
		text-decoration: none;
	}
	nav a:hover {
		text-decoration: underline;
	}
	@media (max-width: 480px) {
		.inner {
			padding: 0.75rem 1rem;
		}
		.brand {
			column-gap: 0.75rem;
		}
		.brand img {
			width: 48px;
			height: 48px;
			padding: 4px;
		}
		.name {
			font-size: 1.625rem;
		}
		.brand small {
			font-size: 0.8125rem;
		}
		nav {
			display: none;
		}
	}
</style>
