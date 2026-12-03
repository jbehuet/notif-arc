<script>
	import SubscribeForm from '$lib/components/SubscribeForm.svelte';
	import MandatesList from '$lib/components/MandatesList.svelte';

	let { data } = $props();
</script>

<section class="hero">
	<div class="intro">
		<p class="eyebrow">Alertes mandats · tir à l’arc</p>
		<h1>Soyez prévenu dès qu’un mandat est publié.</h1>
		<p class="lead">Un email dès qu’une compétition apparaît dans vos disciplines.</p>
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
		max-width: 1120px;
		margin: 0 auto;
		margin-bottom: 0;
		padding: 3rem 1.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2.5rem;
	}
	.intro {
		flex: 1 1 260px;
		max-width: 320px;
		min-width: 0;
	}
	.eyebrow {
		margin: 0 0 0.75rem;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--na-teal);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	h1 {
		margin: 0 0 1rem;
		font-family: var(--na-font-title);
		font-weight: 700;
		font-size: 2.375rem;
		line-height: 1.08;
		letter-spacing: -0.02em;
		color: var(--na-ink);
	}
	.lead {
		margin: 0 0 1.25rem;
		font-size: 1rem;
		line-height: 1.55;
		color: var(--na-text-2);
	}
	ul {
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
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
		stroke: var(--na-teal);
		stroke-width: 2.4;
	}
	@media (max-width: 720px) {
		.hero {
			padding: 1.5rem 1rem;
			gap: 1.125rem;
		}
		.intro {
			max-width: none;
		}
		.eyebrow,
		ul {
			display: none;
		}
		h1 {
			font-size: 1.75rem;
			line-height: 1.1;
			margin-bottom: 0.5rem;
		}
		.lead {
			margin: 0;
			font-size: 0.9375rem;
		}
	}
</style>
