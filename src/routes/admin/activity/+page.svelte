<script>
	import BarChart from '#lib/components/admin/BarChart.svelte';

	let { data } = $props();

	const pct = (n) => (data.active.confirmed ? Math.round((n / data.active.confirmed) * 100) : 0);
	const tiles = $derived([
		{ label: 'Actifs sur 30 jours', value: data.active.d30 },
		{ label: 'Actifs sur 90 jours', value: data.active.d90 }
	]);
	const evolution = $derived(data.subscribersNow - data.subscribersStart);
	const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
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

	<section class="essentials" aria-label="L’essentiel">
		<div class="key">
			<span>Abonnés confirmés</span>
			<strong>{data.subscribersNow}</strong>
			<small>{evolution >= 0 ? `+${evolution}` : evolution} en 12 mois</small>
		</div>
		<div class="key">
			<span>Taux de clic</span>
			<strong>{data.rate === null ? '-' : `${data.rate} %`}</strong>
			<small
				>{data.rate === null
					? 'pas encore d’alerte comptée'
					: `${plural(data.rateClicks, 'clic', 'clics')} pour ${plural(data.rateAlerts, 'alerte', 'alertes')}`}</small
			>
		</div>
		<div class="key">
			<span>Actifs sur 90 jours</span>
			<strong>{pct(data.active.d90)} %</strong>
			<small>{data.active.d90} sur {data.active.confirmed} confirmés</small>
		</div>
		<div class="key">
			<span>Alertes ce mois-ci</span>
			<strong>{data.alertsThisMonth}</strong>
			<small>{plural(data.clicksThisMonth, 'clic', 'clics')} sur les mandats</small>
		</div>
	</section>

	<details class="group" open>
		<summary class="group-head">
			<h2>Engagement</h2>
			<p>Ce que les abonnés font des alertes : clics sur les liens des emails.</p>
		</summary>
		<section class="box">
			<h3>Abonnés actifs</h3>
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
				<h3>Taux de clic par alerte</h3>
				<p class="sub">
					{data.rate === null
						? 'Clics sur les mandats pour 100 emails d’alerte envoyés, par mois.'
						: `Depuis ${data.statsSince} : ${plural(data.rateClicks, 'clic', 'clics')} pour ${plural(data.rateAlerts, 'email', 'emails')} d’alerte, soit ${data.rate} clics pour 100 emails.`}
				</p>
				{#if data.rate === null}
					<p class="empty">Pas encore d’alerte comptée sur la période.</p>
				{:else}
					<BarChart
						items={data.rateByMonth}
						title="Clics pour 100 alertes, par mois"
						unit="clics pour 100 alertes"
						unitOne="clic pour 100 alertes"
					/>
				{/if}
				<h4>Par discipline</h4>
				<ul class="cats">
					{#each data.rateByCategory as c (c.slug)}
						<li>
							<span class="cat-label">{c.label}</span>
							<span class="cat-bar" aria-hidden="true">
								<span style="width: {Math.min(100, c.rate ?? 0)}%"></span>
							</span>
							{#if c.rate === null}
								<small class="none">aucune alerte</small>
							{:else}
								<strong>{c.rate}</strong>
							{/if}
						</li>
					{/each}
				</ul>
				<p class="note">
					Pour 100 emails d’alerte envoyés dans la discipline, nombre de clics sur un mandat.
					Exemple : 12 = environ 1 email sur 8 ouvert jusqu’au mandat. Un abonné peut cliquer
					plusieurs fois sur une même alerte, et un email couvrant deux disciplines compte pour
					chacune.
				</p>
			</section>

			<section class="box">
				<h3>Clics par semaine</h3>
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
				<h4>Clics par discipline</h4>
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
		</div>

		<section class="box">
			<h3>Mandats les plus consultés</h3>
			<p class="sub">Clics depuis les emails, 12 derniers mois.</p>
			{#if data.topMandates.length}
				<ol class="top two">
					{#each data.topMandates as m, i (m.href)}
						<li>
							<span class="rank">{i + 1}</span>
							<span class="what">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
								<a href={m.href} target="_blank" rel="noopener noreferrer"
									>{m.city}{m.dep ? ` (${m.dep})` : ''}</a
								>
								<span class="meta">
									{m.when}{#if m.category}<span class="pill">{m.category}</span>{/if}
								</span>
							</span>
							<strong>{plural(m.clicks, 'clic', 'clics')}</strong>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="empty">Aucun clic sur un mandat pour l’instant.</p>
			{/if}
		</section>
	</details>

	<details class="group">
		<summary class="group-head">
			<h2>Abonnés</h2>
			<p>Combien ils sont, comment ils arrivent et pourquoi ils partent.</p>
		</summary>
		<div class="grid">
			<section class="box">
				<h3>Évolution des abonnés</h3>
				<p class="sub">
					Abonnés confirmés en fin de mois : {data.subscribersNow} aujourd’hui,
					{evolution >= 0 ? `+${evolution}` : evolution} en 12 mois.
				</p>
				<BarChart
					items={data.subscribersByMonth}
					title="Abonnés confirmés en fin de mois"
					unit="abonnés"
					unitOne="abonné"
				/>
			</section>

			<section class="box">
				<h3>Inscriptions par mois</h3>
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
			</section>
		</div>

		<div class="grid">
			<section class="box">
				<h3>Abonnés par discipline</h3>
				<p class="sub">Abonnés confirmés aujourd’hui, {data.active.confirmed} au total.</p>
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

			<section class="box">
				<h3>Motifs de désinscription</h3>
				<p class="sub">
					12 derniers mois : {plural(data.unsubscribes12, 'désinscription', 'désinscriptions')},
					{data.reasonsTotal} avec un motif. Le motif est facultatif.
				</p>
				{#if data.reasonsTotal === 0}
					<p class="empty">Aucun motif indiqué pour l’instant.</p>
				{:else}
					<ul class="cats reasons">
						{#each data.reasons as r (r.key)}
							<li>
								<span class="cat-label">{r.label}</span>
								<span class="cat-bar" aria-hidden="true">
									<span style="width: {(r.count / data.reasonsTotal) * 100}%"></span>
								</span>
								<strong>{r.count}</strong>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>
	</details>

	<details class="group">
		<summary class="group-head">
			<h2>Mandats et envois</h2>
			<p>Ce que publie CRNATA et ce que NotifArc envoie.</p>
		</summary>
		<div class="grid">
			<section class="box">
				<h3>Mandats publiés par mois</h3>
				<p class="sub">
					{data.statsSince ? `Depuis ${data.statsSince}` : '12 derniers mois'}, détail par
					discipline au survol.
				</p>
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
				<h3>Alertes envoyées par mois</h3>
				<p class="sub">
					Emails d’alerte envoyés aux abonnés{data.statsSince ? `, depuis ${data.statsSince}` : ''}.
				</p>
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
	</details>

	<details class="group">
		<summary class="group-head">
			<h2>Historique</h2>
			<p>Statistiques anonymes, conservées sans limite de durée.</p>
		</summary>
		<section class="box">
			{#if data.history.length}
				<div class="scroll">
					<table class="history">
						<thead>
							<tr>
								<th scope="col">Mois</th>
								<th scope="col">Mandats</th>
								<th scope="col">Alertes</th>
								<th scope="col">Clics</th>
								<th scope="col">Taux</th>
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
									<td>{h.rate === null ? '-' : `${h.rate} %`}</td>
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
	</details>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}
	h1,
	h2,
	h3 {
		color: var(--na-ink);
	}
	h1 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 2rem;
		font-weight: 700;
	}
	.group {
		margin: 0;
	}
	.group[open] > .group-head {
		margin-bottom: 1.5rem;
	}
	/* Contenu ouvert : blocs espacés comme le reste de la page. */
	.group > :not(summary) + :not(summary) {
		margin-top: 1.5rem;
	}
	.group-head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		column-gap: 1rem;
		margin: 0;
		padding: 0.75rem 1rem 0.75rem 0;
		border-bottom: 1px solid var(--na-border);
		list-style: none;
		cursor: pointer;
	}
	.group-head::-webkit-details-marker {
		display: none;
	}
	/* Chevron (remplace celui de Pico) : vers le bas fermé, vers le haut ouvert. */
	.group-head::after {
		content: '';
		grid-column: 2;
		grid-row: 1 / span 2;
		float: none;
		width: 0.625rem;
		height: 0.625rem;
		margin: 0;
		border-right: 2px solid var(--na-muted);
		border-bottom: 2px solid var(--na-muted);
		background: none;
		transform: rotate(45deg);
		transition: transform 0.15s ease;
	}
	.group[open] > .group-head::after {
		transform: rotate(-135deg);
	}
	.group-head:hover h2 {
		color: var(--na-primary);
	}
	.group-head:focus-visible {
		outline: 2px solid var(--na-primary);
		outline-offset: 4px;
		border-radius: 4px;
	}
	.group-head h2 {
		grid-column: 1;
		margin: 0;
		font-family: var(--na-font-title);
		font-size: 1.5rem;
		font-weight: 700;
	}
	.group-head p {
		grid-column: 1;
		margin: 0.125rem 0 0;
		font-size: 0.9375rem;
		color: var(--na-muted);
	}
	h3 {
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
		border-radius: 8px;
		background: #fff;
	}
	.essentials {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.75rem;
		margin: 0;
	}
	.key {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		padding: 1rem 1.125rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
		background: #fff;
	}
	.key span {
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.key strong {
		font-family: var(--na-font-title);
		font-size: 1.875rem;
		line-height: 1.2;
		color: var(--na-ink);
	}
	.key small {
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.none {
		font-size: 0.75rem;
		color: var(--na-muted);
		text-align: right;
		white-space: nowrap;
	}
	@media (max-width: 900px) {
		.essentials {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 1rem;
	}
	.tile {
		padding: 1rem 1.125rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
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
		background: #eef1f6;
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--na-primary);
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
		border-radius: 6px;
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
		border-top: 1px solid #eef1f6;
		text-align: right;
		background: none;
	}
	.history thead th {
		border-top: 0;
		color: var(--na-muted);
		font-weight: 600;
		background: #fafbfd;
	}
	.history th:first-child {
		text-align: left;
		font-weight: 600;
	}
	h4 {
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
		grid-template-columns: 7.5rem minmax(0, 1fr) minmax(2.5rem, auto);
		align-items: center;
		gap: 0.75rem;
		margin: 0;
	}
	.reasons li {
		grid-template-columns: 14rem minmax(0, 1fr) 2.5rem;
	}
	.top {
		margin: 0;
		padding: 0;
	}
	.top li {
		list-style: none;
		display: grid;
		grid-template-columns: 1.75rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		margin: 0;
		padding: 0.625rem 0;
		border-top: 1px solid #eef1f6;
		font-size: 0.875rem;
	}
	@media (min-width: 900px) {
		.top.two {
			display: grid;
			grid-auto-flow: column;
			grid-template-rows: repeat(5, auto);
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 2.5rem;
		}
		.top.two li:nth-child(6) {
			border-top: 0;
			padding-top: 0;
		}
	}
	.top li:first-child {
		border-top: 0;
		padding-top: 0;
	}
	.rank {
		font-family: var(--na-font-title);
		font-weight: 600;
		color: var(--na-muted);
	}
	.what {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.what a {
		font-weight: 600;
		color: var(--na-ink);
		text-decoration: none;
	}
	.what a:hover {
		text-decoration: underline;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.pill {
		padding: 0.0625rem 0.5rem;
		border-radius: 999px;
		background: #eef1f6;
		font-size: 0.75rem;
		color: var(--na-ink);
	}
	.top strong {
		white-space: nowrap;
	}
	.note {
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
		color: var(--na-muted);
	}
	.cat-bar {
		height: 8px;
		border-radius: 4px;
		background: #eef1f6;
		overflow: hidden;
	}
	.cat-bar span {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--na-primary);
	}
	.cats strong {
		text-align: right;
	}
	@media (max-width: 720px) {
		h1 {
			font-size: 1.5rem;
		}
		.group-head h2 {
			font-size: 1.25rem;
		}
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
		.reasons li {
			grid-template-columns: minmax(0, 1fr) 5rem 2rem;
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
