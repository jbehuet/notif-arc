<script>
	import { invalidateAll } from '$app/navigation';
	import { CATEGORIES } from '$lib/shared/categories.js';
	import LastRun from '$lib/components/admin/LastRun.svelte';
	import EngagementGauge from '$lib/components/admin/EngagementGauge.svelte';
	import SubscriberDetail from '$lib/components/admin/SubscriberDetail.svelte';

	let { data } = $props();

	const STATUS = {
		confirmed: { label: 'Confirmé', dot: '#2f8f5b', action: 'Désinscrire' },
		pending: { label: 'En attente', dot: '#c98a1b', action: 'Relancer' },
		unsubscribed: { label: 'Désinscrit', dot: '#9aa8ad', action: 'Anonymiser', danger: true },
		// Supprimé sur demande : plus de donnée personnelle, plus d'action.
		anonymized: { label: 'Anonymisé', dot: '#9aa8ad' }
	};
	const statusOf = (s) => (s.anonymized ? STATUS.anonymized : STATUS[s.status]);
	const cat = (slug) => CATEGORIES.find((c) => c.slug === slug);
	const threshold = $derived(data.tracking.inactiveAlerts);

	const FILTERS = $derived([
		['all', 'Tous', data.meta.total],
		['confirmed', 'Confirmés', data.meta.confirmed],
		['pending', 'En attente', data.meta.pending],
		['unsubscribed', 'Désinscrits', data.meta.unsubscribed],
		['inactive', 'Inactifs', data.meta.inactive]
	]);
	const SORTS = {
		recent: { label: 'Inscription récente', fn: (a, b) => b.ts - a.ts },
		engagement: {
			label: 'Moins engagés d’abord',
			fn: (a, b) => b.alertsSinceClick - a.alertsSinceClick || b.ts - a.ts
		},
		lastClick: { label: 'Dernier clic', fn: (a, b) => b.lastClickTime - a.lastClickTime }
	};
	const PAGE = 50;

	let filter = $state('all');
	let sort = $state('recent');
	let q = $state('');
	let shown = $state(PAGE);
	let busy = $state('');
	let message = $state('');
	let selectedEmail = $state('');

	const rows = $derived(
		data.subscribers
			.filter(
				(s) =>
					(filter === 'all' || s.status === filter || (filter === 'inactive' && s.inactive)) &&
					(!q.trim() || s.email.includes(q.trim().toLowerCase()))
			)
			.sort(SORTS[sort].fn)
	);
	const visible = $derived(rows.slice(0, shown));
	const selected = $derived(data.subscribers.find((s) => s.email === selectedEmail));

	const stats = $derived([
		{ label: 'Confirmés', value: data.meta.confirmed, dot: STATUS.confirmed.dot },
		{ label: 'En attente', value: data.meta.pending, dot: STATUS.pending.dot },
		{ label: 'Désinscrits', value: data.meta.unsubscribed, dot: STATUS.unsubscribed.dot },
		{ label: 'Inactifs', value: data.meta.inactive, dot: '#c9472a' },
		{ label: 'Total', value: data.meta.total, dot: 'var(--na-ink)' }
	]);

	const CONFIRM = {
		confirmed: (e) => `Désinscrire ${e} ? Il ne recevra plus d’alertes.`,
		pending: (e) => `Renvoyer l’email de confirmation à ${e} ?`,
		unsubscribed: (e) =>
			`Anonymiser ${e} ? L’adresse est effacée définitivement. La ligne reste dans l’historique, sans donnée personnelle.`,
		preferences: (e) => `Envoyer à ${e} un email avec son lien « Gérer mes préférences » ?`
	};

	/** @param {'main' | 'preferences'} kind */
	async function act(s, kind = 'main') {
		const key = kind === 'preferences' ? 'preferences' : s.status;
		if (!window.confirm(CONFIRM[key](s.email))) return;
		busy = s.email;
		message = '';
		try {
			const res = await fetch('/api/subscribers', {
				method: key === 'unsubscribed' ? 'DELETE' : 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(
					key === 'unsubscribed'
						? { email: s.email }
						: key === 'preferences'
							? { email: s.email, action: 'preferences-link' }
							: { email: s.email, status: key === 'pending' ? 'pending' : 'unsubscribed' }
				)
			});
			if (!res.ok) throw new Error(String(res.status));
			message =
				{
					pending: `Email de confirmation renvoyé à ${s.email}.`,
					unsubscribed: 'Abonné anonymisé : son adresse est effacée.',
					preferences: `Lien des préférences envoyé à ${s.email}.`
				}[key] ?? 'Modification enregistrée.';
			if (key === 'unsubscribed') selectedEmail = '';
			await invalidateAll();
		} catch {
			message = 'L’action a échoué. Réessayez.';
		} finally {
			busy = '';
		}
	}

	function actionsFor(s) {
		const st = statusOf(s);
		const list = [];
		if (s.status === 'confirmed' && !s.anonymized) {
			list.push({ label: 'Envoyer les préférences', onclick: () => act(s, 'preferences') });
		}
		if (st?.action) list.push({ label: st.action, danger: st.danger, onclick: () => act(s) });
		return list;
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
			<input
				id="search"
				type="search"
				placeholder="Rechercher un email"
				bind:value={q}
				oninput={() => (shown = PAGE)}
			/>
			<div class="filters" aria-label="Filtrer par statut">
				{#each FILTERS as [key, label, n] (key)}
					<button
						type="button"
						class="chip"
						aria-pressed={filter === key}
						onclick={() => {
							filter = key;
							shown = PAGE;
						}}>{label} <span class="n">{n}</span></button
					>
				{/each}
			</div>
			<label class="sort">
				<span>Trier :</span>
				<select bind:value={sort}>
					{#each Object.entries(SORTS) as [key, o] (key)}
						<option value={key}>{o.label}</option>
					{/each}
				</select>
			</label>
		</div>

		{#if message}
			<p class="na-message info notice" role="status">{message}</p>
		{/if}

		<!-- Ordinateur : tableau ; un clic sur une ligne ouvre le détail. -->
		<div class="scroll desktop">
			<table>
				<thead>
					<tr>
						<th scope="col">Abonné</th>
						<th scope="col">Alertes</th>
						<th scope="col">Statut</th>
						<th scope="col">Engagement</th>
						<th scope="col" class="right">Action</th>
					</tr>
				</thead>
				<tbody>
					{#each visible as s (s.email)}
						{@const st = statusOf(s)}
						<tr class:sel={selectedEmail === s.email} onclick={() => (selectedEmail = s.email)}>
							<td>
								<button type="button" class="email" onclick={() => (selectedEmail = s.email)}
									>{s.email}</button
								>
								{#if s.date}<div class="small">Inscrit le {s.date}</div>{/if}
							</td>
							<td>
								<div class="pills">
									{#each s.categories as slug (slug)}
										{@const c = cat(slug)}
										<span class="pill" style="color: {c.color}; background: {c.bg}">{c.short}</span>
									{/each}
								</div>
								<div class="small">
									{s.departments.length ? `Dép. ${s.departments.join(', ')}` : 'Toute la ligue'}
								</div>
							</td>
							<td>
								<span class="status status-{s.status}" class:anon={s.anonymized}>{st?.label}</span>
							</td>
							<td class="eng">
								{#if s.anonymized}
									<span class="small">-</span>
								{:else if s.status === 'pending'}
									<span class="small">Pas encore confirmé</span>
								{:else}
									<div class="eng-text">
										Dernier clic {s.lastClick}
										{#if s.inactive}<span class="inactive">Inactif</span>{/if}
									</div>
									{#if s.status === 'confirmed'}
										<EngagementGauge value={s.alertsSinceClick} {threshold} />
										<div class="small">
											<strong>{s.alertsSinceClick} / {threshold}</strong> alertes sans clic
										</div>
									{/if}
								{/if}
							</td>
							<td class="right">
								{#if st?.action}
									<button
										type="button"
										class="action"
										class:danger={st.danger}
										disabled={busy === s.email}
										onclick={(e) => {
											e.stopPropagation();
											act(s);
										}}>{st.action}</button
									>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Mobile : cartes ; un appui ouvre le détail en plein écran. -->
		<ul class="cards mobile">
			{#each visible as s (s.email)}
				{@const st = statusOf(s)}
				<li>
					<button type="button" class="card" onclick={() => (selectedEmail = s.email)}>
						<span class="card-email">{s.email}</span>
						<span class="chev" aria-hidden="true">›</span>
						<span class="card-row">
							<span class="status status-{s.status}" class:anon={s.anonymized}>{st?.label}</span>
							{#if s.status === 'confirmed'}
								<EngagementGauge value={s.alertsSinceClick} {threshold} />
								<span class="small nowrap">{s.alertsSinceClick}/{threshold}</span>
							{/if}
							{#if s.inactive}<span class="inactive">Inactif</span>{/if}
						</span>
					</button>
				</li>
			{/each}
		</ul>

		{#if rows.length === 0}
			<p class="empty">Aucun abonné ne correspond à ces critères.</p>
		{/if}
		<div class="foot">
			<span>
				<span class="desktop-inline">Cliquez sur une ligne pour voir le détail.</span>
				« Anonymiser » (demande de suppression) efface l’adresse et garde la ligne dans l’historique.
			</span>
			{#if rows.length > shown}
				<button type="button" class="more" onclick={() => (shown += PAGE)}>
					{shown} sur {rows.length}, afficher plus
				</button>
			{/if}
		</div>
	</section>
</div>

{#if selected}
	<SubscriberDetail
		s={selected}
		{threshold}
		statusLabel={statusOf(selected)?.label}
		actions={actionsFor(selected)}
		busy={busy === selected.email}
		onclose={() => (selectedEmail = '')}
	/>
{/if}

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
		margin: 0 0 0.25rem;
		color: var(--na-ink);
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
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.stat {
		padding: 0.875rem 1rem;
		border: 1px solid var(--na-border);
		border-radius: 14px;
		background: #fff;
	}
	.stat-label {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.stat-value {
		margin-top: 0.25rem;
		font-family: var(--na-font-title);
		font-size: 1.75rem;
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
		gap: 0.625rem;
		padding: 0.875rem 1.125rem;
		border-bottom: 1px solid var(--na-border);
	}
	.toolbar input {
		flex: 1 1 220px;
		min-width: 0;
		height: 2.625rem;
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
		height: 2.625rem;
		margin: 0;
		padding: 0 0.75rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		background: #fff;
		color: var(--na-ink);
		font-size: 0.875rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.chip .n {
		opacity: 0.65;
		font-weight: 500;
	}
	.chip[aria-pressed='true'] {
		border-color: var(--na-ink);
		background: var(--na-ink);
		color: #fff;
	}
	.sort {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin: 0;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.sort select {
		width: auto;
		height: 2.625rem;
		margin: 0;
		padding: 0 2.25rem 0 0.75rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 10px;
		color: var(--na-ink);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.notice {
		margin: 1rem 1.25rem 0;
	}
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		min-width: 900px;
		margin: 0;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	th {
		padding: 0.625rem 0.875rem;
		background: #fafbfb;
		color: var(--na-muted);
		font-size: 0.8125rem;
		font-weight: 600;
		text-align: left;
		border: 0;
	}
	td {
		padding: 0.75rem 0.875rem;
		border: 0;
		border-top: 1px solid #eef2f1;
		vertical-align: middle;
	}
	tbody tr {
		cursor: pointer;
	}
	tbody tr:hover td {
		background: #fafcfb;
	}
	tr.sel td {
		background: #f2f8f7;
	}
	tr.sel td:first-child {
		box-shadow: inset 3px 0 var(--na-teal);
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
		width: auto;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--na-ink);
		font:
			0.8125rem ui-monospace,
			SFMono-Regular,
			Menlo,
			monospace;
		text-align: left;
	}
	.email:focus-visible {
		outline: 3px solid color-mix(in srgb, var(--na-teal) 45%, transparent);
		outline-offset: 2px;
	}
	.small {
		margin-top: 0.125rem;
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.small strong {
		color: var(--na-ink);
	}
	.nowrap {
		white-space: nowrap;
	}
	.pills {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	.pill {
		padding: 0.0625rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.status {
		display: inline-flex;
		padding: 0.125rem 0.625rem;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.status-confirmed {
		color: #1f5e40;
		background: #e2f2e8;
	}
	.status-pending {
		color: #8a5508;
		background: #fbefd9;
	}
	.status-unsubscribed {
		color: var(--na-muted);
		background: #eef2f1;
	}
	.status.anon {
		font-style: italic;
	}
	.eng {
		min-width: 11rem;
	}
	.eng-text {
		margin-bottom: 0.375rem;
		font-size: 0.8125rem;
		color: var(--na-text-2);
	}
	.inactive {
		display: inline-flex;
		margin-left: 0.25rem;
		padding: 0.0625rem 0.5rem;
		border-radius: 999px;
		background: #fbe9e4;
		color: #8a2a12;
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.action {
		width: 7.75rem;
		min-height: 2.375rem;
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
	.mobile {
		display: none;
	}
	.empty {
		margin: 0;
		padding: 2rem;
		text-align: center;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding: 0.75rem 1.25rem;
		border-top: 1px solid var(--na-border);
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.more {
		width: auto;
		margin: 0;
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 8px;
		background: #fff;
		color: var(--na-ink);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (max-width: 1100px) {
		.stats {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.5rem;
		}
		.stat:last-child {
			grid-column: 1 / -1;
		}
		.stat-value {
			font-size: 1.375rem;
		}
		.toolbar {
			padding: 0.75rem;
		}
		/* Filtres sur une ligne qui défile. */
		.filters {
			flex-wrap: nowrap;
			width: 100%;
			overflow-x: auto;
			scrollbar-width: none;
			mask-image: linear-gradient(to right, #000 85%, transparent);
		}
		.filters::-webkit-scrollbar {
			display: none;
		}
		.chip {
			flex: 0 0 auto;
			height: 2.25rem;
		}
		.chip:last-child {
			margin-right: 1.5rem;
		}
		.sort,
		.sort select {
			width: 100%;
		}
		.sort select {
			flex: 1;
		}
		.desktop,
		.desktop-inline {
			display: none;
		}
		.mobile {
			display: block;
			margin: 0;
			padding: 0;
		}
		.cards li {
			list-style: none;
			margin: 0;
			border-top: 1px solid #eef2f1;
		}
		.card {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: center;
			gap: 0.5rem 0.75rem;
			width: 100%;
			margin: 0;
			padding: 0.875rem 1rem;
			border: 0;
			background: none;
			color: var(--na-ink);
			text-align: left;
		}
		.card-email {
			font:
				0.8125rem ui-monospace,
				SFMono-Regular,
				Menlo,
				monospace;
			overflow-wrap: anywhere;
		}
		.chev {
			color: var(--na-muted);
			font-size: 1.25rem;
		}
		.card-row {
			grid-column: 1 / -1;
			display: flex;
			align-items: center;
			gap: 0.625rem;
		}
		.foot {
			padding: 0.75rem 1rem;
		}
	}
</style>
