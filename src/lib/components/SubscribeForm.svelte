<script>
	import { CATEGORIES } from '$lib/shared/categories.js';

	const categories = CATEGORIES.filter((c) => !c.disabled);

	let selected = $state(categories.map((c) => c.slug));
	let email = $state('');
	let honey = $state('');
	let message = $state('');
	let ok = $state(false);
	let sending = $state(false);

	async function submit(e) {
		e.preventDefault();
		message = '';
		ok = false;
		if (selected.length === 0) {
			message = 'Veuillez sélectionner au moins une discipline.';
			return;
		}
		sending = true;
		try {
			const res = await fetch('/api/subscribe', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, categories: selected, honey })
			});
			const result = await res.json().catch(() => null);
			ok = res.ok;
			message =
				result?.message ??
				(res.ok ? 'Vérifiez votre boîte mail.' : 'Une erreur est survenue. Réessayez plus tard.');
			if (ok) email = '';
		} catch {
			message = 'Une erreur est survenue. Réessayez plus tard.';
		} finally {
			sending = false;
		}
	}
</script>

<form class="subscribe" onsubmit={submit} oninput={() => (message = '')}>
	<div class="head">
		<div>
			<h2>Recevoir les alertes</h2>
			<p>
				Mandats de la ligue Nouvelle-Aquitaine, publiés sur
				<a href="https://www.crnata.fr" rel="external">crnata.fr</a>
			</p>
		</div>
		<img src="/logo-nouvelle-aquitaine.png" alt="Région Nouvelle-Aquitaine" width="120" />
	</div>

	<fieldset class="disciplines">
		<legend>Disciplines</legend>
		<div class="cards">
			{#each categories as c (c.slug)}
				<label class="card" style="--c: {c.color}; --bg: {c.bg}">
					<input type="checkbox" value={c.slug} bind:group={selected} />
					<span class="top">
						<span class="dot" aria-hidden="true"></span>
						<span class="label">{c.label}</span>
						<span class="box" aria-hidden="true">
							<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12l5 5 9-10" /></svg>
						</span>
					</span>
					<span class="sub">{c.subtitle}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="email">
		<label for="subscribe-email">Adresse email</label>
		<div class="row">
			<input
				id="subscribe-email"
				type="email"
				name="email"
				autocomplete="email"
				inputmode="email"
				placeholder="prenom.nom@exemple.fr"
				required
				bind:value={email}
			/>
			<button type="submit" disabled={sending}>
				{sending ? 'Envoi…' : 'Activer mes alertes'}
			</button>
		</div>
	</div>

	<!-- Champ piège anti-robot, invisible -->
	<input
		class="honey"
		type="text"
		tabindex="-1"
		autocomplete="off"
		aria-hidden="true"
		bind:value={honey}
	/>

	{#if message}
		<p role="status" class="message" class:ok class:ko={!ok}>{message}</p>
	{/if}

	<p class="note">
		Un email de confirmation vous sera envoyé.<br />
		Votre adresse sert uniquement aux alertes NotifArc.
	</p>
</form>

<style>
	.subscribe {
		flex: 2 1 560px;
		min-width: 0;
		margin: 0;
		background: #fff;
		border: 1px solid var(--na-border);
		border-radius: 20px;
		padding: 1.5rem 2rem;
		box-shadow: 0 12px 32px rgba(18, 35, 43, 0.06);
		display: flex;
		flex-direction: column;
		gap: 1.125rem;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-bottom: 1rem;
		border-bottom: 1px solid var(--na-border);
	}
	h2 {
		margin: 0 0 0.25rem;
		font-family: var(--na-font-title);
		font-size: 1.625rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.head p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.head > div {
		flex: 1 1 0;
		min-width: 220px;
	}
	.head img {
		flex: 0 0 auto;
		height: auto;
	}
	.disciplines {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		font-size: 0.9375rem;
		font-weight: 600;
		margin-bottom: 0.5rem;
		color: var(--na-ink);
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.625rem;
	}
	.card {
		position: relative;
		box-sizing: border-box;
		width: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.25rem;
		min-height: 4.75rem;
		margin: 0;
		padding: 0.75rem 0.625rem 0.75rem 0.75rem;
		border: 1.5px solid var(--na-border-strong);
		border-radius: 12px;
		background: #fff;
		cursor: pointer;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}
	.card input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.card:has(input:checked) {
		border-color: var(--na-teal);
		background: #f2f8f7;
	}
	.card:has(input:focus-visible) {
		outline: 3px solid color-mix(in srgb, var(--na-teal) 45%, transparent);
		outline-offset: 2px;
	}
	.dot {
		flex: 0 0 10px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--na-border-strong);
	}
	.card:has(input:checked) .dot {
		background: var(--c);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.label {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.sub {
		padding-left: 1.125rem;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.box {
		flex: 0 0 20px;
		width: 20px;
		height: 20px;
		box-sizing: border-box;
		border-radius: 6px;
		border: 1.5px solid #9aa8ad;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.box svg {
		fill: none;
		stroke: #fff;
		stroke-width: 3;
		visibility: hidden;
	}
	.card:has(input:checked) .box {
		background: var(--na-teal);
		border-color: var(--na-teal);
	}
	.card:has(input:checked) .box svg {
		visibility: visible;
	}
	.email > label {
		display: block;
		font-size: 0.9375rem;
		font-weight: 600;
		margin-bottom: 0.5rem;
		color: var(--na-ink);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.row input {
		flex: 1 1 260px;
		min-width: 0;
		min-height: 3.375rem;
		margin: 0;
		padding: 0 1rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 12px;
		font-size: 1rem;
	}
	.row button {
		flex: 0 0 auto;
		width: auto;
		min-height: 3.375rem;
		margin: 0;
		padding: 0 1.75rem;
		border: 0;
		border-radius: 12px;
		background: var(--na-teal);
		color: #fff;
		font-size: 1rem;
		font-weight: 600;
	}
	.row button:hover {
		background: var(--na-teal-dark);
	}
	.honey {
		position: absolute;
		left: -10000px;
		width: 1px;
		height: 1px;
	}
	.message {
		margin: 0;
		padding: 0.75rem 0.875rem;
		border-radius: 10px;
		font-size: 0.9375rem;
	}
	.message.ok {
		background: #e2f2e8;
		color: #1f5e40;
	}
	.message.ko {
		background: #fbe9e4;
		color: #8a2a12;
	}
	.note {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--na-muted);
	}
	@media (max-width: 720px) {
		.subscribe {
			padding: 1.125rem;
			border-radius: 18px;
			gap: 1.125rem;
		}
		h2 {
			font-size: 1.3125rem;
		}
		.head p {
			font-size: 0.8125rem;
		}
		.head {
			flex-wrap: nowrap;
			align-items: flex-start;
		}
		.head > div {
			min-width: 0;
		}
		.head img {
			width: 84px;
		}
		.cards {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.5rem;
		}
		.card {
			min-height: 3.75rem;
		}
		.row button {
			flex: 1 1 100%;
			width: 100%;
		}
	}
</style>
