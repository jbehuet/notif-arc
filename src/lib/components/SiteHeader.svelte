<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	const isHome = $derived(page.route.id === '/');
</script>

<header class="site-header">
	<div class="inner">
		<a href={resolve('/')} class="brand">
			<span class="name">
				<img src="/notif-arc-logo-512.png" alt="" width="64" height="64" />
				<span>NotifArc</span>
			</span>
			<small>Ne manquez plus aucune compétition.</small>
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
		flex-direction: column;
		text-decoration: none;
		color: var(--na-brand);
	}
	.brand:hover {
		color: var(--na-brand);
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.125rem;
		margin-left: -0.5rem;
	}
	.brand small {
		margin-top: -0.25rem;
		font-size: 0.9375rem;
		color: var(--na-muted);
	}
	.name span {
		font-family: var(--na-font-title);
		font-weight: 700;
		font-size: 2rem;
		line-height: 1;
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
		.brand img {
			width: 48px;
			height: 48px;
		}
		.name {
			margin-left: -0.375rem;
		}
		.name span {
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
