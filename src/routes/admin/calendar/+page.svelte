<script>
	import { enhance } from '$app/forms';
	import { CATEGORIES } from '#lib/shared/categories.js';

	let { data, form } = $props();
	let importing = $state(false);
	// Ouvert si le calendrier est ancien ; reste ouvert après un import (message de résultat).
	// svelte-ignore state_referenced_locally
	let importOpen = $state(data.staleDays !== null);

	const categories = CATEGORIES.filter((c) => !c.disabled);
	// Filtre « Synchronisation » : état du lien entre ffta.fr et CRNATA.
	const STATUS = {
		crnata: 'Liées',
		ffta: 'Mandats absents de CRNATA',
		waiting: 'Sans mandat',
		cancelled: 'Annulées'
	};

	let discipline = $state('suivies');
	let onlyOpen = $state(true);
	let status = $state('all');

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
	// Compteurs cliquables : filtrent la liste et y descendent.
	function show(s) {
		status = s;
		discipline = 'suivies';
		document.getElementById('liste')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
	function showOnly() {
		onlyOpen = true;
		document.getElementById('absentes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
	const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

	// Alerte manuelle : mandats ffta.fr absents de CRNATA, choisis dans la liste.
	let picked = $state([]);
	let deps = $state({});
	let showMail = $state(false);
	let sending = $state(false);
	const pickedItems = $derived(
		picked.map((id) => data.items.find((i) => i.id === id)).filter(Boolean)
	);
	// L'aperçu ne vaut que pour la sélection et les départements du moment.
	const selectionKey = $derived(JSON.stringify(pickedItems.map((i) => [i.id, deps[i.id]])));
	let previewKey = $state('');
	const previewOk = $derived(Boolean(form?.alertPreview) && previewKey === selectionKey);
	function togglePick(i, on) {
		if (on && !picked.includes(i.id)) {
			picked = [...picked, i.id];
			deps[i.id] ??= i.depGuess;
		} else if (!on) picked = picked.filter((id) => id !== i.id);
	}
	function clearPick() {
		picked = [];
		showMail = false;
		drawerOpen = false;
	}
	// Tiroir à droite (plein écran sur mobile), ouvert par le bouton « Alerter ».
	let drawerOpen = $state(false);
</script>

<svelte:head>
	<title>Calendrier FFTA - Admin NotifArc</title>
</svelte:head>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (drawerOpen = false)} />

<div class="page">
	<div class="head">
		<div>
			<h1>Calendrier FFTA</h1>
			<p class="sub">
				Compétitions à venir de la ligue publiées sur ffta.fr, rapprochées des mandats CRNATA.
				{#if data.updatedAt}Mis à jour le {data.updatedAt}.{/if}
			</p>
		</div>
	</div>

	{#if data.staleDays !== null}
		<p class="stale" role="status">
			{data.staleDays === Infinity
				? 'Calendrier pas encore importé.'
				: `Calendrier pas mis à jour depuis ${data.staleDays} jours.`}
			Importez la page ffta.fr ci-dessous.
		</p>
	{/if}

	<details class="box import" bind:open={importOpen}>
		<summary><h2>Mettre à jour depuis ffta.fr</h2></summary>
		<div class="import-body">
			<ol>
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers ffta.fr -->
					<a href={data.openUrl} target="_blank" rel="external noopener"
						>Ouvrir le calendrier de la ligue sur ffta.fr</a
					> (4 prochains mois, 12 départements).
				</li>
				<li>
					Enregistrer chaque page de la liste : <strong>Fichier &gt; Enregistrer sous</strong>,
					format « Page web, HTML uniquement ». Pour les pages suivantes, cliquer sur « 2 », « 3 »…
					en bas de la liste et recommencer.
				</li>
				<li>Importer les fichiers enregistrés ici (plusieurs à la fois possible).</li>
			</ol>
			<form
				method="POST"
				action="?/import"
				enctype="multipart/form-data"
				use:enhance={() => {
					importing = true;
					return async ({ update }) => {
						await update();
						importing = false;
					};
				}}
			>
				<input type="file" name="pages" accept=".html,.htm,text/html" multiple required />
				<button type="submit" class="na-btn" disabled={importing}>
					{importing ? 'Import…' : 'Importer'}
				</button>
			</form>
			{#if form?.imported}
				<p class="done" role="status">
					{plural(form.files, 'page importée', 'pages importées')} : {plural(
						form.count,
						'compétition',
						'compétitions'
					)}, dont {form.added}
					{form.added > 1 ? 'nouvelles' : 'nouvelle'}.
					{#if form.rejected.length}Fichiers ignorés : {form.rejected.join(', ')}.{/if}
				</p>
			{:else if form?.error}
				<p class="ko-text" role="alert">{form.error}</p>
			{/if}
		</div>
	</details>

	<div class="tiles">
		<button type="button" class="tile" class:on={status === 'all'} onclick={() => show('all')}>
			<span>Compétitions</span><strong>{tracked.length}</strong>
		</button>
		<button
			type="button"
			class="tile"
			class:on={status === 'crnata'}
			title="Mandat CRNATA retrouvé"
			onclick={() => show('crnata')}
		>
			<span><span class="dot crnata"></span>Liées</span><strong>{count('crnata')}</strong>
		</button>
		<button
			type="button"
			class="tile"
			class:warn={count('ffta') > 0}
			class:on={status === 'ffta'}
			title="Mandat publié sur ffta.fr, absent de CRNATA"
			onclick={() => show('ffta')}
		>
			<span><span class="dot ffta"></span>Mandats absents</span><strong>{count('ffta')}</strong>
		</button>
		<button
			type="button"
			class="tile"
			class:warn={data.crnataOnly.length > 0}
			title="Mandat CRNATA sans compétition ffta.fr correspondante"
			onclick={showOnly}
		>
			<span><span class="dot only"></span>Comp. absentes</span><strong
				>{data.crnataOnly.length}</strong
			>
		</button>
		<button
			type="button"
			class="tile"
			class:on={status === 'waiting'}
			onclick={() => show('waiting')}
		>
			<span><span class="dot waiting"></span>Sans mandat</span><strong>{count('waiting')}</strong>
		</button>
	</div>

	{#if data.crnataOnly.length}
		<details class="box only" id="absentes" bind:open={onlyOpen}>
			<summary>
				<h2 class="box-title">Mandats CRNATA absents de ffta.fr ({data.crnataOnly.length})</h2>
			</summary>
			<p class="box-sub">
				Mandats CRNATA sans compétition ffta.fr retrouvée. Si c’est la même compétition (lieu ou
				date écrits différemment), choisissez-la et cliquez sur « Lier ».
			</p>
			<ul class="only-list">
				{#each data.crnataOnly as e (e.href)}
					<li>
						<span class="nowrap">{e.day}</span>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
						<a href={e.href} target="_blank" rel="external noopener">{e.place}</a>
						<span class="muted">
							{#if e.color}<span class="cat-dot" style="background: {e.color}"
								></span>{/if}{e.categoryLabel}
						</span>
						{#if e.candidates.length}
							<form method="POST" action="?/link" class="link-form" use:enhance>
								<input type="hidden" name="href" value={e.href} />
								<select name="id" aria-label="Compétition ffta.fr correspondante">
									{#each e.candidates as c (c.id)}
										<option value={c.id}>{c.label}</option>
									{/each}
								</select>
								<button type="submit" class="na-btn-secondary">Lier</button>
							</form>
						{:else}
							<span class="muted">Aucune compétition proche</span>
						{/if}
					</li>
				{/each}
			</ul>
		</details>
	{/if}

	<section class="box" id="liste">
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
				Synchronisation
				<select bind:value={status}>
					<option value="all">Toutes</option>
					{#each Object.entries(STATUS) as [key, label] (key)}
						<option value={key}>{label}</option>
					{/each}
				</select>
			</label>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- recherche ffta.fr pré-remplie -->
			<a class="open-ffta" href={data.openUrl} target="_blank" rel="external noopener"
				>Voir sur ffta.fr</a
			>
		</div>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col" class="sel"><span class="visually-hidden">Sélection</span></th>
						<th scope="col">Dates</th>
						<th scope="col">Compétition</th>
						<th scope="col" class="hide-sm">Discipline</th>
						<th scope="col">CRNATA</th>
						<th scope="col" class="hide-sm">Mandat ffta.fr</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as i (i.id)}
						<tr class:cancelled={i.status === 'cancelled'}>
							<td class="sel">
								{#if i.alertable}
									<input
										type="checkbox"
										aria-label="Sélectionner {i.place || i.name} pour une alerte"
										checked={picked.includes(i.id)}
										onchange={(e) => togglePick(i, e.currentTarget.checked)}
									/>
								{/if}
							</td>
							<td class="nowrap">{i.day}</td>
							<td class="what">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers ffta.fr -->
								<a href={i.url} target="_blank" rel="external noopener"
									>{i.place || i.name}{i.dep ? ` (${i.dep})` : ''}</a
								>
								<small>{i.name}</small>
								{#if i.mandateUrl}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- PDF sur ffta.fr -->
									<a class="show-sm pdf" href={i.mandateUrl} target="_blank" rel="external noopener"
										>Mandat PDF</a
									>
								{/if}
							</td>
							<td class="hide-sm">
								{#if i.color}<span class="cat-dot" style="background: {i.color}"
									></span>{/if}{i.categoryLabel ?? i.discipline}
							</td>
							<td>
								{#if i.status === 'cancelled'}
									<span class="badge cancelled">Annulée</span>
								{:else if i.crnataHref}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe vers crnata.fr -->
									<a
										class="badge crnata"
										href={i.crnataHref}
										target="_blank"
										rel="external noopener">Lié</a
									>
									{#if i.manualLink}
										<form method="POST" action="?/unlink" class="inline" use:enhance>
											<input type="hidden" name="href" value={i.crnataHref} />
											<button type="submit" class="linkish" title="Lien posé à la main"
												>Délier</button
											>
										</form>
									{/if}
								{:else if i.alerted}
									<span
										class="badge alerted"
										title="Alerte envoyée à {plural(i.alerted.recipients, 'abonné', 'abonnés')}"
										>Alerté le {i.alerted.when}</span
									>
								{:else if i.mandateUrl}
									<span class="badge ffta">Absent</span>
								{:else}
									<span class="none">-</span>
								{/if}
							</td>
							<td class="hide-sm">
								{#if i.mandateUrl}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- PDF sur ffta.fr -->
									<a href={i.mandateUrl} target="_blank" rel="external noopener">PDF</a>
								{:else}
									<span class="none">-</span>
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
			« Lié » : mandat CRNATA retrouvé (même discipline, date de début et lieu). « Absent » : le
			mandat est sur ffta.fr mais pas encore sur crnata.fr, ou le lieu est écrit différemment.
		</p>
	</section>

	{#if form?.alertMessage}
		<p class="ok" role="status">{form.alertMessage}</p>
	{/if}

	{#if pickedItems.length && !drawerOpen}
		<button type="button" class="fab" onclick={() => (drawerOpen = true)}
			>Alerter ({pickedItems.length})</button
		>
	{/if}

	{#if pickedItems.length && drawerOpen}
		<button type="button" class="backdrop" aria-label="Fermer" onclick={() => (drawerOpen = false)}
		></button>
		<form
			class="drawer"
			role="dialog"
			aria-modal="true"
			aria-labelledby="alert-title"
			method="POST"
			action="?/alertPreview"
			use:enhance={({ action }) => {
				const send = action.search.includes('/alert') && !action.search.includes('Preview');
				const key = selectionKey;
				sending = true;
				return async ({ result, update }) => {
					sending = false;
					if (result.type === 'success' && !send) previewKey = key;
					if (result.type === 'success' && send) clearPick();
					await update({ reset: false });
				};
			}}
		>
			<input type="hidden" name="runId" value={data.alertFormId} />
			<div class="alert-head">
				<h2 id="alert-title">Alerter les abonnés ({pickedItems.length})</h2>
				<button type="button" class="close" aria-label="Fermer" onclick={() => (drawerOpen = false)}
					>×</button
				>
			</div>
			<ul class="picked">
				{#each pickedItems as i (i.id)}
					<li>
						<input type="hidden" name="ids" value={i.id} />
						<div class="pick-head">
							<span class="pick-date">{i.day}</span>
							<span class="pick-name"
								><strong>{i.place || i.name}</strong>
								<span class="muted">{i.categoryLabel}</span></span
							>
							{#if previewOk}
								<span class="pick-count"
									>{plural(form.alertPreview.counts[i.id] ?? 0, 'abonné', 'abonnés')}</span
								>
							{/if}
						</div>
						<label class="pick-dep">
							Département
							<select name="dep-{i.id}" bind:value={deps[i.id]} required>
								<option value="" disabled>À choisir</option>
								{#each data.departments as d (d.code)}
									<option value={d.code}>{d.code} {d.name}</option>
								{/each}
							</select>
						</label>
					</li>
				{/each}
			</ul>
			{#if form?.alertError}
				<p class="error" role="alert">{form.alertError}</p>
			{/if}
			{#if previewOk}
				<p class="total">
					<strong>{plural(form.alertPreview.total, 'abonné', 'abonnés')}</strong>
					{form.alertPreview.total > 1 ? 'recevront' : 'recevra'} un seul email pour {pickedItems.length >
					1
						? 'ces mandats'
						: 'ce mandat'}.
					<button type="button" class="linkish" onclick={() => (showMail = !showMail)}
						>{showMail ? 'Masquer l’email' : 'Voir l’email'}</button
					>
				</p>
				{#if showMail}
					<iframe title="Aperçu de l’alerte" srcdoc={form.alertPreview.html}></iframe>
				{/if}
				<div class="alert-actions">
					<label class="confirm">
						<input type="checkbox" name="confirm" required />
						Je confirme l’envoi
					</label>
					<button
						type="submit"
						formaction="?/alert"
						disabled={sending || form.alertPreview.total === 0}
						aria-busy={sending}>Envoyer l’alerte</button
					>
				</div>
			{:else}
				<div class="alert-actions">
					<button type="submit" disabled={sending} aria-busy={sending}>Aperçu</button>
				</div>
			{/if}
		</form>
	{/if}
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
	.open-ffta {
		margin-left: auto;
		white-space: nowrap;
		align-self: center;
		font-size: 0.875rem;
		font-weight: 600;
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
	.stale {
		margin: 0;
		padding: 0.75rem 1rem;
		border: 1px solid #ecd3a6;
		border-radius: 8px;
		background: #fbefd9;
		color: #8a5508;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.import summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 1.25rem;
		list-style: none;
		cursor: pointer;
	}
	.import summary::-webkit-details-marker {
		display: none;
	}
	.import summary::after {
		content: '';
		float: none;
		width: 0.5rem;
		height: 0.5rem;
		margin: 0 0.25rem 0.25rem 0;
		border-right: 2px solid var(--na-muted);
		border-bottom: 2px solid var(--na-muted);
		background: none;
		transform: rotate(45deg);
	}
	.import[open] summary::after {
		margin: 0.25rem 0.25rem 0 0;
		transform: rotate(-135deg);
	}
	.import h2 {
		margin: 0;
		font-family: var(--na-font-title);
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.import-body {
		padding: 0 1.25rem 1.25rem;
		font-size: 0.9375rem;
	}
	.import ol {
		margin: 0 0 1rem;
		padding-left: 1.25rem;
	}
	.import li {
		margin-bottom: 0.375rem;
	}
	.import form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin: 0;
	}
	.import input[type='file'] {
		flex: 1 1 16rem;
		width: auto;
		margin: 0;
	}
	.import button {
		width: auto;
		margin: 0;
	}
	.done {
		margin: 0.75rem 0 0;
		color: #1f5e40;
		font-weight: 600;
	}
	.ko-text {
		margin: 0.75rem 0 0;
		color: #8a2a12;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.75rem;
	}
	button.tile {
		width: auto;
		margin: 0;
		text-align: left;
		font-weight: 400;
		cursor: pointer;
	}
	button.tile:hover {
		border-color: var(--na-border-strong);
	}
	.tile.on {
		border-color: var(--na-primary);
		box-shadow: inset 0 0 0 1px var(--na-primary);
	}
	#liste,
	#absentes {
		scroll-margin-top: 1rem;
	}
	.only summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		list-style: none;
		cursor: pointer;
		padding-bottom: 0.75rem;
	}
	.only summary::-webkit-details-marker {
		display: none;
	}
	.only summary::after {
		content: '';
		float: none;
		width: 0.5rem;
		height: 0.5rem;
		margin: 0.75rem 1.5rem 0 0;
		border-right: 2px solid var(--na-muted);
		border-bottom: 2px solid var(--na-muted);
		background: none;
		transform: rotate(45deg);
	}
	.only[open] summary::after {
		margin-top: 1.1rem;
		transform: rotate(-135deg);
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
	.dot.only {
		background: #6b4fa0;
	}
	.tile.warn {
		border-color: #ecd3a6;
		background: #fffaf0;
	}
	.none {
		color: var(--na-muted);
	}
	a.badge {
		text-decoration: none;
	}
	a.badge:hover {
		text-decoration: underline;
	}
	.box-title {
		margin: 0;
		padding: 1rem 1.25rem 0;
		font-family: var(--na-font-title);
		font-size: 1.125rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.box-sub {
		margin: 0.25rem 0 0;
		padding: 0 1.25rem 0.75rem;
		border-bottom: 1px solid var(--na-border);
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.only-list {
		margin: 0;
		padding: 0;
	}
	.inline {
		display: inline;
		margin: 0 0 0 0.375rem;
	}
	.linkish {
		width: auto;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--na-muted);
		font-size: 0.75rem;
		text-decoration: underline;
	}
	.link-form {
		display: flex;
		gap: 0.5rem;
		margin: 0;
	}
	.link-form select {
		width: auto;
		max-width: 22rem;
		margin: 0;
		padding-top: 0.3rem;
		padding-bottom: 0.3rem;
		font-size: 0.875rem;
	}
	.link-form button {
		width: auto;
		margin: 0;
		padding: 0.3rem 0.875rem;
		font-size: 0.875rem;
	}
	.only-list li {
		list-style: none;
		display: grid;
		align-items: center;
		grid-template-columns: 7rem minmax(0, 1fr) auto auto;
		gap: 1rem;
		margin: 0;
		padding: 0.625rem 1.25rem;
		border-bottom: 1px solid #eef1f6;
		font-size: 0.9375rem;
	}
	.only-list a {
		font-weight: 600;
		color: var(--na-ink);
	}
	.muted {
		color: var(--na-muted);
		font-size: 0.875rem;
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
		align-items: center;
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
		.only-list li {
			grid-template-columns: 5rem minmax(0, 1fr);
		}
		.only-list .link-form,
		.only-list li > .muted:last-child {
			grid-column: 1 / -1;
		}
		.link-form select {
			flex: 1;
			max-width: none;
		}
	}
	.show-sm {
		display: none;
	}
	@media (max-width: 720px) {
		.show-sm {
			display: inline-block;
		}
		.what a.pdf {
			margin-top: 0.25rem;
			font-size: 0.8125rem;
			font-weight: 500;
			text-decoration: underline;
			color: var(--na-primary);
		}
		.filters {
			padding: 0.875rem 1rem;
		}
		.filters label {
			width: 100%;
		}
		.filters label select {
			flex: 1;
			min-width: 0;
		}
		.open-ffta {
			margin-left: 0;
		}
		.only-list li {
			padding: 0.625rem 1rem;
		}
		.link-form {
			min-width: 0;
		}
		.link-form select {
			min-width: 0;
			width: 100%;
		}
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

	.badge.alerted {
		background: #e7f0fb;
		color: var(--na-primary);
		white-space: nowrap;
	}
	th.sel,
	td.sel {
		width: 2.5rem;
		padding-right: 0;
	}
	td.sel input {
		margin: 0;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	.fab {
		position: fixed;
		right: 1.5rem;
		bottom: 1.5rem;
		z-index: 20;
		width: auto;
		margin: 0;
		padding: 0.75rem 1.4rem;
		border-radius: 999px;
		box-shadow: 0 8px 24px rgb(19 33 60 / 0.25);
	}
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 30;
		width: auto;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 0;
		background: rgb(19 33 60 / 0.35);
		cursor: default;
	}
	.drawer {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 31;
		display: flex;
		flex-direction: column;
		width: min(560px, 100vw);
		margin: 0;
		padding: 1.25rem 1.5rem;
		overflow-y: auto;
		background: #fff;
		border-top: 4px solid var(--na-primary);
		box-shadow: -8px 0 32px rgb(19 33 60 / 0.2);
	}
	@media (max-width: 768px) {
		.drawer {
			width: 100vw;
			padding: 1rem;
		}
		.alert-actions {
			bottom: -1rem;
			margin: auto -1rem -1rem;
			padding: 0.75rem 1rem;
		}
		.fab {
			right: 1rem;
			bottom: 1rem;
		}
	}
	.close {
		width: auto;
		margin: 0;
		padding: 0 0.5rem;
		border: 0;
		background: none;
		color: var(--na-ink);
		font-size: 1.75rem;
		line-height: 1;
	}
	.alert-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.alert-head h2 {
		margin: 0;
		font-size: 1.05rem;
		color: var(--na-ink);
	}
	.picked {
		margin: 0.75rem 0;
		padding: 0;
	}
	.picked li {
		list-style: none;
		padding: 0.875rem 0;
		border-top: 1px solid var(--na-border);
	}
	.pick-head {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
	}
	.pick-date {
		flex: none;
		min-width: 5.5rem;
		white-space: nowrap;
		color: var(--na-text-2);
	}
	.pick-name {
		flex: 1;
		min-width: 0;
	}
	.pick-name .muted {
		margin-left: 0.4rem;
	}
	.pick-count {
		flex: none;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--na-primary);
		white-space: nowrap;
	}
	.pick-dep {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin: 0.5rem 0 0;
		padding-left: 6.25rem;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.pick-dep select {
		flex: 1;
		min-width: 0;
		margin: 0;
		padding-block: 0.35rem;
		font-size: 0.9375rem;
	}
	.total {
		margin: 0.25rem 0 0.75rem;
	}
	.drawer iframe {
		width: 100%;
		height: 420px;
		border: 1px solid var(--pico-muted-border-color);
		border-radius: 6px;
		margin-bottom: 0.75rem;
	}
	.alert-actions {
		position: sticky;
		bottom: -1.25rem;
		margin: auto -1.5rem -1.25rem;
		padding: 0.875rem 1.5rem;
		border-top: 1px solid var(--na-border);
		background: #fff;
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 1rem;
	}
	.alert-actions button {
		width: auto;
		margin: 0;
	}
	.confirm {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0;
	}
	.ok {
		color: #1e7a3c;
		font-weight: 600;
	}
	.error {
		color: var(--na-target-red);
	}
	@media (max-width: 768px) {
		.pick-dep {
			padding-left: 0;
		}
	}
</style>
