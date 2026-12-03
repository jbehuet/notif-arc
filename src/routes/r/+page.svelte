<script>
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { safeRedirectTarget } from '$lib/utils/redirect.js';
	import Panel from '$lib/components/Panel.svelte';

	let to = '/';
	let event;

	onMount(async () => {
		const params = page.url.searchParams;
		// Seuls les domaines de src/lib/shared/redirectDomains.js sont suivis ; sinon retour à l'accueil.
		to = safeRedirectTarget(params.get('to')) ?? '/';
		event = params.get('event') ?? 'email_click';

		if (typeof window.umami !== 'undefined') {
			try {
				window.umami.track(event);
			} catch (err) {
				console.warn('Umami tracking error', err);
			}
		}

		setTimeout(() => {
			window.location.href = to;
		}, 200);
	});
</script>

<svelte:head>
	<title>Redirection - NotifArc</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<Panel title="Redirection en cours…" logo={false}>
	<p>
		Si rien ne se passe,
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- redirection externe -->
		<a href={to}>cliquez ici</a>.
	</p>
</Panel>

<style>
	p {
		margin: 0;
		color: var(--na-muted);
	}
</style>
