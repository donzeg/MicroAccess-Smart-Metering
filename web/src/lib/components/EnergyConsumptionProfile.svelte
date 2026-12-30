<script lang="ts">
	import { formatNumber } from '#lib/format.js';
	import type { EnergyMixHour } from '#lib/types.js';

	let { hours, gridLabel, generatorConfigured, selectedHour }: {
		hours: EnergyMixHour[];
		gridLabel: string;
		generatorConfigured: boolean;
		selectedHour: string | undefined;
	} = $props();

	const time = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
	});
	const plot = { left: 48, top: 14, width: 570, height: 154, bottom: 168 };
	const columnWidth = plot.width / 24;
	const labels = Array.from({ length: 8 }, (_, index) => index * 3);
	const series = $derived([
		{ key: 'solarKwh', tone: 'solar', label: 'Solar energy used' },
		{ key: 'gridKwh', tone: 'grid', label: gridLabel },
		...(generatorConfigured ? [{ key: 'generatorKwh', tone: 'generator', label: 'Generator' }] as const : [])
	] as const);
	const points = $derived(hours.map((hour) => {
		const label = time.format(new Date(hour.from));
		return { ...hour, label, index: Number(label.slice(0, 2)) };
	}));
	const maximum = $derived(Math.max(0, ...hours.flatMap((hour) => series.map(({ key }) => hour[key] ?? 0))));
	const tickStep = $derived.by(() => {
		if (maximum === 0) return 1;
		const raw = maximum / 4;
		const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
		return ([1, 2, 2.5, 5, 10].find((step) => step * magnitude >= raw) ?? 10) * magnitude;
	});
	const ticks = $derived([4, 3, 2, 1, 0].map((step) => step * tickStep));
	const hasReadings = $derived(hours.some((hour) => series.some(({ key }) => hour[key] !== null)));
	const barWidth = $derived(columnWidth * .75 / series.length);
	const y = (value: number) => plot.bottom - value / (tickStep * 4) * plot.height;
</script>

{#if hasReadings}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (The chart scrolls horizontally on narrow screens.) -->
	<div class="profile-scroll" role="region" aria-label="Scrollable hourly consumption profile" tabindex="0">
		<svg viewBox="0 0 630 202" role="img" aria-labelledby="profile-chart-title profile-chart-description">
			<title id="profile-chart-title">Hourly consumption by source in kWh per hour</title>
			<desc id="profile-chart-description">Bars represent recorded hourly energy. A dash represents an unavailable reading for a source. The shaded column marks the hour shown in Energy flow.</desc>
			{#each ticks as tick, index (tick)}
				<path class="rule" d={`M${plot.left} ${y(tick)}h${plot.width}`} />
				<text class="axis" x={plot.left - 8} y={plot.top + index * plot.height / 4 + 4} text-anchor="end">{formatNumber(tick)}</text>
			{/each}
			{#each points as point (point.from)}
				<g transform={`translate(${plot.left + point.index * columnWidth} 0)`}>
					<title>{point.label} WAT · {series.map(({ key, label }) =>
						`${label}: ${point[key] === null ? 'No reading' : `${formatNumber(point[key])} kWh`}`).join(' · ')}</title>
					{#if point.from === selectedHour}
						<rect class="latest" x="1" y={plot.top + 1} width={columnWidth - 2} height={plot.height - 1} rx="3" />
					{/if}
					{#each series as source, lane (source.key)}
						{@const value = point[source.key]}
						{@const x = columnWidth * .125 + lane * barWidth}
						{#if value === null}
							<path class="gap" d={`M${x} ${plot.bottom - 4}h${barWidth - 1}`} />
						{:else}
							<rect class="bar {source.tone}" {x} y={Math.min(plot.bottom - 2, y(value))}
								width={barWidth - 1} height={Math.max(2, plot.bottom - y(value))} rx="1" />
						{/if}
					{/each}
				</g>
			{/each}
			{#each labels as hour (hour)}
				<text class="axis" x={plot.left + (hour + .5) * columnWidth} y={plot.bottom + 20}
					text-anchor="middle">{String(hour).padStart(2, '0')}:00</text>
			{/each}
		</svg>
	</div>
{:else}
	<p class="empty">Hourly readings are unavailable for this day.</p>
{/if}

<style>
	.profile-scroll { overflow-x: auto; overscroll-behavior-inline: contain; }
	svg { display: block; width: 100%; min-width: 29rem; }
	.rule { fill: none; stroke: var(--line); stroke-width: 1; }
	.axis { fill: var(--text-muted); font-size: 12px; }
	.latest { fill: var(--pale-blue); stroke: var(--sky); stroke-width: 1; }
	.bar.solar { fill: var(--solar-accent); }
	.bar.grid { fill: var(--blue-accent); }
	.bar.generator { fill: var(--generator); }
	.gap { fill: none; stroke: var(--text-muted); stroke-width: 1.5; stroke-dasharray: 2 2; }
	.empty { display: grid; min-height: 10rem; place-items: center; margin: 0; color: var(--text-muted); font-size: var(--type-small); }
</style>
