<script>
	import { enhance } from '$app/forms';
	import { CATEGORIES } from '#lib/shared/categories.js';

	let { data, form } = $props();

	const categories = CATEGORIES.filter((c) => !c.disabled);
	const STATUS = {
		crnata: { label: 'Mandat CRNATA', short: 'Mandat CRNATA' },
		ffta: { label: 'Mandat sur ffta.fr seulement', short: 'Mandat ffta.fr' },
		waiting: { label: 'Pas encore de mandat', short: 'Pas de mandat' },
		cancelled: { label: 'Annulée', short: 'Annulée' }
	};

	let discipline = $state('suivies');
	let status = $state('all');
	let refreshing = $state(false);

	const tracked = $derived(data.items.filter((i) => i.category));
	const rows = $derived(
		data.items.filter(
			(i) =>
				(discipline === 'suivies'
					? i.category
					: discipline === 'autres'
						? !i.category
						: i.category === discipline) &&
				(status === 'all' || i.status === status)
		)
	);
	const count = (s) => tracked.filter((i) => i.status === s).length;
	const errorDeps = $derived(Object.keys(data.errors));
	// Départements en erreur, regroupés par message.
	const errorGroups = $derived(
		Object.entries(
			Object.entries(data.errors).reduce((acc, [dep, message]) => {
				(acc[message] ??= []).push(dep);
				return acc;
			}, /** @type {Record<string, string[]>} */ ({}))
		)
	);
	const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
</script>

<svelte:head>
	<title>Calendrier FFTA - Admin NotifArc</title>
</svelte:head>

