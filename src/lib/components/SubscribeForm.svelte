<script>
	import { CATEGORIES } from '$lib/shared/categories.js';
	import DisciplinePicker from './DisciplinePicker.svelte';

	let selected = $state(CATEGORIES.filter((c) => !c.disabled).map((c) => c.slug));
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

	<DisciplinePicker bind:selected />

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
		.row button {
			flex: 1 1 100%;
			width: 100%;
		}
	}
</style>
