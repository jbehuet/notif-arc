<script>
	import BarChart from '$lib/components/admin/BarChart.svelte';

	let { data } = $props();

	const pct = (n) => (data.active.confirmed ? Math.round((n / data.active.confirmed) * 100) : 0);
	const tiles = $derived([
		{ label: 'Actifs sur 30 jours', value: data.active.d30 },
		{ label: 'Actifs sur 90 jours', value: data.active.d90 }
	]);
</script>

<svelte:head>
	<title>Activité - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="page">
	<div>
		<h1>Activité du site</h1>
		<p class="sub">
			{data.trackingSince
				? `Clics sur les liens des emails, suivis depuis le ${data.trackingSince}.`
				: 'Aucun clic enregistré pour l’instant : le suivi commence avec les prochains emails.'}
		</p>
	</div>

	<section class="box">
		<h2>Abonnés actifs</h2>
		<p class="sub">Abonnés confirmés ayant cliqué sur au moins un mandat dans la période.</p>
		<div class="tiles">
			{#each tiles as t (t.label)}
				<div class="tile">
					<div class="tile-label">{t.label}</div>
					<div class="tile-value">{pct(t.value)} %</div>
					<div class="meter" aria-hidden="true">
						<span style="width: {pct(t.value)}%"></span>
					</div>
					<div class="tile-sub">{t.value} sur {data.active.confirmed} confirmés</div>
				</div>
			{/each}
			<div class="tile">
				<div class="tile-label">Inactifs</div>
				<div class="tile-value">{data.active.inactive}</div>
				<div class="tile-sub">
					{data.inactiveAlerts} alertes reçues ou plus depuis leur dernier clic.
				</div>
			</div>
		</div>
	</section>

	<div class="grid">
		<section class="box">
			<h2>Clics par semaine</h2>
			<p class="sub">
				12 dernières semaines, {data.weeksTotal}
				{data.weeksTotal > 1 ? 'clics' : 'clic'}.
			</p>
			{#if data.weeksTotal === 0}
				<p class="empty">
					Aucun clic sur la période. Les clics sont comptés à partir des emails envoyés après la
					mise en place du suivi.
				</p>
			{:else}
				<BarChart items={data.weeks} title="Clics par semaine" unit="clics" unitOne="clic" />
			{/if}
			<h3>Clics par discipline</h3>
			<ul class="cats">
				{#each data.clicksByCategory as c (c.slug)}
					<li>
						<span class="cat-label">{c.label}</span>
						<span class="cat-bar" aria-hidden="true">
							<span style="width: {data.weeksTotal ? (c.count / data.weeksTotal) * 100 : 0}%"
							></span>
						</span>
						<strong>{c.count}</strong>
					</li>
				{/each}
			</ul>
		</section>

		<section class="box">
			<h2>Inscriptions par mois</h2>
			<p class="sub">Inscriptions confirmées, 12 derniers mois, {data.monthsTotal} au total.</p>
			{#if data.monthsTotal === 0}
				<p class="empty">Aucune inscription confirmée sur la période.</p>
			{:else}
				<BarChart
					items={data.months}
					title="Inscriptions confirmées par mois"
					unit="inscriptions"
					unitOne="inscription"
				/>
			{/if}
			<h3>Abonnés confirmés par discipline</h3>
			<ul class="cats">
				{#each data.followersByCategory as c (c.slug)}
					<li>
						<span class="cat-label">{c.label}</span>
						<span class="cat-bar" aria-hidden="true">
							<span
								style="width: {data.active.confirmed
									? (c.count / data.active.confirmed) * 100
									: 0}%"
							></span>
						</span>
						<strong>{c.count}</strong>
					</li>
				{/each}
			</ul>
			<p class="note">Un abonné peut suivre plusieurs disciplines.</p>
		</section>
	</div>

	<div class="grid">
		<section class="box">
			<h2>Mandats publiés par mois</h2>
			<p class="sub">12 derniers mois, détail par discipline au survol.</p>
			{#if data.mandatesByMonth.every((m) => m.count === 0)}
				<p class="empty">
					Pas encore de statistique : elles sont enregistrées à partir de maintenant.
				</p>
			{:else}
				<BarChart
					items={data.mandatesByMonth}
					title="Mandats publiés par mois"
					unit="mandats"
					unitOne="mandat"
				/>
			{/if}
		</section>
		<section class="box">
			<h2>Alertes envoyées par mois</h2>
			<p class="sub">Emails d’alerte envoyés aux abonnés, 12 derniers mois.</p>
			{#if data.alertsByMonth.every((m) => m.count === 0)}
				<p class="empty">
					Pas encore de statistique : elles sont enregistrées à partir de maintenant.
				</p>
			{:else}
				<BarChart
					items={data.alertsByMonth}
					title="Alertes envoyées par mois"
					unit="alertes"
					unitOne="alerte"
				/>
			{/if}
		</section>
	</div>

	<section class="box">
		<h2>Historique mensuel</h2>
		<p class="sub">Statistiques anonymes, conservées sans limite de durée.</p>
		{#if data.history.length}
			<div class="scroll">
				<table class="history">
					<thead>
						<tr>
							<th scope="col">Mois</th>
							<th scope="col">Mandats</th>
							<th scope="col">Alertes</th>
							<th scope="col">Clics</th>
							<th scope="col">Inscriptions</th>
							<th scope="col">Confirmations</th>
							<th scope="col">Désinscriptions</th>
						</tr>
					</thead>
					<tbody>
						{#each data.history as h (h.month)}
							<tr>
								<th scope="row">{h.month}</th>
								<td>{h.mandates}</td>
								<td>{h.alerts}</td>
								<td>{h.clicks}</td>
								<td>{h.signups}</td>
								<td>{h.confirmations}</td>
								<td>{h.unsubscribes}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="empty">
				Pas encore de statistique : elles sont enregistrées à partir de maintenant.
			</p>
		{/if}
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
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
	h2 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 1.25rem;
		font-weight: 600;
	}
	.sub {
		margin: 0 0 1rem;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.box {
		margin: 0;
		padding: 1.25rem;
		border: 1px solid var(--na-border);
		border-radius: 16px;
		background: #fff;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 1rem;
	}
	.tile {
		padding: 1rem 1.125rem;
		border: 1px solid var(--na-border);
		border-radius: 14px;
	}
	.tile-label {
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.tile-value {
		margin: 0.25rem 0 0.5rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
	}
	.meter {
		height: 6px;
		border-radius: 3px;
		background: #eef2f1;
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--na-teal);
	}
	.tile-sub {
		margin-top: 0.5rem;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
		gap: 1.5rem;
	}
	.empty {
		margin: 0;
		padding: 2.5rem 1rem;
		border-radius: 12px;
		background: var(--na-bg);
		text-align: center;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.scroll {
		overflow-x: auto;
	}
	.history {
		width: 100%;
		min-width: 560px;
		margin: 0;
		border-collapse: collapse;
		font-size: 0.875rem;
	}
	.history th,
	.history td {
		padding: 0.5rem 0.75rem;
		border: 0;
		border-top: 1px solid #eef2f1;
		text-align: right;
		background: none;
	}
	.history thead th {
		border-top: 0;
		color: var(--na-muted);
		font-weight: 600;
		background: #fafbfb;
	}
	.history th:first-child {
		text-align: left;
		font-weight: 600;
	}
	h3 {
		margin: 1.25rem 0 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.cats {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		font-size: 0.8125rem;
		color: var(--na-text-2);
	}
	.cats li {
		list-style: none;
		display: grid;
		grid-template-columns: 7.5rem minmax(0, 1fr) 2.5rem;
		align-items: center;
		gap: 0.75rem;
		margin: 0;
	}
	.note {
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.cat-bar {
		height: 8px;
		border-radius: 4px;
		background: #eef2f1;
		overflow: hidden;
	}
	.cat-bar span {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--na-teal);
	}
	.cats strong {
		text-align: right;
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
		/* 30 j et 90 j côte à côte, inactifs dessous. */
		.tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.625rem;
		}
		.tile:last-child {
			grid-column: 1 / -1;
		}
		.tile {
			padding: 0.875rem;
		}
		.tile-value {
			font-size: 1.625rem;
		}
	}
</style>
