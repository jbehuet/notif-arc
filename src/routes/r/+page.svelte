<script>
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { safeRedirectTarget } from '$lib/utils/redirect.js';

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
	<title>Redirection...</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="container">
	<article class="redirect">
		<p class="no-margin"><em>Redirection en cours...</em></p>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- redirection externe -->
		<small>Si rien ne se passe, <a href={to}>clique ici</a>.</small>
	</article>
</main>
