<script>
	import { CATEGORIES } from '#lib/shared/categories.js';
	import { firstCategoryWithEvents, formatEvents } from '#lib/shared/eventFormat.js';

	/** @type {{ events: Record<string, any[]>, savedAt: string | null }} */
	let { events, savedAt } = $props();

	const categories = CATEGORIES.filter((c) => !c.disabled);

	const groups = $derived(categories.map((c) => ({ ...c, items: formatEvents(events?.[c.slug]) })));
	const all = $derived(
		groups.flatMap((g) => g.items.map((e) => ({ ...e, cat: g }))).sort((a, b) => a.start - b.start)
	);
	const total = $derived(all.length);
	const summary = $derived(
		`${total} ${total > 1 ? 'mandats en ligne' : 'mandat en ligne'}` +
			(savedAt ? `, mis à jour le ${savedAt}` : '')
	);

	// Desktop : filtre par discipline (« Tous » par défaut).
	let filter = $state('all');
	const shown = $derived(filter === 'all' ? all : all.filter((e) => e.cat.slug === filter));

	// Mobile : tiroirs ; le premier qui contient des mandats est ouvert par défaut.
	const defaultOpen = $derived(firstCategoryWithEvents(categories, events));
</script>

<section id="mandats" class="mandates" aria-labelledby="mandats-titre">
	<div class="inner">
		<div class="title-row">
			<div>
				<h2 id="mandats-titre">Prochains mandats</h2>
				<p>{summary}</p>
			</div>
			<a class="crnata" href="https://www.crnata.fr/evenements/" rel="external"
				>Voir sur crnata.fr</a
			>
		</div>

		<!-- Desktop : filtres + liste -->
		<div class="desktop">
			<div class="filters" role="group" aria-label="Filtrer par discipline">
				<button type="button" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>
					Tous <span class="count">{total}</span>
				</button>
				{#each groups as g (g.slug)}
					<button
						type="button"
						aria-pressed={filter === g.slug}
						onclick={() => (filter = g.slug)}
						style="--c: {g.color}"
					>
						<span class="dot" aria-hidden="true"></span>{g.label}
						<span class="count">{g.items.length}</span>
					</button>
				{/each}
			</div>

			{#if shown.length === 0}
				<p class="empty">
					Aucun mandat publié pour l’instant dans cette discipline. Abonnez-vous pour être prévenu
					du premier.
				</p>
			{:else}
				<ul class="list">
					{#each shown as e, i (i)}
						<li class="item">
							{@render dateBlock(e)}
							<div class="place">
								<span class="city">{e.city}</span>
								{#if e.dep}<span class="dep">({e.dep})</span>{/if}
								{@render fftaBadge(e)}
								{#if e.rawDate}<span class="raw">{e.rawDate}</span>{/if}
							</div>
							<span class="tag" style="--c: {e.cat.color}; --bg: {e.cat.bg}">{e.cat.label}</span>
							{@render mandatLink(e)}
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<!-- Mobile : un tiroir par discipline -->
		<div class="mobile">
			{#each groups as g (g.slug)}
				<details class="drawer" open={g.slug === defaultOpen} style="--c: {g.color}; --bg: {g.bg}">
					<summary>
						<span class="dot" aria-hidden="true"></span>
						<span class="drawer-title">
							<span class="label">{g.label}</span>
							<span class="sub">{g.subtitle}</span>
						</span>
						<span class="badge" class:zero={g.items.length === 0}>{g.items.length}</span>
						<svg class="chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"
							><path d="M6 9l6 6 6-6" /></svg
						>
					</summary>
					<div class="drawer-body">
						{#if g.items.length === 0}
							<p class="empty small">
								Aucun mandat publié pour l’instant. Abonnez-vous pour être prévenu du premier.
							</p>
						{:else}
							<ul>
								{#each g.items as e, i (i)}
									<li class="row">
										{@render dateBlock(e)}
										<div class="place">
											<span class="city">{e.city}{e.dep ? ` (${e.dep})` : ''}</span>
											{@render fftaBadge(e)}
											{#if e.rawDate}<span class="raw">{e.rawDate}</span>{/if}
										</div>
										{@render mandatLink(e)}
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				</details>
			{/each}
		</div>
	</div>
</section>

{#snippet dateBlock(e)}
	<div class="date" aria-hidden={!e.days}>
		{#if e.days}
			<span class="days">{e.days}</span>
			<span class="month">{e.month}</span>
		{:else}
			<span class="days">—</span>
		{/if}
	</div>
{/snippet}

{#snippet fftaBadge(e)}
	{#if e.source === 'ffta'}
		<span class="ffta" title="Publié sur ffta.fr, pas encore sur crnata.fr">ffta.fr</span>
	{/if}
{/snippet}

{#snippet mandatLink(e)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe (crnata.fr ou ffta.fr) -->
	<a class="mandat" href={e.href} rel="external" aria-label="Mandat {e.city} {e.days} {e.month}">
		<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"
			><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path
				d="M14 3v6h6"
			/></svg
		>
		Mandat
	</a>
{/snippet}

<style>
	.mandates {
		margin: 0;
		background: #fff;
		border-top: 1px solid var(--na-border);
		border-bottom: 1px solid var(--na-border);
	}
	.inner {
		max-width: 1120px;
		margin: 0 auto;
		padding: 3.5rem 1.5rem;
	}
	.title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}
	h2 {
		margin: 0 0 0.375rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
		letter-spacing: -0.01em;
		color: var(--na-ink);
	}
	.title-row p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.crnata {
		font-weight: 500;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 1.5rem;
	}
	.filters button {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		width: auto;
		min-height: 2.75rem;
		margin: 0;
		padding: 0 1rem;
		border-radius: 6px;
		border: 1px solid var(--na-border-strong);
		background: #fff;
		color: var(--na-ink);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.filters button[aria-pressed='true'] {
		background: var(--na-ink);
		border-color: var(--na-ink);
		color: #fff;
	}
	.count {
		opacity: 0.7;
	}
	.dot {
		flex: 0 0 9px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--c);
	}
	.list {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.item {
		list-style: none;
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1.25rem;
		padding: 1rem 1.25rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
	}
	.date {
		flex: 0 0 76px;
		width: 76px;
		white-space: nowrap;
		text-align: center;
		padding: 0.625rem 0;
		border-radius: 6px;
		background: #eef3f9;
		display: flex;
		flex-direction: column;
	}
	.days {
		font-family: var(--na-font-title);
		font-size: 1.125rem;
		font-weight: 700;
		line-height: 1;
		color: var(--na-ink);
	}
	.month {
		margin-top: 0.25rem;
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		color: var(--na-primary);
	}
	.place {
		flex: 1 1 280px;
		min-width: 0;
	}
	.city {
		font-size: 1.0625rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.dep,
	.raw {
		margin-left: 0.375rem;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.ffta {
		display: inline-block;
		margin-left: 0.5rem;
		padding: 0.0625rem 0.4375rem;
		border: 1px solid var(--na-border);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--na-muted);
		vertical-align: middle;
	}
	.tag {
		flex: 0 0 auto;
		padding: 0.25rem 0.625rem;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 600;
		background: var(--bg);
		color: var(--c);
	}
	.mandat {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.75rem;
		padding: 0 1rem;
		border: 1px solid var(--na-primary);
		border-radius: 6px;
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: none;
	}
	.mandat svg,
	.chevron {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
	}
	.empty {
		margin: 0;
		padding: 2rem;
		text-align: center;
		border: 1px dashed var(--na-border-strong);
		border-radius: 8px;
		color: var(--na-muted);
	}
	.mobile {
		display: none;
	}

	@media (max-width: 720px) {
		.inner {
			padding: 1.75rem 1rem;
		}
		h2 {
			font-size: 1.5rem;
		}
		.desktop {
			display: none;
		}
		.mobile {
			display: flex;
			flex-direction: column;
			gap: 0.625rem;
		}
		.drawer {
			margin: 0;
			border: 1px solid var(--na-border);
			border-radius: 8px;
			overflow: hidden;
			background: #fff;
		}
		summary {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			min-height: 3.75rem;
			padding: 0 1rem;
			list-style: none;
			cursor: pointer;
			color: var(--na-ink);
		}
		.drawer[open] > summary {
			margin-bottom: 0;
		}
		summary::-webkit-details-marker {
			display: none;
		}
		summary::after {
			display: none;
		}
		.drawer-title {
			flex: 1;
			min-width: 0;
			display: flex;
			flex-direction: column;
		}
		.label {
			font-weight: 600;
			color: var(--na-ink);
		}
		.sub {
			font-size: 0.75rem;
			color: var(--na-muted);
		}
		.badge {
			min-width: 1.75rem;
			padding: 0.1875rem 0.5625rem;
			box-sizing: border-box;
			text-align: center;
			border-radius: 999px;
			font-size: 0.8125rem;
			font-weight: 600;
			background: var(--bg);
			color: var(--c);
		}
		.badge.zero {
			background: #eef1f6;
			color: var(--na-muted);
		}
		.chevron {
			flex: 0 0 18px;
			color: var(--na-muted);
			transition: transform 0.2s;
		}
		.drawer[open] .chevron {
			transform: rotate(180deg);
		}
		.drawer-body {
			border-top: 1px solid var(--na-border);
			padding: 0.5rem 0.75rem 0.75rem;
			background: #fafbfd;
		}
		.drawer-body ul {
			margin: 0;
			padding: 0;
		}
		.row {
			list-style: none;
			margin: 0;
			display: flex;
			align-items: center;
			gap: 0.75rem;
			padding: 0.75rem 0.25rem;
			border-bottom: 1px solid #eef1f6;
		}
		.row .date {
			flex-basis: 56px;
			width: 56px;
			padding: 0.4375rem 0;
		}
		.row .days {
			font-size: 0.9375rem;
		}
		.row .month {
			font-size: 0.6875rem;
		}
		.row .place {
			flex: 1;
		}
		.row .city {
			font-size: 0.9375rem;
		}
		/* Badge sous le nom de la ville, aligné à gauche. */
		.row .ffta {
			display: table;
			margin: 0.25rem 0 0;
		}
		.row .mandat {
			padding: 0 0.75rem;
			font-size: 0.8125rem;
		}
		.empty.small {
			padding: 1rem;
			border: 0;
			font-size: 0.875rem;
		}
	}
</style>
