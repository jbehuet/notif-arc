<script>
	/** Dernier passage de la tâche planifiée : { when, ok, text } ou null. */
	let { run } = $props();
</script>

<div class="last-run">
	<span class="dot" class:ko={run && !run.ok} class:none={!run} aria-hidden="true"></span>
	{#if run}
		<span
			>Dernière vérification CRNATA : <strong>{run.when}</strong>, {run.text
				.charAt(0)
				.toLowerCase() + run.text.slice(1)}</span
		>
	{:else}
		<span>Aucune vérification CRNATA dans les dernières 48 h.</span>
	{/if}
</div>

<style>
	.last-run {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.625rem 0.875rem;
		border: 1px solid var(--na-border);
		border-radius: 12px;
		background: #fff;
		font-size: 0.875rem;
	}
	.dot {
		flex: 0 0 10px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: #2f8f5b;
	}
	.dot.ko {
		background: #c9472a;
	}
	.dot.none {
		background: #9aa8ad;
	}
</style>
