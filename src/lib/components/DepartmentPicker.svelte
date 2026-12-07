<script>
	import { DEPARTMENTS } from '#lib/shared/departments.js';

	/**
	 * Départements choisis (codes). Aucun = tous les départements.
	 * Repliable : la plupart des abonnés veulent toute la ligue.
	 */
	let { selected = $bindable([]), open = false } = $props();

	// État local : la liste reste ouverte pendant qu'on coche (`open` = état initial).
	let isOpen = $state(open);

	const summary = $derived(
		selected.length === 0
			? 'Tous les départements'
			: selected.length <= 3
				? DEPARTMENTS.filter((d) => selected.includes(d.code))
						.map((d) => `${d.name} (${d.code})`)
						.join(', ')
				: `${selected.length} départements`
	);
</script>

<details class="departments" bind:open={isOpen}>
	<summary>
		<span class="title">Départements <span class="optional">(facultatif)</span></span>
		<span class="value">{summary}</span>
	</summary>
	<div class="body">
		<p class="hint">
			Ne cochez rien pour recevoir les mandats de toute la ligue. Les mandats dont le département
			n’est pas indiqué vous sont toujours envoyés.
		</p>
		<fieldset>
			<legend class="visually-hidden">Départements</legend>
			<div class="grid">
				{#each DEPARTMENTS as d (d.code)}
					<label class="dep">
						<input type="checkbox" value={d.code} bind:group={selected} />
						<span class="code">{d.code}</span>
						<span class="name">{d.name}</span>
					</label>
				{/each}
			</div>
		</fieldset>
		{#if selected.length > 0}
			<button type="button" class="reset" onclick={() => (selected = [])}>
				Tous les départements
			</button>
		{/if}
	</div>
</details>

<style>
	.departments {
		margin: 0;
		border: 1.5px solid var(--na-border-strong);
		border-radius: 6px;
		background: #fff;
	}
	summary {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25rem 1rem;
		margin: 0;
		padding: 0.875rem 1rem;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		display: none;
	}
	.title {
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--na-ink);
	}
	.title::before {
		content: '▸';
		display: inline-block;
		width: 1rem;
		color: var(--na-primary);
		transition: transform 0.15s;
	}
	details[open] .title::before {
		transform: rotate(90deg);
	}
	.optional {
		font-weight: 400;
		color: var(--na-muted);
	}
	.value {
		font-size: 0.875rem;
		color: var(--na-primary);
		font-weight: 600;
	}
	.body {
		padding: 0 1rem 1rem;
	}
	.hint {
		margin: 0 0 0.75rem;
		font-size: 0.8125rem;
		color: var(--na-muted);
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.dep {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		margin: 0;
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--na-border-strong);
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.875rem;
	}
	.dep input {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: 0;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.dep:has(input:checked) {
		border-color: var(--na-primary);
		background: #f1f5fb;
	}
	.dep:has(input:focus-visible) {
		outline: 3px solid color-mix(in srgb, var(--na-primary) 45%, transparent);
		outline-offset: 2px;
	}
	.code {
		flex: 0 0 auto;
		min-width: 1.75rem;
		padding: 0.0625rem 0.25rem;
		border-radius: 4px;
		background: #eef1f6;
		text-align: center;
		font-weight: 700;
		color: var(--na-ink);
	}
	.dep:has(input:checked) .code {
		background: var(--na-primary);
		color: #fff;
	}
	.name {
		min-width: 0;
		line-height: 1.2;
		overflow-wrap: anywhere;
		color: var(--na-text-2);
	}
	.reset {
		width: auto;
		margin: 0.75rem 0 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--na-primary);
		font-size: 0.8125rem;
		font-weight: 600;
		text-decoration: underline;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (max-width: 720px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.dep {
			padding: 0.5rem;
			font-size: 0.8125rem;
		}
	}
</style>
