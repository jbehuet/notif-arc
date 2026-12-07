<script>
	/**
	 * Jauge « N / seuil alertes sans clic » : neutre, puis orange à 60 % du seuil, rouge au
	 * seuil (inactif).
	 */
	let { value = 0, threshold = 8, size = 'sm' } = $props();

	const filled = $derived(Math.min(value, threshold));
	const level = $derived(
		value >= threshold ? 'ko' : value >= Math.ceil(threshold * 0.6) ? 'warn' : 'ok'
	);
</script>

<div
	class="gauge {level} {size}"
	role="img"
	aria-label="{value} alerte{value > 1 ? 's' : ''} sans clic sur {threshold}"
>
	{#each Array.from({ length: threshold }, (_, n) => n) as i (i)}
		<i class:f={i < filled}></i>
	{/each}
</div>

<style>
	.gauge {
		display: flex;
		gap: 2px;
		width: 100%;
	}
	i {
		flex: 1;
		height: 6px;
		border-radius: 2px;
		background: #e5eaf2;
	}
	.lg i {
		height: 8px;
	}
	.ok i.f {
		background: #9fc3c3;
	}
	.warn i.f {
		background: #d9a441;
	}
	.ko i.f {
		background: #c9472a;
	}
</style>
