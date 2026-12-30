<script lang="ts">
	import { formatNumber } from '#lib/format.js';

	let { title, source, solarPercent, companionPercent, unavailable }: {
		title: string;
		source: string;
		solarPercent: number | null;
		companionPercent: number | null;
		unavailable: string;
	} = $props();

	let hasShare = $derived(solarPercent !== null && companionPercent !== null);
</script>

<article class:generator={source === 'Generator'} class:empty={!hasShare}>
	<h3>{title}</h3>
	<div class="share-bar" aria-hidden="true">
		{#if hasShare}<span style:width={solarPercent + '%'}></span>{/if}
	</div>
	{#if hasShare}
		<p class="share-labels">
			<strong>{formatNumber(solarPercent, 1)}% Solar</strong>
			<strong>{formatNumber(companionPercent, 1)}% {source}</strong>
		</p>
	{:else}
		<p class="unavailable">{unavailable}</p>
	{/if}
</article>

<style>
	article {
		--supply: var(--grid);
		--supply-text: var(--grid-text);
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: clamp(1rem, 1.8cqw, 1.5rem);
		border: 1px solid var(--border);
		border-radius: 20px;
		background: var(--card);
	}
	article.generator { --supply: var(--generator-line); --supply-text: var(--generator-text); }
	article.empty { background: transparent; border: 2px dashed var(--missing-border); }
	h3 { font-size: clamp(.95rem, 1.28cqw, 1.15rem); font-weight: 650; line-height: 1.35; margin: 0 0 .9rem; }
	.share-bar {
		height: .625rem;
		margin-top: auto;
		overflow: hidden;
		border-radius: 999px;
		background: var(--supply);
	}
	.share-bar span { display: block; height: 100%; background: var(--solar); }
	.empty .share-bar { background: var(--border); }
	p { margin: .85rem 0 0; font-weight: 650; line-height: 1.3; }
	.share-labels {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: .35rem;
		font-size: clamp(1rem, 1.58cqw, 1.35rem);
		font-variant-numeric: tabular-nums;
	}
	.share-labels strong { color: var(--solar-text); }
	.share-labels strong:last-child { color: var(--supply-text); }
	.unavailable { color: var(--muted); font-size: 1rem; }
</style>
