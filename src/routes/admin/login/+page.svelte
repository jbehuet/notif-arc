<script>
	import { resolve } from '$app/paths';
	let { data, form } = $props();
	let show = $state(false);
</script>

<svelte:head>
	<title>Connexion - Admin NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="login">
	<div class="brand">
		<img src="/notif-arc-logo-512.png" alt="" width="40" height="40" />
		<span>NotifArc</span>
		<span class="badge">Admin</span>
	</div>

	<div class="card">
		<div>
			<h1>Connexion</h1>
			<p class="sub">Espace réservé à l’administration de NotifArc.</p>
		</div>

		{#if !data.configured}
			<p role="alert" class="na-message ko">
				L’administration n’est pas configurée (variables ADMIN_EMAIL et ADMIN_PASSWORD_HASH).
			</p>
		{:else}
			<form method="POST">
				{#if form?.error}
					<p role="alert" class="na-message ko">Email ou mot de passe incorrect.</p>
				{/if}
				<div class="field">
					<label for="admin-email">Email</label>
					<input
						id="admin-email"
						name="email"
						type="email"
						autocomplete="username"
						required
						value={form?.email ?? ''}
					/>
				</div>
				<div class="field">
					<label for="admin-password">Mot de passe</label>
					<div class="password">
						<input
							id="admin-password"
							name="password"
							type={show ? 'text' : 'password'}
							autocomplete="current-password"
							required
						/>
						<button type="button" onclick={() => (show = !show)} aria-pressed={show}>
							{show ? 'Masquer' : 'Afficher'}
						</button>
					</div>
				</div>
				<button type="submit" class="na-btn submit">Se connecter</button>
			</form>
		{/if}
	</div>

	<p class="back">
		<a href={resolve('/')}>
			<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
				><path d="M15 18l-6-6 6-6" /></svg
			>
			Retour au site
		</a>
	</p>

	<ul class="notes">
		<li>Session ouverte 7 jours sur cet appareil.</li>
		<li>Mot de passe oublié : il se change dans les variables Netlify.</li>
	</ul>
</div>

<style>
	.login {
		max-width: 28rem;
		margin: 0 auto;
		padding: 3rem 1rem;
	}
	.brand {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.625rem;
		margin-bottom: 1.5rem;
		font-family: var(--na-font-title);
		font-size: 1.5rem;
		font-weight: 700;
	}
	.badge {
		padding: 0.1875rem 0.625rem;
		border-radius: 999px;
		background: var(--na-ink);
		color: #fff;
		font-family: var(--pico-font-family);
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		padding: 2rem;
		border: 1px solid var(--na-border);
		border-radius: 8px;
		background: #fff;
		box-shadow: 0 12px 32px rgba(18, 35, 43, 0.06);
	}
	h1 {
		margin: 0 0 0.375rem;
		font-family: var(--na-font-title);
		font-size: 1.625rem;
		font-weight: 600;
	}
	.sub {
		margin: 0;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		margin: 0;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}
	label {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.field input {
		height: 3rem;
		min-height: 3rem;
		margin: 0;
		padding: 0 0.875rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 6px;
		font-size: 1rem;
	}
	.password {
		display: flex;
		align-items: center;
		border: 1px solid var(--na-border-strong);
		border-radius: 6px;
		background: #fff;
	}
	.field .password input {
		height: 2.875rem;
		min-height: 0;
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
	}
	.field .password input:focus {
		box-shadow: none;
	}
	.password:focus-within {
		outline: 3px solid color-mix(in srgb, var(--na-primary) 35%, transparent);
	}
	.password button {
		width: auto;
		min-height: 2.75rem;
		margin: 0;
		padding: 0 0.875rem;
		border: 0;
		background: transparent;
		color: var(--na-primary);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.submit {
		width: 100%;
		min-height: 3.125rem;
	}
	.back {
		margin: 1.25rem 0 0;
		text-align: center;
	}
	.back a {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		color: var(--na-primary);
		font-size: 0.9375rem;
		font-weight: 600;
		text-decoration: none;
	}
	.back a:hover {
		text-decoration: underline;
	}
	.back svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
	}
	.notes {
		margin: 1.25rem 0 0;
		padding: 0;
		list-style: none;
		text-align: center;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--na-muted);
	}
	.notes li {
		list-style: none;
		margin: 0 0 0.25rem;
	}
</style>
