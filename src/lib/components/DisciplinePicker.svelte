<script>
	import { CATEGORIES } from '#lib/shared/categories.js';

	/** Disciplines cochées (slugs), liées au formulaire parent. */
	let { selected = $bindable([]), legend = 'Disciplines' } = $props();

	const categories = CATEGORIES.filter((c) => !c.disabled);
</script>

<fieldset class="disciplines">
	<legend>{legend}</legend>
	<div class="cards">
		{#each categories as c (c.slug)}
			<label class="card" style="--c: {c.color}; --bg: {c.bg}">
				<input type="checkbox" value={c.slug} bind:group={selected} />
				<span class="top">
					<span class="dot" aria-hidden="true"></span>
					<span class="label">{c.label}</span>
					<span class="box" aria-hidden="true">
						<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12l5 5 9-10" /></svg>
					</span>
				</span>
				<span class="sub">{c.subtitle}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	.disciplines {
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
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.625rem;
	}
	.card {
		position: relative;
		box-sizing: border-box;
		width: 100%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.25rem;
		min-height: 4.75rem;
		margin: 0;
		padding: 0.75rem 0.625rem 0.75rem 0.75rem;
		border: 1.5px solid var(--na-border-strong);
		border-radius: 6px;
		background: #fff;
		cursor: pointer;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}
	.card input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.card:has(input:checked) {
		border-color: var(--na-primary);
		background: #f1f5fb;
	}
	.card:has(input:focus-visible) {
		outline: 3px solid color-mix(in srgb, var(--na-primary) 45%, transparent);
		outline-offset: 2px;
	}
	.dot {
		flex: 0 0 10px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--na-border-strong);
	}
	.card:has(input:checked) .dot {
		background: var(--c);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.label {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.sub {
		padding-left: 1.125rem;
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
	@media (max-width: 720px) {
		.cards {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.5rem;
		}
		.card {
			min-height: 3.75rem;
		}
	}
</style>
