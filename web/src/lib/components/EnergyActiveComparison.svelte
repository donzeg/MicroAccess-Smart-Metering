<script lang="ts">
	import { formatNumber } from '#lib/format.js';
	import type { EnergyMixPairComparison } from '#lib/types.js';

	let { comparison, source }: {
		comparison: EnergyMixPairComparison;
		source: 'AEDC' | 'Generator' | 'Shared supply';
	} = $props();

	let hasShare = $derived(comparison.available
		&& comparison.solarPercent !== null && comparison.companionPercent !== null);
</script>

<article class:generator={source === 'Generator'}>
	<h3>{source === 'Shared supply' ? 'During shared-supply hours' : `During ${source === 'AEDC' ? 'AEDC' : 'generator'}-active hours`}</h3>
	<div class="share-bar" class:empty={!hasShare} aria-hidden="true">
		{#if hasShare}<span style:width={`${comparison.solarPercent}%`}></span>{/if}
	</div>
	<p class="share-labels" class:empty={!hasShare}>
		<strong class="solar">{hasShare ? `${formatNumber(comparison.solarPercent, 1)}%` : '—'} Solar</strong>
		<strong class="companion">{hasShare ? `${formatNumber(comparison.companionPercent, 1)}%` : '—'} {source}</strong>
	</p>
	{#if !hasShare}<span class="visually-hidden">Contribution unavailable for this period.</span>{/if}
</article>

<style>
	article {
		--source-color: var(--blue);
		--bar-color: var(--blue-accent);
		min-width: 0;
		padding: .8rem;
		border: 1px solid var(--line);
		border-radius: .7rem;
		background: var(--surface);
	}
	article.generator { --source-color: var(--warning); --bar-color: var(--generator); }
	h3 { margin: 0 0 .65rem; color: var(--navy); font-size: .94rem; font-weight: 750; }
	.share-bar { height: .8rem; overflow: hidden; border-radius: 999px; background: var(--bar-color); }
	.share-bar span { display: block; height: 100%; background: var(--solar-accent); }
	.share-bar.empty { background: var(--line); }
	.share-labels {
		display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: .25rem .7rem;
		margin: .45rem 0 0; font-size: clamp(1rem, 2.1vw, 1.45rem); line-height: 1.25; font-variant-numeric: tabular-nums;
	}
	.share-labels strong { font-weight: 800; }
	h3, .share-labels strong { font-synthesis: weight; }
	.solar { color: var(--solar-label); }
	.companion { color: var(--source-color); text-align: right; }
	.share-labels.empty strong { color: var(--text-muted); }
	.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
