<script>
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { safeRedirectTarget } from '#lib/utils/redirect.js';
	import Panel from '#lib/components/Panel.svelte';

	let to = '/';
	let event;

	onMount(async () => {
		const params = page.url.searchParams;
		// Seuls les domaines de src/lib/shared/redirectDomains.js sont suivis ; sinon retour à l'accueil.
		to = safeRedirectTarget(params.get('to')) ?? '/';
		event = params.get('event') ?? 'email_click';

		// Activité de l'abonné (lien d'email avec identifiant « a ») : voir src/lib/shared/activity.js.
		const a = params.get('a');
		if (a && /^[0-9a-f]{16}$/.test(a)) {
			// « to » : lien du mandat, pour les mandats les plus consultés.
			const body = JSON.stringify({ a, c: params.get('c') ?? '', to });
			try {
				const sent = navigator.sendBeacon?.(
					'/api/activity',
					new Blob([body], { type: 'application/json' })
				);
				if (!sent) {
					fetch('/api/activity', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body,
						keepalive: true
					}).catch(() => {});
				}
			} catch {
				// l'enregistrement du clic ne doit jamais bloquer la redirection
			}
		}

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
	<!-- Le site de destination ne reçoit pas les paramètres du lien (identifiant d'activité). -->
	<meta name="referrer" content="origin" />
</svelte:head>

<Panel title="Redirection en cours…">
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
