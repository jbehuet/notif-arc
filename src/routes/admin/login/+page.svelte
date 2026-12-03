<script>
	export let data;
	export let form;
	let show = false;
</script>

<svelte:head>
	<title>Connexion — Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<article class="admin-login">
	<header>
		<h1>Connexion</h1>
		<p>Espace réservé à l’administration de NotifArc.</p>
	</header>

	{#if !data.configured}
		<p role="alert" class="error">
			L’administration n’est pas configurée (variables ADMIN_EMAIL et ADMIN_PASSWORD_HASH).
		</p>
	{:else}
		<form method="POST">
			{#if form?.error}
				<p role="alert" class="error">Email ou mot de passe incorrect.</p>
			{/if}
			<label>
				Email
				<input
					name="email"
					type="email"
					autocomplete="username"
					required
					value={form?.email ?? ''}
				/>
			</label>
			<label>
				Mot de passe
				<fieldset role="group">
					<input
						name="password"
						type={show ? 'text' : 'password'}
						autocomplete="current-password"
						required
					/>
					<button type="button" class="outline" on:click={() => (show = !show)} aria-pressed={show}>
						{show ? 'Masquer' : 'Afficher'}
					</button>
				</fieldset>
			</label>
			<button type="submit">Se connecter</button>
		</form>
		<p><small>Session ouverte 7 jours sur cet appareil.</small></p>
	{/if}
</article>

<style>
	.admin-login {
		max-width: 26rem;
		margin: 2rem auto;
	}
</style>
