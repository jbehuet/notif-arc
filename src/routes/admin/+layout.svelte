<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	let { children } = $props();

	// Mobile : l'onglet actif reste visible dans la barre qui défile.
	function showActive(nav) {
		$effect(() => {
			void page.url.pathname;
			nav
				.querySelector('[aria-current="page"]')
				?.scrollIntoView({ block: 'nearest', inline: 'center' });
		});
	}

	// Rubriques ; « sub » : onglets secondaires affichés en haut de la rubrique.
	const links = [
		{ href: '/admin/subscribers', label: 'Abonnés' },
		{
			href: '/admin/events',
			label: 'Mandats',
			sub: [
				{ href: '/admin/events', label: 'Mandats CRNATA' },
				{ href: '/admin/calendar', label: 'Calendrier FFTA' }
			]
		},
		{ href: '/admin/activity', label: 'Statistiques' },
		{ href: '/admin/announce', label: 'Messages' },
		{ href: '/admin/settings', label: 'Paramètres' }
	];
	const isIn = (href) => page.url.pathname.startsWith(href);
	const inSection = (l) => (l.sub ?? [l]).some((s) => isIn(s.href));
	const section = $derived(links.find(inSection));
</script>

<div class="admin">
	{#if page.data.admin}
		<header class="admin-header">
			<div class="inner">
				<a class="brand" href={resolve('/admin/subscribers')}>
					<img src="/notif-arc-logo-512.png" alt="" width="32" height="32" />
					<span>NotifArc</span>
					<span class="badge">Admin</span>
				</a>
				<nav aria-label="Administration" use:showActive>
					{#each links as l (l.href)}
						<a href={resolve(l.href)} aria-current={inSection(l) ? 'page' : undefined}>{l.label}</a>
					{/each}
				</nav>
				<form method="POST" action={resolve('/admin/logout')}>
					<button
						type="submit"
						class="logout"
						title={page.data.admin.email}
						aria-label="Déconnexion"
					>
						<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
						</svg>
						<span class="logout-label">Déconnexion</span>
					</button>
				</form>
			</div>
		</header>
		{#if page.data.alertsPaused}
			<div class="paused" role="status">
				Alertes de mandats en pause : aucun email n’est envoyé aux abonnés.
				<a href={resolve('/admin/settings')}>Reprendre</a>
			</div>
		{/if}
		{#if page.data.fftaStaleDays !== null && page.data.fftaStaleDays !== undefined && !isIn('/admin/calendar')}
			<div class="stale-calendar" role="status">
				{page.data.fftaStaleDays === Infinity
					? 'Calendrier FFTA pas encore importé.'
					: `Calendrier FFTA pas mis à jour depuis ${page.data.fftaStaleDays} jours.`}
				<a href={resolve('/admin/calendar')}>Mettre à jour</a>
			</div>
		{/if}
		<main class="admin-main">
			{#if section?.sub}
				<nav class="subnav" aria-label={section.label}>
					{#each section.sub as s (s.href)}
						<a href={resolve(s.href)} aria-current={isIn(s.href) ? 'page' : undefined}>{s.label}</a>
					{/each}
				</nav>
			{/if}
			{@render children()}
		</main>
	{:else}
		{@render children()}
	{/if}
</div>

<style>
	.admin {
		flex: 1;
		min-height: 100vh;
		background: var(--na-bg);
		color: var(--na-ink);
	}
	.admin-header {
		background: var(--na-night);
	}
	/* Liseré aux couleurs de la cible, comme sur le site. */
	.admin-header::before {
		content: '';
		display: block;
		height: 4px;
		background: var(--na-stripe);
	}
	.brand img {
		padding: 3px;
		border-radius: 50%;
		background: #fff;
	}
	.inner {
		max-width: 1200px;
		margin: 0 auto;
		padding: 0.6rem 1.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.5rem;
	}
	@media (min-width: 721px) {
		/* Une seule ligne : logo, onglets, déconnexion. */
		.inner {
			flex-wrap: nowrap;
		}
		/* Écran moyen : les onglets défilent plutôt que de pousser la déconnexion. */
		nav {
			min-width: 0;
			overflow-x: auto;
			scrollbar-width: none;
		}
		nav a {
			flex: 0 0 auto;
		}
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		text-decoration: none;
		color: #fff;
		font-family: var(--na-font-title);
		font-size: 1.25rem;
		font-weight: 700;
	}
	.badge {
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		background: #fff;
		color: var(--na-night);
		font-family: inherit;
		font-size: 0.6875rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	nav {
		flex: 1;
		display: flex;
		justify-content: flex-start;
		gap: 0.25rem;
	}
	nav a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 0.75rem;
		border-radius: 6px;
		color: #c7d0de;
		font-size: 0.9375rem;
		font-weight: 500;
		text-decoration: none;
	}
	nav a:hover {
		color: #fff;
	}
	nav a[aria-current='page'] {
		background: rgba(255, 255, 255, 0.14);
		color: #fff;
		font-weight: 600;
	}
	form {
		margin: 0;
	}
	.logout {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		width: auto;
		min-height: 2.75rem;
		margin: 0;
		padding: 0 0.25rem;
		border: 0;
		background: none;
		color: #c7d0de;
		font-size: 0.875rem;
		font-weight: 500;
	}
	.logout:hover {
		color: #fff;
	}
	.logout svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
	}
	.paused {
		padding: 0.625rem 1.5rem;
		background: #fbefd9;
		color: #8a5508;
		font-size: 0.875rem;
		font-weight: 600;
		text-align: center;
	}
	.stale-calendar {
		padding: 0.5rem 1.5rem;
		background: #eef3f9;
		color: var(--na-primary-dark);
		font-size: 0.875rem;
		text-align: center;
	}
	.stale-calendar a {
		margin-left: 0.5rem;
		color: inherit;
		font-weight: 600;
	}
	.paused a {
		margin-left: 0.5rem;
		color: inherit;
	}
	@media (max-width: 480px) {
		.logout-label {
			display: none;
		}
		.logout {
			padding: 0 0.5rem;
		}
		.logout svg {
			width: 20px;
			height: 20px;
		}
	}
	/* Onglets secondaires d'une rubrique (ex. Mandats CRNATA / Calendrier FFTA). */
	.subnav {
		display: flex;
		gap: 0.25rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 0 1.5rem;
		padding: 0.25rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
		background: #fff;
		overflow-x: auto;
	}
	.subnav a {
		flex: 0 0 auto;
		padding: 0.4rem 0.875rem;
		border-radius: 6px;
		color: var(--na-text-2);
		font-size: 0.9375rem;
		font-weight: 500;
		text-decoration: none;
	}
	.subnav a:hover {
		color: var(--na-ink);
	}
	.subnav a[aria-current='page'] {
		background: var(--na-primary);
		color: #fff;
		font-weight: 600;
	}
	.admin-main {
		max-width: 1200px;
		margin: 0 auto;
		padding: 2rem 1.5rem 3rem;
	}
	@media (max-width: 720px) {
		.inner {
			padding: 0.5rem 1rem;
		}
		form {
			margin-left: auto;
		}
		/* Onglets sur une ligne ; défilement horizontal si l'écran est trop étroit. */
		nav {
			order: 3;
			flex-basis: 100%;
			gap: 0.125rem;
			margin: 0 -1rem;
			padding: 0 1rem 0.25rem;
			overflow-x: auto;
			scrollbar-width: none;
			/* Fondu à droite : on voit qu'il reste des onglets. */
			mask-image: linear-gradient(to right, #000 85%, transparent);
		}
		nav::-webkit-scrollbar {
			display: none;
		}
		nav a:last-child {
			margin-right: 1.5rem;
		}
		nav a {
			flex: 0 0 auto;
			min-height: 2.5rem;
			padding: 0 0.625rem;
			font-size: 0.875rem;
		}
		.admin-main {
			padding: 1.25rem 0.75rem 2rem;
		}
	}
</style>
