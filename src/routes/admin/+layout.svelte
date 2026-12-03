<script>
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

{#if page.data.admin}
	<nav class="admin-nav" aria-label="Administration">
		<ul>
			<li><a href={resolve('/admin/subscribers')}>Abonnés</a></li>
			<li><a href={resolve('/admin/events')}>Mandats</a></li>
		</ul>
		<ul>
			<li><small>{page.data.admin.email}</small></li>
			<li>
				<form method="POST" action="/admin/logout">
					<button type="submit" class="outline secondary">Déconnexion</button>
				</form>
			</li>
		</ul>
	</nav>
{/if}

<slot />
