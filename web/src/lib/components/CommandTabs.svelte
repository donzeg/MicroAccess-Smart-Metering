<script lang="ts">
	import { page } from '$app/state';
	import { LayoutDashboard, Monitor } from '@lucide/svelte';

	let wall = $derived(page.url.pathname === '/video-wall');
</script>

<nav aria-label="Operations command centre">
	<a href="/" aria-current={!wall ? 'page' : undefined}><LayoutDashboard size={17} />Operations</a>
	<a href="/video-wall" aria-current={wall ? 'page' : undefined}><Monitor size={17} />Video wall</a>
</nav>

<style>
	nav { display: flex; gap: 1.5rem; border-bottom: 1px solid var(--line); margin-bottom: 1.1rem; }
	a {
		display: flex; align-items: center; gap: .5rem; padding: .65rem 0;
		border-bottom: 3px solid transparent; color: var(--text-muted);
		font-weight: 600; font-size: var(--type-small); text-decoration: none;
	}
	a:hover, a[aria-current] { color: var(--blue); }
	a[aria-current] { font-weight: 700; border-color: var(--blue); }
</style>
