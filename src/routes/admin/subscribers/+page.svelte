<script>
	import { invalidateAll } from '$app/navigation';
	import { CATEGORIES } from '$lib/shared/categories.js';
	import LastRun from '$lib/components/admin/LastRun.svelte';

	let { data } = $props();

	const STATUS = {
		confirmed: { label: 'Confirmé', dot: '#2f8f5b', action: 'Désinscrire' },
		pending: { label: 'En attente', dot: '#c98a1b', action: 'Relancer' },
		unsubscribed: { label: 'Désinscrit', dot: '#9aa8ad', action: 'Anonymiser', danger: true },
		// Supprimé sur demande : plus de donnée personnelle, plus d'action.
		anonymized: { label: 'Anonymisé', dot: '#9aa8ad' }
	};
	const statusOf = (s) => (s.anonymized ? STATUS.anonymized : STATUS[s.status]);
	const FILTERS = [
		['all', 'Tous'],
		['confirmed', 'Confirmés'],
		['pending', 'En attente'],
		['unsubscribed', 'Désinscrits'],
		['inactive', `Inactifs (${data.tracking.inactiveDays} j)`]
	];
	const cat = (slug) => CATEGORIES.find((c) => c.slug === slug);

	let filter = $state('all');
	let q = $state('');
	let busy = $state('');
	// Mobile : abonné dont le détail est déplié.
	let openEmail = $state('');
	let message = $state('');

	const rows = $derived(
		data.subscribers.filter(
			(s) =>
				(filter === 'all' || s.status === filter || (filter === 'inactive' && s.inactive)) &&
				(!q.trim() || s.email.includes(q.trim().toLowerCase()))
		)
	);
	const stats = $derived([
		{ label: 'Confirmés', value: data.meta.confirmed, dot: STATUS.confirmed.dot },
		{ label: 'En attente', value: data.meta.pending, dot: STATUS.pending.dot },
		{ label: 'Désinscrits', value: data.meta.unsubscribed, dot: STATUS.unsubscribed.dot },
		{ label: 'Total', value: data.meta.total, dot: 'var(--na-ink)' }
	]);

	const CONFIRM = {
		confirmed: (e) => `Désinscrire ${e} ? Il ne recevra plus d’alertes.`,
		pending: (e) => `Renvoyer l’email de confirmation à ${e} ?`,
		unsubscribed: (e) =>
			`Anonymiser ${e} ? L’adresse est effacée définitivement. La ligne reste dans l’historique, sans donnée personnelle.`
	};

	async function act(s) {
		if (!window.confirm(CONFIRM[s.status](s.email))) return;
		busy = s.email;
		message = '';
		try {
			const res = await fetch('/api/subscribers', {
				method: s.status === 'unsubscribed' ? 'DELETE' : 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(
					s.status === 'unsubscribed'
						? { email: s.email }
						: { email: s.email, status: s.status === 'pending' ? 'pending' : 'unsubscribed' }
				)
			});
			if (!res.ok) throw new Error(String(res.status));
			message =
				s.status === 'pending'
					? `Email de confirmation renvoyé à ${s.email}.`
					: s.status === 'unsubscribed'
						? 'Abonné anonymisé : son adresse est effacée.'
						: 'Modification enregistrée.';
			await invalidateAll();
		} catch {
			message = 'L’action a échoué. Réessayez.';
		} finally {
			busy = '';
		}
	}
</script>

