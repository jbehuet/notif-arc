<script>
	import SubscribeForm from '$lib/components/SubscribeForm.svelte';
	import MandatesList from '$lib/components/MandatesList.svelte';

	let { data } = $props();
</script>

<section class="hero">
	<div class="intro">
		<h1>Un email dès qu’un mandat est publié.</h1>
		<ul>
			<li>
				<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"
					><path d="M5 12l5 5 9-10" /></svg
				>Gratuit, sans compte à créer
			</li>
			<li>
				<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"
					><path d="M5 12l5 5 9-10" /></svg
				>Désinscription en un clic
			</li>
		</ul>
	</div>
	<SubscribeForm />
</section>

<MandatesList events={data.events} savedAt={data.savedAt} />

<style>
	.hero {
		max-width: 880px;
		margin: 0 auto;
		margin-bottom: 0;
		padding: 2rem 1.5rem 2.5rem;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}
	.intro {
		min-width: 0;
	}
	h1 {
		margin: 0 0 0.625rem;
		font-family: var(--na-font-title);
		font-weight: 600;
		font-size: 1.625rem;
		line-height: 1.25;
		color: var(--na-ink);
	}
	/* Petit trait jaune (le centre de la cible) sous le titre. */
	h1::after {
		content: '';
		display: block;
		width: 3.5rem;
		height: 4px;
		margin: 0.6rem auto 0;
		border-radius: 2px;
		background: var(--na-target-gold);
	}
	ul {
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		font-size: 0.875rem;
		color: var(--na-text-2);
	}
	li {
		list-style: none;
		margin: 0;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	li svg {
		fill: none;
		stroke: var(--na-primary);
		stroke-width: 2.4;
	}
	.intro {
		text-align: center;
	}
	ul {
		justify-content: center;
	}
	@media (max-width: 720px) {
		.hero {
			padding: 1.5rem 1rem;
			gap: 1.125rem;
		}
		ul {
			display: none;
		}
		h1 {
			margin: 0;
			/* Une seule ligne sur téléphone : la taille suit la largeur de l'écran. */
			font-size: clamp(0.9375rem, 4.6vw, 1.25rem);
		}
	}
</style>
