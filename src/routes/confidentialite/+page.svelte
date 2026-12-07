<script>
	import Panel from '$lib/components/Panel.svelte';
</script>

<svelte:head>
	<title>Confidentialité - NotifArc</title>
	<meta name="description" content="Données enregistrées par NotifArc et vos droits." />
</svelte:head>

<Panel title="Confidentialité">
	<div class="text">
		<p>
			NotifArc est un projet indépendant, édité par Jérôme BEHUET. Contact :
			<a href="mailto:jbehuet@gmail.com">jbehuet@gmail.com</a>
		</p>

		<h2>Données enregistrées</h2>
		<p>
			Votre adresse email, vos préférences d’alerte (disciplines, départements) et vos clics sur les
			liens des emails.
		</p>

		<h2>Pourquoi</h2>
		<p>Pour vous envoyer les mandats. Aucun partage, aucune revente.</p>

		<h2>Services utilisés</h2>
		<p>
			Netlify (hébergement), Resend (envoi des emails), Umami (statistiques de visite anonymes, sans
			cookie).
		</p>

		<h2>Vos droits</h2>
		<p>
			Désinscription depuis le lien présent dans chaque email, ou en me contactant. Sur demande, vos
			données sont supprimées.
		</p>

		<h2>Hébergeur</h2>
		<p>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- lien externe -->
			Netlify, Inc., États-Unis (<a href="https://www.netlify.com" rel="external">netlify.com</a>).
		</p>
	</div>
</Panel>

<style>
	.text {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		font-size: 0.9375rem;
		line-height: 1.6;
		color: var(--na-text-2);
	}
	h2 {
		margin: 1rem 0 0;
		font-family: var(--na-font-title);
		font-size: 1.0625rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	p {
		margin: 0;
	}
	a {
		color: var(--na-primary);
	}
</style>