<div class="page">
	<div class="head">
		<div>
			<h1>Calendrier FFTA</h1>
			<p class="sub">
				Compétitions à venir de la ligue sur ffta.fr, rapprochées des mandats CRNATA. Mode test :
				visible uniquement ici, aucun email envoyé.
			</p>
		</div>
		<form
			method="POST"
			action="?/refresh"
			use:enhance={() => {
				refreshing = true;
				return async ({ update }) => {
					await update({ reset: false });
					refreshing = false;
				};
			}}
		>
			<button type="submit" class="na-btn-secondary" disabled={refreshing}>
				{refreshing ? 'Lecture de ffta.fr…' : 'Actualiser maintenant'}
			</button>
		</form>
	</div>

	<div class="run" class:ko={errorDeps.length > 0} role="status">
		{#if !data.fetchedAt}
			<p>Pas encore de lecture : elle a lieu chaque matin, ou avec « Actualiser maintenant ».</p>
		{:else}
			<p>
				Dernière lecture : <strong>{data.fetchedAt}</strong>,
				{12 - errorDeps.length} départements sur 12 lus, {plural(
					data.items.length,
					'compétition',
					'compétitions'
				)} à venir.
			</p>
			{#each errorGroups as [message, deps] (message)}
				<p>Non {deps.length > 1 ? 'lus' : 'lu'} : {deps.join(', ')} ({message}).</p>
			{/each}
			{#if errorDeps.length}
				<p class="hint">
					Leur lecture précédente reste affichée ; « Actualiser maintenant » les relit en priorité.
				</p>
			{/if}
		{/if}
		{#if form?.refreshed}
			<p class="done">
				Actualisé : {plural(form.read, 'département lu', 'départements lus')}.
			</p>
		{/if}
	</div>

	<div class="tiles">
		<div class="tile"><span>Compétitions suivies</span><strong>{tracked.length}</strong></div>
		<div class="tile">
			<span><span class="dot crnata"></span>Mandat CRNATA</span><strong>{count('crnata')}</strong>
		</div>
		<div class="tile">
			<span><span class="dot ffta"></span>Mandat ffta.fr seulement</span><strong
				>{count('ffta')}</strong
			>
		</div>
		<div class="tile">
			<span><span class="dot waiting"></span>Pas encore de mandat</span><strong
				>{count('waiting')}</strong
			>
		</div>
		<div class="tile">
			<span><span class="dot cancelled"></span>Annulées</span><strong>{count('cancelled')}</strong>
		</div>
	</div>

	<section class="box">
		<div class="filters">
			<label>
				Discipline
				<select bind:value={discipline}>
					<option value="suivies">Disciplines suivies</option>
					{#each categories as c (c.slug)}
						<option value={c.slug}>{c.label}</option>
					{/each}
					<option value="autres">Autres (loisirs, jeunes…)</option>
				</select>
			</label>
			<label>
				Mandat
				<select bind:value={status}>
					<option value="all">Tous</option>
					{#each Object.entries(STATUS) as [key, s] (key)}
						<option value={key}>{s.label}</option>
					{/each}
				</select>
			</label>
		</div>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">Dates</th>
						<th scope="col">Compétition</th>
						<th scope="col" class="hide-sm">Discipline</th>
						<th scope="col">Mandat</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as i (i.id)}
						<tr class:cancelled={i.status === 'cancelled'}>
							<td class="nowrap">{i.day}</td>
							<td class="what">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers ffta.fr -->
								<a href={i.url} target="_blank" rel="external noopener"
									>{i.place || i.name}{i.dep ? ` (${i.dep})` : ''}</a
								>
								<small>{i.name}</small>
							</td>
							<td class="hide-sm">
								{#if i.color}<span class="cat-dot" style="background: {i.color}"
									></span>{/if}{i.categoryLabel ?? i.discipline}
							</td>
							<td>
								<span class="badge {i.status}">{STATUS[i.status].short}</span>
								{#if i.status === 'crnata'}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
									<a class="small" href={i.crnataHref} target="_blank" rel="external noopener"
										>Voir</a
									>
								{:else if i.status === 'ffta'}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- PDF sur ffta.fr -->
									<a class="small" href={i.mandateUrl} target="_blank" rel="external noopener"
										>PDF</a
									>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if rows.length === 0}
			<p class="empty">Aucune compétition pour ces filtres.</p>
		{/if}
		<p class="foot">
			« Mandat ffta.fr seulement » : le mandat est sur ffta.fr mais n’a pas été retrouvé sur
			crnata.fr (pas encore publié par la ligue, ou lieu écrit différemment). Le rapprochement se
			fait par discipline, date de début et lieu.
		</p>
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
	}
	h1 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
		color: var(--na-ink);
	}
	.sub {
		margin: 0;
		max-width: 44rem;
		color: var(--na-muted);
	}
	.head form {
		margin: 0;
	}
	.head button {
		width: auto;
		margin: 0;
	}
	.run {
		margin: 0;
		padding: 0.75rem 1rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
		background: #fff;
		font-size: 0.9375rem;
	}
	.run.ko {
		border-color: #e3b3a6;
		background: #fbe9e4;
		color: #8a2a12;
	}
	.run p {
		margin: 0;
	}
	.run p + p {
		margin-top: 0.375rem;
	}
	.hint {
		font-size: 0.875rem;
		opacity: 0.85;
	}
	.done {
		color: #1f5e40;
		font-weight: 600;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.tile {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.375rem;
		padding: 0.875rem 1rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
		background: #fff;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.tile strong {
		flex-basis: 100%;
		font-family: var(--na-font-title);
		font-size: 1.75rem;
		color: var(--na-ink);
	}
	.dot {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.375rem;
		border-radius: 50%;
		vertical-align: 0.1em;
	}
	.dot.crnata {
		background: #2f8f5b;
	}
	.dot.ffta {
		background: var(--na-primary);
	}
	.dot.waiting {
		background: #c98a1b;
	}
	.dot.cancelled {
		background: #c9472a;
	}
	.box {
		margin: 0;
		border: 1px solid var(--na-border);
		border-radius: 8px;
		background: #fff;
		overflow: hidden;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.25rem;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid var(--na-border);
	}
	.filters label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--na-text-2);
	}
	.filters select {
		width: auto;
		margin: 0;
		padding-top: 0.4rem;
		padding-bottom: 0.4rem;
		font-size: 0.9375rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		margin: 0;
		font-size: 0.9375rem;
	}
	th {
		background: #fafbfd;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	th,
	td {
		padding: 0.75rem 1.25rem;
		border-bottom: 1px solid #eef1f6;
		vertical-align: middle;
	}
	.nowrap {
		white-space: nowrap;
	}
	.what a {
		font-weight: 600;
		color: var(--na-ink);
		text-decoration: none;
	}
	.what a:hover {
		text-decoration: underline;
	}
	.what small {
		display: block;
		color: var(--na-muted);
		font-size: 0.8125rem;
	}
	tr.cancelled .what a {
		text-decoration: line-through;
		color: var(--na-muted);
	}
	.cat-dot {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.4rem;
		border-radius: 50%;
		vertical-align: middle;
	}
	.badge {
		display: inline-block;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.badge.crnata {
		background: #e2f2e8;
		color: #1f5e40;
	}
	.badge.ffta {
		background: #e4ecf7;
		color: var(--na-primary-dark);
	}
	.badge.waiting {
		background: #fbefd9;
		color: #8a5508;
	}
	.badge.cancelled {
		background: #fbe9e4;
		color: #8a2a12;
	}
	.small {
		margin-left: 0.375rem;
		font-size: 0.8125rem;
	}
	.empty,
	.foot {
		margin: 0;
		padding: 1rem 1.25rem;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.foot {
		border-top: 1px solid var(--na-border);
	}
	@media (max-width: 900px) {
		.tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.tiles .tile:first-child {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.hide-sm {
			display: none;
		}
		th,
		td {
			padding: 0.625rem 0.75rem;
		}
	}
</style>
