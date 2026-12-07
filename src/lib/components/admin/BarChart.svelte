<script>
	/**
	 * Histogramme simple, une seule série. Survol : valeur de la barre ; tableau masqué
	 * pour les lecteurs d'écran.
	 * @type {{ items: { label: string, count: number, detail?: string }[], title: string, unit: string, unitOne?: string, axisSuffix?: string }}
	 */
	let { items, title, unit, unitOne = unit, axisSuffix = '' } = $props();

	const W = 640;
	const H = 220;
	const PAD = { top: 12, right: 8, bottom: 28, left: 32 };
	const plotW = W - PAD.left - PAD.right;
	const plotH = H - PAD.top - PAD.bottom;

	const max = $derived(Math.max(1, ...items.map((i) => i.count)));
	// Graduations entières : 0, la moitié et le maximum arrondi.
	const top = $derived(max <= 4 ? max : Math.ceil(max / 4) * 4);
	const ticks = $derived(
		top <= 4 ? [...Array(top + 1).keys()] : [0, top / 4, top / 2, (3 * top) / 4, top]
	);
	const slot = $derived(plotW / items.length);
	const barW = $derived(Math.max(6, Math.min(36, slot - 8)));
	const y = (v) => PAD.top + plotH - (v / top) * plotH;

	let hover = $state(-1);
</script>

<figure class="chart">
	<figcaption class="visually-hidden">{title}</figcaption>
	<div class="plot">
		<svg viewBox="0 0 {W} {H}" role="img" aria-label={title}>
			{#each ticks as t (t)}
				<line class="grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
				<text class="tick" x={PAD.left - 8} y={y(t) + 4} text-anchor="end">{t}{axisSuffix}</text>
			{/each}
			{#each items as item, i (item.label)}
				{@const x = PAD.left + i * slot + (slot - barW) / 2}
				{@const h = PAD.top + plotH - y(item.count)}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<g onmouseenter={() => (hover = i)} onmouseleave={() => (hover = -1)}>
					<rect class="hit" x={PAD.left + i * slot} y={PAD.top} width={slot} height={plotH} />
					{#if item.count > 0}
						<path
							class="bar"
							class:dim={hover !== -1 && hover !== i}
							d="M{x},{y(0)} v{-(h - Math.min(4, h))} q0,{-Math.min(4, h)} {Math.min(
								4,
								h
							)},{-Math.min(4, h)} h{barW - 2 * Math.min(4, h)} q{Math.min(4, h)},0 {Math.min(
								4,
								h
							)},{Math.min(4, h)} v{h - Math.min(4, h)} z"
						/>
					{/if}
					{#if i % Math.ceil(items.length / 12) === 0}
						<text class="label" x={PAD.left + i * slot + slot / 2} y={H - 8} text-anchor="middle"
							>{item.label}</text
						>
					{/if}
				</g>
			{/each}
			<line class="axis" x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} />
		</svg>
		{#if hover !== -1}
			{@const item = items[hover]}
			<div
				class="tooltip"
				style="left: {((PAD.left + hover * slot + slot / 2) / W) * 100}%; top: {(y(item.count) /
					H) *
					100}%"
			>
				<strong>{item.count} {item.count > 1 ? unit : unitOne}</strong>
				<span>{item.label}</span>
				{#if item.detail}<span>{item.detail}</span>{/if}
			</div>
		{/if}
	</div>
	<!-- Masqué dans un conteneur : la légende d'un tableau échappe au masquage posé sur le tableau lui-même. -->
	<div class="visually-hidden">
		<table>
			<caption>{title}</caption>
			<tbody>
				{#each items as item (item.label)}
					<tr><th scope="row">{item.label}</th><td>{item.count}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</figure>

<style>
	.chart {
		margin: 0;
	}
	.plot {
		position: relative;
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.grid {
		stroke: #eef1f6;
		stroke-width: 1;
	}
	.axis {
		stroke: var(--na-border-strong);
		stroke-width: 1;
	}
	.tick,
	.label {
		fill: var(--na-muted);
		font-size: 11px;
	}
	.hit {
		fill: transparent;
	}
	.bar {
		fill: var(--na-primary);
		transition: opacity 0.12s;
	}
	.bar.dim {
		opacity: 0.45;
	}
	.tooltip {
		position: absolute;
		transform: translate(-50%, calc(-100% - 8px));
		display: flex;
		flex-direction: column;
		padding: 0.375rem 0.625rem;
		border-radius: 6px;
		background: var(--na-ink);
		color: #fff;
		font-size: 0.75rem;
		line-height: 1.4;
		white-space: nowrap;
		pointer-events: none;
	}
	.visually-hidden {
		position: absolute;
		white-space: nowrap;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
