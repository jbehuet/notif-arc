<script>
	import { resolve } from '$app/paths';
	import { APP_VERSION } from '$lib/shared/version.js';
</script>

<footer class="site-footer">
	<div class="inner">
		<span>NotifArc - Projet indépendant</span>
		<span class="links">
			<a href={resolve('/confidentialite')}>Confidentialité</a>
			<a href="mailto:jbehuet@gmail.com">Contact</a>
			<span>v{APP_VERSION}</span>
		</span>
	</div>
</footer>

<style>
	.site-footer {
		margin-top: auto;
		border-top: 1px solid var(--na-border);
		background: #fff;
		font-size: 0.875rem;
		color: var(--na-muted);
	}
	.inner {
		max-width: 1120px;
		margin: 0 auto;
		padding: 1rem 1.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}
	.links {
		display: flex;
		align-items: center;
		gap: 1.25rem;
	}
	.links a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
	}
</style>
