<script>
	import { resolve } from '$app/paths';
	import DisciplinePicker from '$lib/components/DisciplinePicker.svelte';
	import Panel from '$lib/components/Panel.svelte';
	import LeaguePicker from '$lib/components/LeaguePicker.svelte';
	import DepartmentPicker from '$lib/components/DepartmentPicker.svelte';

	let { data } = $props();

	const user = data.user;
	let selected = $state([...(user?.categories ?? [])]);
	let departments = $state([...(user?.departments ?? [])]);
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
				body: JSON.stringify({
					email: user.email,
					token: user.token,
					categories: selected,
					departments,
					honey
				})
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

<Panel title="Gérer mes préférences" subtitle={user ? `Alertes envoyées à ${user.email}` : ''}>
	{#if !user}
		<p class="na-message ko" role="alert">{data.message}</p>
		<div class="na-actions">
			<a class="na-btn-secondary" href={resolve('/')}>Retour à l’accueil</a>
		</div>
	{:else if user.status === 'unsubscribed'}
		<p class="na-message info">
			Vous êtes désinscrit : aucune alerte ne vous est envoyée. Pour recevoir à nouveau les alertes,
			inscrivez-vous depuis l’accueil.
		</p>
		<div class="na-actions">
			<a class="na-btn-secondary" href={resolve('/')}>Retour à l’accueil</a>
		</div>
	{:else}
		<form onsubmit={submit} oninput={() => (message = '')}>
			<LeaguePicker legend="Ligue suivie" />
			<DisciplinePicker bind:selected legend="Disciplines suivies" />
			<DepartmentPicker bind:selected={departments} open={(user.departments ?? []).length > 0} />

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
				<p role="status" class="na-message" class:ok class:ko={!ok}>{message}</p>
			{/if}

			<div class="na-actions">
				<button type="submit" class="na-btn" disabled={saving}>
					{saving ? 'Enregistrement…' : 'Enregistrer mes préférences'}
				</button>
				<a class="na-btn-secondary" href={resolve('/')}>Retour à l’accueil</a>
			</div>
		</form>

		<p class="unsubscribe">
			Vous ne souhaitez plus recevoir d’alertes ?
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien interne avec le jeton de l'abonné -->
			<a href={`${resolve('/unsubscribe')}?t=${encodeURIComponent(user.token)}`}>Se désinscrire</a>
		</p>
	{/if}
</Panel>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 1.125rem;
		margin: 0;
	}
	.honey {
		position: absolute;
		left: -10000px;
		width: 1px;
		height: 1px;
	}
	.na-message.ok,
	.na-message.ko {
		align-self: stretch;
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
</style>
