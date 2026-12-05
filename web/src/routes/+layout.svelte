<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import { navigating } from '$app/state';
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	onMount(() => {
		const savedTheme = localStorage.getItem('msm_theme');
		const theme = savedTheme === 'dark' || savedTheme === 'light'
			? savedTheme
			: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		document.documentElement.dataset.theme = theme;
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#001D46" />
</svelte:head>

{@render children()}

{#if navigating.to}
	<div class="navigation-progress" role="status" aria-live="polite">
		<span aria-hidden="true"></span>
		<strong>Opening page…</strong>
	</div>
{/if}

<style global>
	:root {
		font-family: Inter, Aptos, "Segoe UI", system-ui, -apple-system, sans-serif;
		font-synthesis: none;
		color: var(--text);
		background: var(--canvas);
		--navy: #001d46;
		--nav-surface: #001d46;
		--nav-text: #b7d0f1;
		--blue: #0058d6;
		--blue-accent: #0068ff;
		--action: #0068ff;
		--action-hover: #0054c7;
		--steel: #48678c;
		--teal: #347991;
		--mist: #a7c7f1;
		--sky: #8ebaff;
		--pale: #cadcf8;
		--pale-blue: #e6f0ff;
		--surface: #ffffff;
		--canvas: #f5fafe;
		--text: #183356;
		--text-muted: #526982;
		--line: #d7e5f5;
		--line-soft: #e7effa;
		--success: #087a2d;
		--solar-accent: #2ab34b;
		--solar-label: #00852b;
		--warning: #945300;
		--danger: #b83145;
		--generator: #ffad32;
		--surface-soft: #f2f7ff;
		--shadow-sm: 0 6px 18px rgba(0, 29, 70, 0.05);
		--shadow-lg: 0 24px 70px rgba(0, 29, 70, 0.13);
	}

	:global(html[data-theme='dark']) {
		color-scheme: dark;
		--navy: #eaf3ff;
		--nav-surface: #001634;
		--blue: #91beff;
		--blue-accent: #589bff;
		--steel: #a4c2e7;
		--teal: #72bbca;
		--pale: #355477;
		--pale-blue: #1a385f;
		--surface: #112238;
		--surface-soft: #162b46;
		--canvas: #0a1728;
		--text: #dbe9fc;
		--text-muted: #a6bdd7;
		--line: #36516f;
		--line-soft: #2c4160;
		--success: #6adf8e;
		--solar-accent: #56d174;
		--solar-label: #7bdd8e;
		--warning: #ffc168;
		--danger: #ff939e;
		--shadow-sm: 0 6px 18px rgba(0, 0, 0, .18);
		--shadow-lg: 0 24px 70px rgba(0, 0, 0, .32);
	}

	:global(html) { scroll-behavior: smooth; }
	:global(body) { margin: 0; min-width: 320px; min-height: 100vh; background: var(--canvas); color: var(--text); transition: background .2s ease, color .2s ease; }
	:global(button), :global(input), :global(select) { font-family: inherit; }
	:global(button:focus-visible), :global(a:focus-visible), :global(input:focus-visible), :global(select:focus-visible) { outline: 2px solid var(--blue-accent); outline-offset: 3px; }
	:global(::selection) { background: var(--sky); color: var(--nav-surface); }
	.navigation-progress { position: fixed; z-index: 1000; top: .8rem; left: 50%; display: flex; align-items: center; gap: .55rem; padding: .58rem .78rem; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--text); box-shadow: var(--shadow-lg); transform: translateX(-50%); }
	.navigation-progress span { width: .8rem; height: .8rem; border: 2px solid var(--pale); border-top-color: var(--action); border-radius: 50%; animation: navigation-spin .7s linear infinite; }
	.navigation-progress strong { font-size: .72rem; }
	@keyframes navigation-spin { to { transform: rotate(360deg); } }

	@media (max-width: 1399px) {
		:global(.filter-panel input), :global(.filter-panel select), :global(.filters input), :global(.filters select), :global(.builder input), :global(.builder select) { min-height: 2.75rem; box-sizing: border-box; font-size: .8rem !important; }
		:global(.filter-panel label), :global(.builder form > label) { font-size: .7rem !important; }
		:global(.filter-panel button), :global(.filter-panel form > a), :global(.builder form > button), :global(.builder form > a) { min-height: 2.75rem; font-size: .75rem !important; }
		:global(.kpis p), :global(.kpis span), :global(.kpi-grid p), :global(.kpi-grid span) { font-size: max(.68rem, 11px); }
		:global(.panel-heading > span), :global(.heading > span) { font-size: .7rem; }
	}

	@media (max-width: 599px) {
		:global(.panel) { border-radius: .85rem; }
		:global(.panel-heading), :global(.heading) { gap: .7rem; }
		:global(.panel-heading h2), :global(.heading h2) { font-size: 1rem; }
	}
</style>
