<script>
	import { resolve } from '$app/paths';
	import DisciplinePicker from '$lib/components/DisciplinePicker.svelte';

	let { data } = $props();

	const user = data.user;
	let selected = $state([...(user?.categories ?? [])]);
	let honey = $state('');
	let message = $state('');
	let ok = $state(false);
	let saving = $state(false);

	async function submit(e) {
		e.preventDefault();
		message = '';
		ok = false;
		if (selected.length === 0) {
			message = 'Veuillez sélectionner au moins une discipline.';
			return;
		}
		saving = true;
		try {
			const res = await fetch('/api/preferences', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: user.email, token: user.token, categories: selected, honey })
			});
			const result = await res.json().catch(() => null);
			ok = res.ok;
			message =
				result?.message ??
				(res.ok ? 'Préférences enregistrées.' : 'Une erreur est survenue. Réessayez plus tard.');
		} catch {
			message = 'Une erreur est survenue. Réessayez plus tard.';
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head>
	<title>Mes préférences — NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="page">
	<div class="panel">
		<div class="head">
			<div>
				<h1>Gérer mes préférences</h1>
				{#if user}
					<p>Alertes envoyées à <strong>{user.email}</strong></p>
				{/if}
			</div>
			<img src="/logo-nouvelle-aquitaine.png" alt="Région Nouvelle-Aquitaine" width="110" />
		</div>

		{#if !user}
			<p class="message ko" role="alert">{data.message}</p>
			<a class="secondary" href={resolve('/')}>Retour à l’accueil</a>
		{:else if user.status === 'unsubscribed'}
			<p class="message info">
				Vous êtes désinscrit : aucune alerte ne vous est envoyée. Pour recevoir à nouveau les
				alertes, inscrivez-vous depuis l’accueil.
			</p>
			<a class="secondary" href={resolve('/')}>Retour à l’accueil</a>
		{:else}
			<form onsubmit={submit} oninput={() => (message = '')}>
				<DisciplinePicker bind:selected legend="Disciplines suivies" />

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

				<div class="actions">
					<button type="submit" disabled={saving}>
						{saving ? 'Enregistrement…' : 'Enregistrer mes préférences'}
					</button>
					<a class="secondary" href={resolve('/')}>Retour à l’accueil</a>
				</div>
			</form>

			<p class="unsubscribe">
				Vous ne souhaitez plus recevoir d’alertes ?
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien interne avec le jeton de l'abonné -->
				<a href={`${resolve('/unsubscribe')}?t=${encodeURIComponent(user.token)}`}>Se désinscrire</a
				>
			</p>
		{/if}
	</div>
</section>

<style>
	.page {
		max-width: 880px;
		margin: 0 auto;
		padding: 0.5rem 0 1rem;
	}
	.panel {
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
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-bottom: 1rem;
		border-bottom: 1px solid var(--na-border);
	}
	.head > div {
		min-width: 0;
	}
	h1 {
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
		overflow-wrap: anywhere;
	}
	.head img {
		flex: 0 0 auto;
		height: auto;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 1.125rem;
		margin: 0;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}
	.actions button {
		width: auto;
		min-height: 3.25rem;
		margin: 0;
		padding: 0 1.75rem;
		border: 0;
		border-radius: 12px;
		background: var(--na-teal);
		color: #fff;
		font-size: 1rem;
		font-weight: 600;
	}
	.actions button:hover {
		background: var(--na-teal-dark);
	}
	.secondary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		align-self: flex-start;
		min-height: 3.25rem;
		padding: 0 1.25rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 12px;
		color: var(--na-ink);
		font-weight: 500;
		text-decoration: none;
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
	.message.info {
		background: #fff3cd;
		color: #5c4400;
	}
	.unsubscribe {
		margin: 0;
		padding-top: 1rem;
		border-top: 1px solid var(--na-border);
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.unsubscribe a {
		color: #a8361b;
	}
	@media (max-width: 720px) {
		.page {
			padding: 0.5rem 0.5rem 1rem;
		}
		.panel {
			padding: 1.125rem;
			border-radius: 18px;
		}
		h1 {
			font-size: 1.3125rem;
		}
		.head {
			align-items: flex-start;
		}
		.head img {
			width: 84px;
		}
		.actions button,
		.secondary {
			flex: 1 1 100%;
			width: 100%;
		}
	}
</style>
