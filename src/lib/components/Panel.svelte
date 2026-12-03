<script>
	/**
	 * Carte centrée commune aux pages ouvertes depuis les emails (préférences, confirmation,
	 * désinscription, erreurs…).
	 */
	let { title, subtitle = '', children } = $props();
</script>

<section class="na-page">
	<div class="na-panel">
		<div class="head">
			<h1>{title}</h1>
			{#if subtitle}<p>{subtitle}</p>{/if}
		</div>
		{@render children?.()}
	</div>
</section>

<style>
	.na-page {
		max-width: 880px;
		margin: 0 auto;
		padding: 0.5rem 0 1rem;
	}
	.na-panel {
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
		padding-bottom: 1rem;
		border-bottom: 1px solid var(--na-border);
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
	@media (max-width: 720px) {
		.na-page {
			padding: 0.5rem 0.5rem 1rem;
		}
		.na-panel {
			padding: 1.125rem;
			border-radius: 18px;
		}
		h1 {
			font-size: 1.3125rem;
		}
	}
</style>
