<script>
	import { LEAGUES } from '$lib/shared/leagues.js';

	/**
	 * Ligues cochées (slugs). Tant qu'une seule ligue est disponible, elle est cochée et
	 * verrouillée ; le choix de plusieurs ligues viendra avec les suivantes.
	 */
	let { selected = $bindable(LEAGUES.map((l) => l.slug)), legend = 'Ligue' } = $props();

	const locked = LEAGUES.length === 1;
</script>

<fieldset class="leagues">
	<legend>{legend}</legend>
	<div class="cards">
		{#each LEAGUES as l (l.slug)}
			<label class="card">
				<input type="checkbox" value={l.slug} bind:group={selected} disabled={locked} />
				<img src={l.logo} alt={l.logoAlt} width="31" height="40" />
				<span class="text">
					<span class="label">{l.label}</span>
					<span class="sub">{l.source}</span>
				</span>
				<span class="box" aria-hidden="true">
					<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12l5 5 9-10" /></svg>
				</span>
			</label>
		{/each}
		<p class="soon">D’autres ligues arriveront prochainement.</p>
	</div>
</fieldset>

<style>
	.leagues {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		font-size: 0.9375rem;
		font-weight: 600;
		margin-bottom: 0.5rem;
		color: var(--na-ink);
	}
	.cards {
		display: flex;
		flex-wrap: wrap;
		gap: 0.625rem;
	}
	.card {
		position: relative;
		box-sizing: border-box;
		flex: 0 0 auto;
		width: auto;
		min-width: calc((100% - 1.25rem) / 3);
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 4.75rem;
		margin: 0;
		padding: 0.625rem 0.625rem 0.625rem 0.75rem;
		border: 1.5px solid var(--na-border-strong);
		border-radius: 6px;
		background: #fff;
		cursor: pointer;
	}
	/* Case masquée (y compris verrouillée, que Pico rend semi-opaque) : la carte sert de case. */
	.card input {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: 0;
		padding: 0;
		border: 0;
		overflow: hidden;
		clip-path: inset(50%);
		pointer-events: none;
	}
	.card:has(input:disabled) {
		cursor: default;
	}
	.card:has(input:checked) {
		border-color: var(--na-primary);
		background: #f1f5fb;
	}
	.card:has(input:focus-visible) {
		outline: 3px solid color-mix(in srgb, var(--na-primary) 45%, transparent);
		outline-offset: 2px;
	}
	img {
		flex: 0 0 auto;
		height: 2.5rem;
		width: auto;
	}
	.text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	.label {
		white-space: nowrap;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.sub {
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	.box {
		flex: 0 0 20px;
		width: 20px;
		height: 20px;
		box-sizing: border-box;
		border-radius: 4px;
		border: 1.5px solid #9aa5b4;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.box svg {
		fill: none;
		stroke: #fff;
		stroke-width: 3;
		visibility: hidden;
	}
	.card:has(input:checked) .box {
		background: var(--na-primary);
		border-color: var(--na-primary);
	}
	.card:has(input:checked) .box svg {
		visibility: visible;
	}
	.soon {
		flex: 1 1 14rem;
		display: flex;
		align-items: center;
		margin: 0;
		padding: 0 1rem;
		border: 1.5px dashed var(--na-border-strong);
		border-radius: 6px;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	@media (max-width: 720px) {
		.cards {
			flex-direction: column;
			gap: 0.5rem;
		}
		.card {
			width: 100%;
			min-height: 3.75rem;
		}
		.soon {
			flex: 0 0 auto;
			min-height: 2.75rem;
		}
	}
</style>
