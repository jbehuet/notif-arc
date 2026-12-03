<script>
	import { invalidateAll } from '$app/navigation';
	import { CATEGORIES } from '$lib/shared/categories.js';
	import { firstCategoryWithEvents, formatEvents } from '$lib/shared/eventFormat.js';

	let { data } = $props();

	const categories = CATEGORIES.filter((c) => !c.disabled);
	let picked = $state(null);
	const current = $derived(
		picked ?? firstCategoryWithEvents(categories, data.events) ?? categories[0].slug
	);
	const rows = $derived(formatEvents(data.events[current]));
	let busy = $state('');
	let message = $state('');

	async function remove(e) {
		const place = e.dep ? `${e.city} (${e.dep})` : e.city;
		if (
			!window.confirm(
				`Retirer ${place} de la liste ? S’il est toujours en ligne sur crnata.fr, il sera de nouveau détecté comme nouveau et les abonnés seront alertés.`
			)
		)
			return;
		busy = e.href;
		message = '';
		try {
			const res = await fetch('/api/events', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ category: current, url: e.href })
			});
			if (!res.ok) throw new Error(String(res.status));
			message = `${place} retiré de la liste.`;
			await invalidateAll();
		} catch {
			message = 'L’action a échoué. Réessayez.';
		} finally {
			busy = '';
		}
	}
</script>

<svelte:head>
	<title>Mandats - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="layout">
	<div class="main">
		<div>
			<h1>Mandats</h1>
			<p class="sub">
				Source : crnata.fr{#if data.savedAt}, mis à jour le {data.savedAt}{/if}
			</p>
		</div>

		<div class="tabs" aria-label="Disciplines">
			{#each categories as c (c.slug)}
				<button
					type="button"
					class="chip"
					aria-pressed={c.slug === current}
					onclick={() => (picked = c.slug)}
				>
					<span class="dot" style="background: {c.color}"></span>
					{c.label}
					<span class="count">{(data.events[c.slug] ?? []).length}</span>
				</button>
			{/each}
		</div>

		<section class="box">
			{#if message}
				<p class="na-message info notice" role="status">{message}</p>
			{/if}
			<div class="scroll">
				<table>
					<thead>
						<tr>
							<th scope="col">Dates</th>
							<th scope="col">Lieu</th>
							<th scope="col">Mandat</th>
							<th scope="col" class="right">Action</th>
						</tr>
					</thead>
					<tbody>
						<!-- clé = index : un même lien peut apparaître deux fois côté CRNATA -->
						{#each rows as e, i (i)}
							<tr>
								<td class="nowrap">{e.days ? `${e.days} ${e.month}` : e.rawDate}</td>
								<td class="place">{e.dep ? `${e.city} (${e.dep})` : e.city}</td>
								<td>
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
									<a href={e.href} target="_blank" rel="external noopener">Voir sur crnata.fr</a>
								</td>
								<td class="right">
									<button
										type="button"
										class="action danger"
										disabled={busy === e.href}
										onclick={() => remove(e)}>Retirer</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if rows.length === 0}
				<p class="empty">Aucun mandat publié dans cette discipline.</p>
			{/if}
			<p class="foot">
				« Retirer » enlève le mandat de la liste. S’il est toujours en ligne sur crnata.fr, il sera
				de nouveau détecté comme nouveau au passage suivant, et les abonnés seront alertés.
			</p>
		</section>
	</div>

	<aside class="box runs">
		<h2>Dernières vérifications</h2>
		<p class="sub">Toutes les 6 h, historique de 48 h</p>
		{#if data.runs.length}
			<ol>
				{#each data.runs as r (r.time)}
					<li>
						<span class="run-dot" class:ko={!r.ok}></span>
						<div>
							<div class="when">{r.when}</div>
							<div class="text">{r.text}</div>
						</div>
					</li>
				{/each}
			</ol>
		{:else}
			<p class="empty-runs">Aucun passage enregistré.</p>
		{/if}
	</aside>
</div>

<style>
	.layout {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 1.5rem;
	}
	.main {
		flex: 999 1 620px;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}
	h1,
	h2 {
		color: var(--na-ink);
	}
	h1 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
	}
	.sub {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		width: auto;
		min-height: 2.75rem;
		margin: 0;
		padding: 0 0.875rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		background: #fff;
		color: var(--na-ink);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.chip[aria-pressed='true'] {
		border-color: var(--na-ink);
		background: var(--na-ink);
		color: #fff;
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.count {
		opacity: 0.7;
	}
	.box {
		margin: 0;
		border: 1px solid var(--na-border);
		border-radius: 16px;
		background: #fff;
		overflow: hidden;
	}
	.notice {
		margin: 1rem 1.25rem;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		min-width: 560px;
		margin: 0;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	th {
		padding: 0.75rem;
		background: #fafbfb;
		color: var(--na-muted);
		font-weight: 600;
		text-align: left;
		border: 0;
	}
	td {
		padding: 0.75rem;
		border: 0;
		border-top: 1px solid #eef2f1;
		vertical-align: middle;
	}
	th:first-child,
	td:first-child {
		padding-left: 1.25rem;
	}
	th:last-child,
	td:last-child {
		padding-right: 1.25rem;
	}
	.right {
		text-align: right;
	}
	.nowrap {
		white-space: nowrap;
	}
	.place {
		font-weight: 600;
	}
	td a {
		color: var(--na-teal);
	}
	.action {
		width: auto;
		min-height: 2.5rem;
		margin: 0;
		padding: 0 0.875rem;
		border: 1px solid #e3b3a6;
		border-radius: 10px;
		background: #fff;
		color: #a8361b;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.empty {
		margin: 0;
		padding: 2rem;
		text-align: center;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.foot {
		margin: 0;
		padding: 0.875rem 1.25rem;
		border-top: 1px solid var(--na-border);
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--na-muted);
	}
	.runs {
		flex: 1 1 300px;
		min-width: 0;
		padding: 1.25rem;
	}
	h2 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 1.25rem;
		font-weight: 600;
	}
	.runs .sub {
		margin-bottom: 1rem;
		font-size: 0.8125rem;
	}
	ol {
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
	}
	li {
		list-style: none;
		display: flex;
		gap: 0.75rem;
		margin: 0;
	}
	.run-dot {
		flex: 0 0 10px;
		width: 10px;
		height: 10px;
		margin-top: 0.3rem;
		border-radius: 50%;
		background: #2f8f5b;
	}
	.run-dot.ko {
		background: #c9472a;
	}
	.when {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.text {
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--na-muted);
	}
	.empty-runs {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
	}
</style>
