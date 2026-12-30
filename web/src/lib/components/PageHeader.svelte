<script lang="ts">
	import { RefreshCw } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	let { eyebrow, title, description, refreshHref = null, refreshReload, actions }: {
		eyebrow?: string; title: string; description?: string; refreshHref?: string | null;
		refreshReload?: boolean; actions?: Snippet;
	} = $props();
</script>

<header>
	<div>
		{#if eyebrow}<p>{eyebrow}</p>{/if}
		<h1>{title}</h1>
		{#if description}<span>{description}</span>{/if}
	</div>
	{#if actions || refreshHref}
		<div class="actions">
			{@render actions?.()}
			{#if refreshHref}<a href={refreshHref} data-sveltekit-reload={refreshReload ? '' : undefined}><RefreshCw size={16} />Refresh live data</a>{/if}
		</div>
	{/if}
</header>

<style>
	header { display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:1.35rem 0 1rem; }
	p { margin:0 0 .25rem; color:var(--steel); font-size:var(--type-meta); font-weight:650; }
	h1 { margin:0; color:var(--navy); font-size:clamp(1.45rem, 1.8vw, 1.8rem); line-height:1.2; letter-spacing:-.035em; overflow-wrap:anywhere; }
	span { display:block; max-width:48rem; margin-top:.3rem; color:var(--text-muted); font-size:var(--type-small); line-height:1.45; }
	.actions { display:flex; align-items:center; gap:.55rem; flex-shrink:0; }
	a { display:inline-flex; align-items:center; min-height:2.65rem; box-sizing:border-box; gap:.45rem; padding:.6rem .82rem; border-radius:.65rem; background:var(--action); color:white; font-size:var(--type-small); font-weight:700; text-decoration:none; white-space:nowrap; }
	a:hover { background:var(--action-hover); }
	@media (max-width:700px) {
		header { align-items:flex-start; flex-direction:column; gap:.8rem; padding:1rem 0; }
		.actions { width:100%; }
	}
</style>
