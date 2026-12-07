<script>
	import { CATEGORIES } from '$lib/shared/categories.js';
	import EngagementGauge from './EngagementGauge.svelte';

	/**
	 * Détail d'un abonné : panneau à droite sur ordinateur, plein écran sur mobile.
	 * `actions` : boutons { label, danger?, onclick } affichés en bas.
	 */
	let { s, threshold, statusLabel, actions = [], busy = false, onclose } = $props();

	const cat = (slug) => CATEGORIES.find((c) => c.slug === slug);

	// Historique, du plus récent au plus ancien (dates déjà formatées par le serveur).
	const events = $derived(
		[
			s.anonymizedAt && { title: 'Anonymisé', date: s.anonymizedAt },
			s.unsubscribedAt && { title: 'Désinscription', date: s.unsubscribedAt },
			s.lastClickDate && {
				title: 'Dernier clic',
				extra: s.lastClickCategory ? ` sur un mandat ${s.lastClickCategory}` : '',
				date: `${s.lastClickDate}, ${s.lastClick}`
			},
			s.lastAlert && {
				title: `${s.alertsSinceClick} alerte${s.alertsSinceClick > 1 ? 's' : ''}`,
				extra: `${s.alertsSinceClick > 1 ? ' reçues' : ' reçue'}${s.lastClickDate ? ' depuis' : ''}`,
				date: `dernière le ${s.lastAlert}`
			},
			s.preferencesUpdatedAt && { title: 'Préférences modifiées', date: s.preferencesUpdatedAt },
			s.confirmedAt && { title: 'Inscription confirmée', date: s.confirmedAt },
			s.signedUpAt && { title: 'Inscription', date: s.signedUpAt, muted: true }
		].filter(Boolean)
	);

	let panel;
	$effect(() => {
		panel?.focus();
		const onkey = (e) => e.key === 'Escape' && onclose();
		window.addEventListener('keydown', onkey);
		return () => window.removeEventListener('keydown', onkey);
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={onclose}></div>
<div
	class="detail"
	role="dialog"
	aria-modal="true"
	aria-labelledby="detail-title"
	tabindex="-1"
	bind:this={panel}
>
	<button type="button" class="back" onclick={onclose}>‹ Abonnés</button>
	<div class="head">
		<div class="who">
			<h2 id="detail-title">{s.email}</h2>
			<span class="status status-{s.status}" class:anon={s.anonymized}>{statusLabel}</span>
		</div>
		<button type="button" class="close" aria-label="Fermer" onclick={onclose}>✕</button>
	</div>

	<div class="body">
		{#if s.status !== 'pending' && !s.anonymized}
			<section>
				<h3>Engagement</h3>
				<div class="kpis">
					<div class="kpi"><strong>{s.received}</strong><span>alertes reçues</span></div>
					<div class="kpi"><strong>{s.clicks}</strong><span>clics</span></div>
					<div class="kpi">
						<strong>{s.alertsSinceClick}/{threshold}</strong><span>sans clic</span>
					</div>
				</div>
				<div class="gauge">
					<EngagementGauge value={s.alertsSinceClick} {threshold} size="lg" />
				</div>
				<p class="note">
					Inactif après {threshold} alertes sans clic (réglable dans Paramètres).
				</p>
			</section>
		{/if}

		<section>
			<h3>Préférences</h3>
			<div class="pills">
				{#each s.categories as slug (slug)}
					{@const c = cat(slug)}
					<span class="pill" style="color: {c.color}; background: {c.bg}">{c.short}</span>
				{:else}
					<span class="note">Aucune discipline</span>
				{/each}
			</div>
			<dl>
				<dt>Départements</dt>
				<dd>{s.departmentsLabel || 'Toute la ligue'}</dd>
				<dt>Ligue</dt>
				<dd>Nouvelle-Aquitaine</dd>
			</dl>
		</section>

		<section class="last">
			<h3>Historique</h3>
			{#if events.length}
				<ul class="timeline">
					{#each events as e (e.title)}
						<li class:muted={e.muted}>
							<strong>{e.title}</strong>{e.extra ?? ''}
							<span>{e.date}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="note">Aucun évènement enregistré.</p>
			{/if}
		</section>
	</div>

	{#if actions.length}
		<div class="actions">
			{#each actions as a (a.label)}
				<button
					type="button"
					class="act"
					class:danger={a.danger}
					disabled={busy}
					onclick={a.onclick}>{a.label}</button
				>
			{/each}
		</div>
	{/if}
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 40;
		background: rgba(18, 35, 43, 0.18);
	}
	.detail {
		position: fixed;
		z-index: 41;
		top: 0;
		right: 0;
		bottom: 0;
		width: min(28rem, 100vw);
		display: flex;
		flex-direction: column;
		background: #fff;
		border-left: 1px solid var(--na-border);
		box-shadow: -16px 0 40px rgba(18, 35, 43, 0.1);
		outline: none;
	}
	.back {
		display: none;
	}
	.head {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 1.125rem 1.375rem;
		border-bottom: 1px solid var(--na-border);
	}
	.who {
		flex: 1;
		min-width: 0;
	}
	h2 {
		margin: 0 0 0.375rem;
		color: var(--na-ink);
		font:
			600 0.9375rem ui-monospace,
			SFMono-Regular,
			Menlo,
			monospace;
		overflow-wrap: anywhere;
	}
	.close {
		flex: 0 0 auto;
		width: 2.125rem;
		height: 2.125rem;
		margin: 0;
		padding: 0;
		border: 1px solid var(--na-border);
		border-radius: 6px;
		background: #fff;
		color: var(--na-muted);
	}
	.body {
		flex: 1;
		overflow: auto;
		padding: 0 1.375rem;
	}
	section {
		margin: 0;
		padding: 0.875rem 0;
		border-bottom: 1px solid #eef1f6;
	}
	section.last {
		border-bottom: 0;
	}
	h3 {
		margin: 0 0 0.625rem;
		color: var(--na-ink);
		font-family: var(--na-font-title);
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.kpi {
		display: flex;
		flex-direction: column;
		padding: 0.625rem;
		border-radius: 6px;
		background: var(--na-bg);
	}
	.kpi strong {
		font-family: var(--na-font-title);
		font-size: 1.375rem;
		color: var(--na-ink);
	}
	.kpi span,
	.note {
		margin: 0;
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.gauge {
		margin: 0.625rem 0 0.375rem;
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
	dl {
		display: grid;
		grid-template-columns: 7rem minmax(0, 1fr);
		gap: 0.375rem 0.625rem;
		margin: 0.625rem 0 0;
		font-size: 0.8125rem;
	}
	dt {
		margin: 0;
		color: var(--na-muted);
		font-weight: 400;
	}
	dd {
		margin: 0;
		color: var(--na-ink);
	}
	.timeline {
		margin: 0;
		padding: 0 0 0 0.875rem;
		border-left: 2px solid var(--na-border);
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.timeline li {
		position: relative;
		list-style: none;
		margin: 0;
		font-size: 0.8125rem;
		color: var(--na-ink);
	}
	.timeline li::before {
		content: '';
		position: absolute;
		left: -1.25rem;
		top: 0.25rem;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: #fff;
		border: 2px solid var(--na-primary);
	}
	.timeline li.muted::before {
		border-color: var(--na-border-strong);
	}
	.timeline span {
		display: block;
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.actions {
		display: flex;
		gap: 0.625rem;
		padding: 1rem 1.375rem;
		border-top: 1px solid var(--na-border);
	}
	.act {
		flex: 1;
		width: auto;
		min-height: 2.5rem;
		margin: 0;
		padding: 0 0.75rem;
		border: 1px solid var(--na-primary);
		border-radius: 6px;
		background: #fff;
		color: var(--na-primary);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.act.danger {
		border-color: #e3b3a6;
		color: #a8361b;
	}
	.status {
		display: inline-flex;
		padding: 0.125rem 0.625rem;
		border-radius: 999px;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--na-muted);
		background: #eef1f6;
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
	@media (max-width: 720px) {
		.scrim {
			display: none;
		}
		.detail {
			left: 0;
			width: 100vw;
			border: 0;
			box-shadow: none;
		}
		.back {
			display: block;
			width: auto;
			margin: 0;
			padding: 0.75rem 1rem 0;
			border: 0;
			background: none;
			color: var(--na-primary);
			font-weight: 600;
			text-align: left;
		}
		.head {
			padding: 0.5rem 1rem 0.875rem;
		}
		.body {
			padding: 0 1rem;
		}
		.actions {
			flex-direction: column;
			padding: 0.75rem 1rem;
		}
	}
</style>
