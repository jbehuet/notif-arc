<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	const isHome = $derived(page.route.id === '/');
</script>

<header class="site-header">
	<div class="inner">
		<a href={resolve('/')} class="brand">
			<img src="/notif-arc-logo-512.png" alt="" width="36" height="36" />
			<span>NotifArc</span>
		</a>
		<nav aria-label="Navigation principale">
			{#if isHome}<a href="#mandats">Mandats</a>{/if}
			<span class="league" title="Ligue suivie">Nouvelle-Aquitaine</span>
		</nav>
	</div>
</header>

<style>
	.site-header {
		background: #fff;
		border-bottom: 1px solid var(--na-border);
	}
	.inner {
		max-width: 1120px;
		margin: 0 auto;
		padding: 0.75rem 1.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		text-decoration: none;
		color: var(--na-ink);
	}
	.brand span {
		font-family: var(--na-font-title);
		font-weight: 700;
		font-size: 1.375rem;
		letter-spacing: -0.01em;
	}
	nav {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		font-weight: 500;
	}
	nav a {
		color: var(--na-ink);
		text-decoration: none;
	}
	.league {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 0.875rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		font-size: 0.9375rem;
	}
	@media (max-width: 480px) {
		.inner {
			padding: 0.625rem 1rem;
		}
		.brand span {
			font-size: 1.25rem;
		}
		nav a {
			display: none;
		}
	}
</style>
