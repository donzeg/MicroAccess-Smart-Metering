<script lang="ts">
	import { ChevronRight } from '@lucide/svelte';
	import { isMeterFreshness, meterFreshnessLabels } from '#lib/meterFreshness.js';
	import type { CountSeriesItem, MeterFreshnessBucket } from '#lib/types.js';

	let { items, total, readOnly = false }: { items: CountSeriesItem[]; total: number; readOnly?: boolean } = $props();
	const order = new Map(Object.keys(meterFreshnessLabels).map((key, index) => [key, index]));
	const checkedCount = (list: CountSeriesItem[]) => list.reduce((sum, item) => sum + item.count, 0);
	let observed = $derived(checkedCount(items));
	let estate = $derived(Math.max(total, observed));
	let missing = $derived(estate - observed);
	let buckets = $derived([...items].sort((a, b) =>
		(order.get(a.key) ?? order.size) - (order.get(b.key) ?? order.size)
	));
	let stale = $derived(checkedCount(items.filter(({ key }) => key === 'eight_to_fourteen_days' || key === 'over_fourteen_days')));
	const percent = new Intl.NumberFormat('en-NG', { style: 'percent', maximumFractionDigits: 1 });
	const colours: Record<MeterFreshnessBucket, string> = {
		online: 'green', under_24_hours: 'blue', one_to_three_days: 'amber', four_to_seven_days: 'amber',
		eight_to_fourteen_days: 'amber', over_fourteen_days: 'orange', never_online: 'red', unknown: 'neutral'
	};
	const colour = (key: string) => isMeterFreshness(key) ? colours[key] : 'neutral';
</script>

{#if estate > 0}
	<div class="summary"><strong>{estate} meters</strong><span>{stale} offline 8+ days</span></div>
	<div class="distribution" aria-hidden="true">
		{#each buckets as item (item.key)}
			{#if item.count > 0}<span class={colour(item.key)} style:flex-grow={item.count}></span>{/if}
		{/each}
		{#if missing > 0}<span class="neutral" style:flex-grow={missing}></span>{/if}
	</div>
	<ul class="buckets" aria-label="Meter freshness counts and shares of the estate">
		{#each buckets as item (item.key)}
			<li class={colour(item.key)}>
				{#snippet fields()}
					<span class="swatch" aria-hidden="true"></span><span>{item.label}</span>
					<strong>{item.count}</strong><span class="share">{percent.format(item.count / estate)}</span>
				{/snippet}
				{#if !readOnly && isMeterFreshness(item.key) && item.count > 0}
					<a href={'/meters?freshness=' + encodeURIComponent(item.key)} aria-label={`${item.label}, ${item.count} meters, ${percent.format(item.count / estate)}. Open in meter register.`}>
						{@render fields()}<ChevronRight size={14} aria-hidden="true" />
					</a>
				{:else}
					<div class="row">{@render fields()}</div>
				{/if}
			</li>
		{/each}
		{#if missing > 0}
			<li class="neutral"><div class="row"><span class="swatch" aria-hidden="true"></span><span>Freshness not reported</span>
				<strong>{missing}</strong><span class="share">{percent.format(missing / estate)}</span></div></li>
		{/if}
	</ul>
{:else}
	<p class="empty">No live data is available for this chart.</p>
{/if}

<style>
	.summary { display: flex; justify-content: space-between; flex-wrap: wrap; gap: .35rem .7rem; color: var(--text-muted); font-size: var(--type-small); }
	.summary strong { color: var(--navy); }
	.distribution { display: flex; overflow: hidden; height: 1.05rem; border-radius: .38rem; margin: .5rem 0 .55rem; }
	.distribution span { flex-basis: 0; background: var(--bucket); }
	.green { --bucket: var(--solar-accent); }
	.blue { --bucket: var(--blue-accent); }
	.amber { --bucket: var(--generator); }
	.orange { --bucket: color-mix(in srgb, var(--danger) 50%, var(--generator)); }
	.red { --bucket: var(--danger); }
	.neutral { --bucket: var(--steel); }
	.buckets { list-style: none; display: grid; gap: .15rem; margin: 0; padding: 0; }
	.buckets a, .row { display: grid; grid-template-columns: .55rem minmax(0,1fr) auto 3.15rem .88rem; align-items: center; gap: .45rem;
		min-height: 2rem; padding: .25rem .38rem; border-radius: .4rem; color: var(--text); font-size: var(--type-small); text-decoration: none; }
	.buckets a:hover { background: var(--surface-soft); color: var(--blue); }
	.buckets a:focus-visible { outline-offset: 1px; }
	.buckets strong { color: var(--navy); }
	.swatch { background: var(--bucket); width: .5rem; height: .5rem; border-radius: .16rem; }
	.share { color: var(--text-muted); text-align: right; font-variant-numeric: tabular-nums; }
	.empty { color: var(--text-muted); font-size: var(--type-small); }
	@media (pointer: coarse) { .buckets a { min-height: 2.75rem; } }
</style>
