<script>
	/**
	 * Carte centrée commune aux pages ouvertes depuis les emails (préférences, confirmation,
	 * désinscription, erreurs…).
	 */
	let { title, subtitle = '', logo = true, children } = $props();
</script>

<section class="na-page">
	<div class="na-panel">
		<div class="head">
			<div>
				<h1>{title}</h1>
				{#if subtitle}<p>{subtitle}</p>{/if}
			</div>
			{#if logo}
				<img src="/logo-nouvelle-aquitaine.png" alt="Région Nouvelle-Aquitaine" width="110" />
			{/if}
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
		.head {
			align-items: flex-start;
		}
		.head img {
			width: 84px;
		}
	}
</style>
