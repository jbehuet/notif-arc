<script>
	import { enhance } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { CATEGORIES } from '#lib/shared/categories.js';
	import { firstCategoryWithEvents, formatEvents } from '#lib/shared/eventFormat.js';

	let { data, form } = $props();
	let verifying = $state(false);
	// Bloc replié par défaut, ouvert pendant et après un test.
	let checkOpen = $state(false);
	const report = $derived(form?.report ?? null);
	const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

	const categories = CATEGORIES.filter((c) => !c.disabled);
	let picked = $state(null);
	const current = $derived(
		picked ?? firstCategoryWithEvents(categories, data.events) ?? categories[0].slug
	);
	const rows = $derived(formatEvents(data.events[current]));
	const currentCategory = $derived(categories.find((c) => c.slug === current));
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
			await refreshAll();
		} catch {
			message = 'L’action a échoué. Réessayez.';
		} finally {
			busy = '';
		}
	}
</script>

<svelte:head>
	<title>Mandats CRNATA - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="layout">
	<div class="main">
		<div class="head">
			<div>
				<h1>Mandats CRNATA</h1>
				<p class="sub">
					Source : crnata.fr{#if data.savedAt}, mis à jour le {data.savedAt}{/if}
				</p>
			</div>
			<div class="picker">
				<label for="discipline">Discipline</label>
				<div class="select">
					<span class="dot" style="background: {currentCategory?.color}" aria-hidden="true"></span>
					<select
						id="discipline"
						value={current}
						onchange={(e) => (picked = e.currentTarget.value)}
					>
						{#each categories as c (c.slug)}
							<option value={c.slug}>{c.label} ({(data.events[c.slug] ?? []).length})</option>
						{/each}
					</select>
				</div>
			</div>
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
							<th scope="col" class="hide-sm">Mandat</th>
							<th scope="col" class="right">Action</th>
						</tr>
					</thead>
					<tbody>
						<!-- clé = index : un même lien peut apparaître deux fois côté CRNATA -->
						{#each rows as e, i (i)}
							<tr>
								<td class="nowrap">{e.days ? `${e.days} ${e.month}` : e.rawDate}</td>
								<td class="place">
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
									<a href={e.href} target="_blank" rel="external noopener"
										>{e.dep ? `${e.city} (${e.dep})` : e.city}</a
									>
								</td>
								<td class="hide-sm">
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
									<a href={e.href} target="_blank" rel="external noopener" class="nowrap"
										>Voir le mandat</a
									>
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

	<aside class="side">
		<details class="box check" bind:open={checkOpen}>
			<summary><h2>Tester la récupération</h2></summary>
			<div class="check-body" aria-live="polite">
				<p class="sub">
					Lit crnata.fr comme la vérification automatique, sans rien enregistrer ni envoyer.
				</p>
				<form
					method="POST"
					action="?/verify"
					use:enhance={() => {
						verifying = true;
						return async ({ update }) => {
							await update({ reset: false, refreshAll: false });
							verifying = false;
							checkOpen = true;
						};
					}}
				>
					<button type="submit" class="na-btn-secondary" disabled={verifying}>
						{verifying ? 'Vérification en cours…' : 'Vérifier maintenant'}
					</button>
				</form>
				{#if report}
					<div class="report" class:ko={!report.ok}>
						<p class="report-head">
							<span class="state" class:ko={!report.ok}
								>{report.ok ? 'Tout fonctionne' : 'À regarder'}</span
							>
							<span class="when">{report.when}, {(report.ms / 1000).toFixed(1)} s</span>
						</p>
						<ul>
							{#each report.results as r (r.slug)}
								<li>
									<div class="run-head">
										<strong>{r.label}</strong>
										<span class="state" class:ko={!r.ok}>{r.ok ? 'OK' : 'Erreur'}</span>
									</div>
									{#if r.message}
										<p class="text ko-text">{r.message}</p>
									{/if}
									{#if r.ok || r.count}
										<p class="text">
											{r.count === 0
												? 'Aucun mandat en ligne'
												: plural(r.count, 'mandat lu', 'mandats lus')}
											({plural(r.pages, 'page', 'pages')}),
											{r.newCount === 0
												? 'aucun nouveau'
												: plural(r.newCount, 'nouveau', 'nouveaux')}
										</p>
									{/if}
									{#if r.noDate}
										<p class="text ko-text">
											{plural(r.noDate, 'mandat', 'mandats')} sans titre ou sans date : la page CRNATA
											a peut-être changé.
										</p>
									{/if}
									{#if r.newEvents.length}
										<ul class="new">
											{#each r.newEvents as e (e.href)}
												<li>{e.title} <span>{e.date.replace(/^[\s-]+/, '')}</span></li>
											{/each}
										</ul>
									{/if}
								</li>
							{/each}
						</ul>
						<p class="text">Les nouveaux mandats seront envoyés au prochain passage automatique.</p>
					</div>
				{/if}
			</div>
		</details>

		<section class="box runs">
			<h2>Dernières vérifications</h2>
			<p class="sub">Toutes les 6 h, 48 h d’historique.</p>
			{#if data.runs.length}
				<ol>
					{#each data.runs as r (r.time)}
						<li>
							<div class="run-head">
								<span class="when">{r.when}</span>
								<span class="state" class:ko={!r.ok}>{r.ok ? 'OK' : 'Erreur'}</span>
							</div>
							<p class="text">{r.text}</p>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="empty-runs">Aucun passage enregistré.</p>
			{/if}
		</section>
	</aside>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 20rem;
		align-items: start;
		gap: 1.5rem;
	}
	.main {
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
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
	}
	.picker label {
		display: block;
		margin: 0 0 0.375rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--na-muted);
	}
	.select {
		position: relative;
		display: flex;
		align-items: center;
	}
	.select .dot {
		position: absolute;
		left: 0.875rem;
		pointer-events: none;
	}
	.select select {
		min-width: 15rem;
		min-height: 2.75rem;
		margin: 0;
		padding: 0 2.5rem 0 2rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 6px;
		background-color: #fff;
		color: var(--na-ink);
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.box {
		margin: 0;
		border: 1px solid var(--na-border);
		border-radius: 8px;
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
		background: #fafbfd;
		color: var(--na-muted);
		font-weight: 600;
		text-align: left;
		border: 0;
	}
	td {
		padding: 0.75rem;
		border: 0;
		border-top: 1px solid #eef1f6;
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
	.place a {
		color: var(--na-ink);
		text-decoration: none;
	}
	.place a:hover {
		text-decoration: underline;
	}
	td a {
		color: var(--na-primary);
	}
	.action {
		width: auto;
		min-height: 2.5rem;
		margin: 0;
		padding: 0 0.875rem;
		border: 1px solid #e3b3a6;
		border-radius: 6px;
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
	.side {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		min-width: 0;
	}
	.runs {
		min-width: 0;
		padding: 1.25rem 1.25rem 0.5rem;
	}
	.check {
		padding: 0;
	}
	.check summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin: 0;
		padding: 1rem 1.25rem;
		list-style: none;
		cursor: pointer;
	}
	.check summary::-webkit-details-marker {
		display: none;
	}
	/* Chevron (remplace celui de Pico) : vers le bas fermé, vers le haut ouvert. */
	.check summary::after {
		content: '';
		flex: none;
		float: none;
		width: 0.5rem;
		height: 0.5rem;
		margin: 0 0.25rem 0.25rem 0;
		border-right: 2px solid var(--na-muted);
		border-bottom: 2px solid var(--na-muted);
		background: none;
		transform: rotate(45deg);
		transition: transform 0.15s ease;
	}
	.check[open] summary::after {
		margin: 0.25rem 0.25rem 0 0;
		transform: rotate(-135deg);
	}
	.check summary h2 {
		margin: 0;
	}
	.check summary:hover h2 {
		color: var(--na-primary);
	}
	.check summary:focus-visible {
		outline: 2px solid var(--na-primary);
		outline-offset: -2px;
		border-radius: 8px;
	}
	.check-body {
		padding: 0 1.25rem 1.25rem;
	}
	.check .sub {
		margin-bottom: 0.875rem;
		font-size: 0.8125rem;
	}
	.check form {
		margin: 0;
	}
	.check button {
		width: 100%;
		margin: 0;
	}
	.report {
		margin-top: 1rem;
		padding-top: 0.75rem;
		border-top: 1px solid var(--na-border);
	}
	.report-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin: 0 0 0.25rem;
	}
	.report-head .when {
		font-size: 0.8125rem;
		font-weight: 400;
		color: var(--na-muted);
	}
	.report ul {
		margin: 0;
		padding: 0;
	}
	.report li strong {
		font-size: 0.875rem;
	}
	.ko-text {
		color: #8a2a12;
	}
	.new li {
		padding: 0.25rem 0 0;
		border: 0;
		font-size: 0.8125rem;
	}
	.new li span {
		color: var(--na-muted);
	}
	h2 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 1.125rem;
		font-weight: 600;
	}
	.runs .sub {
		margin-bottom: 0.75rem;
		font-size: 0.8125rem;
	}
	ol {
		margin: 0;
		padding: 0;
	}
	li {
		list-style: none;
		margin: 0;
		padding: 0.75rem 0;
		border-top: 1px solid #eef1f6;
	}
	.run-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.when {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.state {
		padding: 0.0625rem 0.5rem;
		border-radius: 999px;
		background: #e2f2e8;
		color: #1f5e40;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.state.ko {
		background: #fbe9e4;
		color: #8a2a12;
	}
	.text {
		margin: 0.25rem 0 0;
		font-size: 0.8125rem;
		line-height: 1.45;
		color: var(--na-muted);
	}
	.empty-runs {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.picker,
		.select select {
			width: 100%;
		}
		/* Sur mobile : dates, lieu et action ; le lieu mène au mandat. */
		table {
			min-width: 0;
		}
		.hide-sm {
			display: none;
		}
	}
</style>