<svelte:head>
	<title>Abonnés - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="page">
	<div class="title">
		<div>
			<h1>Abonnés</h1>
			<p>
				Ligue Nouvelle-Aquitaine.
				{data.tracking.since
					? `Clics suivis depuis le ${data.tracking.since}.`
					: 'Aucun clic enregistré pour l’instant.'}
			</p>
		</div>
		<LastRun run={data.lastRun} />
	</div>

	<div class="stats">
		{#each stats as s (s.label)}
			<div class="stat">
				<div class="stat-label"><span class="dot" style="background: {s.dot}"></span>{s.label}</div>
				<div class="stat-value">{s.value}</div>
			</div>
		{/each}
	</div>

	<section class="box">
		<div class="toolbar">
			<label for="search" class="visually-hidden">Rechercher un email</label>
			<input id="search" type="search" placeholder="Rechercher un email" bind:value={q} />
			<div class="filters" aria-label="Filtrer par statut">
				{#each FILTERS as [key, label] (key)}
					<button
						type="button"
						class="chip"
						aria-pressed={filter === key}
						onclick={() => (filter = key)}>{label}</button
					>
				{/each}
			</div>
		</div>

		{#if message}
			<p class="na-message info notice" role="status">{message}</p>
		{/if}

		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">Email</th>
						<th scope="col" class="hide-sm">Disciplines</th>
						<th scope="col">Statut</th>
						<th scope="col" class="hide-sm">Inscription</th>
						<th scope="col" class="hide-sm">Activité</th>
						<th scope="col" class="right">Action</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as s, i (s.email)}
						{@const st = statusOf(s)}
						<tr>
							<td class="email">
								<span class="email-text">{s.email}</span>
								<!-- Mobile : l'email déplie le détail (disciplines, départements…). -->
								<button
									type="button"
									class="toggle"
									aria-expanded={openEmail === s.email}
									aria-controls="details-{i}"
									onclick={() => (openEmail = openEmail === s.email ? '' : s.email)}
								>
									<span>{s.email}</span>
									<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
										><path d="M6 9l6 6 6-6" /></svg
									>
								</button>
							</td>
							<td class="hide-sm">
								<div class="pills">
									{#each s.categories as slug (slug)}
										{@const c = cat(slug)}
										<span class="pill" style="color: {c.color}; background: {c.bg}">{c.short}</span>
									{/each}
								</div>
								{#if s.departments.length}
									<div class="deps" title="Départements choisis">
										Dép. {s.departments.join(', ')}
									</div>
								{/if}
							</td>
							<td>
								<span class="status status-{s.status}" class:anon={s.anonymized}
									>{st?.label ?? s.status}</span
								>
							</td>
							<td class="muted hide-sm">{s.date}</td>
							<td class="hide-sm nowrap" class:muted={!s.inactive}>
								{#if s.inactive}<span class="inactive">Inactif</span
									>{:else if s.anonymized}-{:else}{s.lastClick}{/if}
							</td>
							<td class="right">
								{#if st?.action}
									<button
										type="button"
										class="action"
										class:danger={st.danger}
										disabled={busy === s.email}
										onclick={() => act(s)}>{st.action}</button
									>
								{/if}
							</td>
							{#if openEmail === s.email}
								<td class="details" id="details-{i}">
									<div class="pills">
										{#each s.categories as slug (slug)}
											{@const c = cat(slug)}
											<span class="pill" style="color: {c.color}; background: {c.bg}"
												>{c.label}</span
											>
										{:else}
											<span class="muted">Aucune discipline</span>
										{/each}
									</div>
									<dl>
										<dt>Départements</dt>
										<dd>{s.departmentsLabel || 'Toute la ligue'}</dd>
										<dt>Inscription</dt>
										<dd>{s.date || '-'}</dd>
										<dt>Activité</dt>
										<dd>{s.inactive ? 'Inactif' : s.lastClick}</dd>
									</dl>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if rows.length === 0}
			<p class="empty">Aucun abonné ne correspond à ces critères.</p>
		{/if}
		<p class="foot">
			« Anonymiser » (demande de suppression) efface l’adresse définitivement et garde la ligne dans
			l’historique, sans donnée personnelle. Une confirmation est demandée avant chaque action.
		</p>
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.75rem;
	}
	h1 {
		color: var(--na-ink);
	}
	h1 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
	}
	.title p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 1rem;
	}
	.stat {
		padding: 1.125rem 1.25rem;
		border: 1px solid var(--na-border);
		border-radius: 14px;
		background: #fff;
	}
	.stat-label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.stat-value {
		margin-top: 0.375rem;
		font-family: var(--na-font-title);
		font-size: 2.125rem;
		font-weight: 700;
	}
	.box {
		margin: 0;
		border: 1px solid var(--na-border);
		border-radius: 16px;
		background: #fff;
		overflow: hidden;
	}
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid var(--na-border);
	}
	.toolbar input {
		flex: 1 1 260px;
		min-width: 0;
		min-height: 2.75rem;
		margin: 0;
		padding: 0 0.875rem 0 2.5rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		background-position: center left 0.875rem;
		font-size: 0.9375rem;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.chip {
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
	.notice {
		margin: 1rem 1.25rem 0;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		min-width: 860px;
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
	.email {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.8125rem;
	}
	.toggle,
	.details {
		display: none;
	}
	.muted {
		color: var(--na-muted);
	}
	.nowrap {
		white-space: nowrap;
	}
	.inactive {
		display: inline-flex;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		background: #fbe9e4;
		color: #8a2a12;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.pills {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	.deps {
		margin-top: 0.25rem;
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.pill {
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.status {
		display: inline-flex;
		padding: 0.1875rem 0.625rem;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.status-confirmed {
		color: #1f5e40;
		background: #e2f2e8;
	}
	.status-pending {
		color: #8a5508;
		background: #fbefd9;
	}
	.status.anon {
		font-style: italic;
	}
	.status-unsubscribed {
		color: var(--na-muted);
		background: #eef2f1;
	}
	.action {
		width: 7.75rem;
		min-height: 2.5rem;
		margin: 0;
		padding: 0 0.75rem;
		border: 1px solid var(--na-teal);
		border-radius: 10px;
		background: #fff;
		color: var(--na-teal);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.action.danger {
		border-color: #e3b3a6;
		color: #a8361b;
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
		color: var(--na-muted);
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.625rem;
		}
		.stat-value {
			font-size: 1.625rem;
		}
		/* Sur mobile : une carte par abonné, email sur toute la largeur, puis statut et
		   action sur la même ligne. */
		table {
			min-width: 0;
		}
		thead,
		.hide-sm {
			display: none;
		}
		tbody tr {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: center;
			gap: 0.5rem 0.75rem;
			padding: 0.875rem 1.25rem;
			border-top: 1px solid #eef2f1;
		}
		tbody td {
			padding: 0;
			border: 0;
		}
		td.email {
			grid-column: 1 / -1;
			font-size: 0.875rem;
		}
		.email-text {
			display: none;
		}
		.toggle {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.5rem;
			width: 100%;
			margin: 0;
			padding: 0;
			border: 0;
			background: none;
			color: var(--na-ink);
			font: inherit;
			text-align: left;
		}
		.toggle span {
			min-width: 0;
			overflow-wrap: anywhere;
		}
		.toggle svg {
			flex: 0 0 auto;
			fill: none;
			stroke: var(--na-muted);
			stroke-width: 2;
			transition: transform 0.15s;
		}
		.toggle[aria-expanded='true'] svg {
			transform: rotate(180deg);
		}
		.toggle:focus-visible {
			outline: 3px solid color-mix(in srgb, var(--na-teal) 45%, transparent);
			outline-offset: 2px;
		}
		tbody td.details {
			display: block;
			grid-column: 1 / -1;
			margin-top: 0.25rem;
			padding: 0.75rem;
			border-radius: 10px;
			background: var(--na-bg);
		}
		dl {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			gap: 0.25rem 0.75rem;
			margin: 0.625rem 0 0;
			font-size: 0.8125rem;
		}
		dt {
			margin: 0;
			color: var(--na-muted);
			font-weight: 500;
		}
		dd {
			margin: 0;
			color: var(--na-ink);
		}
		td:first-child,
		td:last-child {
			padding: 0;
		}
		.action {
			width: auto;
			min-width: 7.5rem;
		}
	}
</style>
