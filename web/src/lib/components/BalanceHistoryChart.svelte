<script lang="ts">
	import { formatDateTime, formatNaira } from '#lib/format.js';

	let { balances, latestBalance, label }: {
		balances: Array<{ timestamp: string; accountBalance: number }>;
		latestBalance: number | null;
		label: string;
	} = $props();

	const dateLabel = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', month: 'short', day: 'numeric'
	});
	const axisMoney = new Intl.NumberFormat('en-NG', {
		style: 'currency', currency: 'NGN', maximumFractionDigits: 2, minimumFractionDigits: 0
	});

	let selectedIndex = $state<number | null>(null);
	const points = $derived(balances
		.map(({ timestamp, accountBalance }) => ({ time: Date.parse(timestamp), timestamp, amount: accountBalance }))
		.filter(({ time, amount }) => Number.isFinite(time) && Number.isFinite(amount))
		.sort((a, b) => a.time - b.time));
	let first = $derived(points[0]);
	let last = $derived(points.at(-1));
	let index = $derived(Math.min(selectedIndex ?? points.length - 1, points.length - 1));
	let selected = $derived(points[index]);
	let change = $derived(first && last ? last.amount - first.amount : 0);
	let domain = $derived.by(() => {
		const min = Math.min(...points.map(({ amount }) => amount));
		const max = Math.max(...points.map(({ amount }) => amount));
		if (!points.length) return { bottom: 0, step: 1 };
		const spread = Math.max(max - min, 1);
		const roughStep = spread / 3;
		const magnitude = 10 ** Math.floor(Math.log10(roughStep));
		const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= roughStep) ?? 10) * magnitude;
		const lowest = Math.floor(min / step) * step;
		return { bottom: max === min ? lowest - step * 2 : lowest, step };
	});
	let ticks = $derived([4, 3, 2, 1, 0].map((offset) => domain.bottom + offset * domain.step));
	const x = (time: number) => first && last && last.time > first.time
		? 100 * (time - first.time) / (last.time - first.time) : 50;
	const y = (amount: number) => 100 - 100 * (amount - domain.bottom) / (domain.step * 4);
	let line = $derived(points.map((point, i) =>
		i === 0 ? `M${x(point.time)},${y(point.amount)}` : `H${x(point.time)}V${y(point.amount)}`).join(' '));

	function selectNearest(event: PointerEvent) {
		const { left, width } = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
		const position = 100 * (event.clientX - left) / width;
		const nearest = points.reduce((best, point, i) =>
			Math.abs(x(point.time) - position) <= Math.abs(x(points[best].time) - position) ? i : best, 0);
		selectedIndex = nearest;
	}
</script>

{#if first && last && selected}
	<dl class="summary">
		<div><dt>Latest provider balance</dt><dd>{formatNaira(latestBalance)}</dd></div>
		<div><dt>Change over chart period</dt><dd>{change > 0 ? '+' : ''}{formatNaira(change)}</dd></div>
	</dl>
	<div class="chart">
		<div class="y-axis" aria-hidden="true">
			{#each ticks as tick, tickIndex (tick)}<span style:top={`${tickIndex * 25}%`}>{axisMoney.format(tick)}</span>{/each}
		</div>
		<div class="plot">
			<div class="trace">
				<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={label}
					onpointermove={selectNearest}>
					{#each [0, 25, 50, 75, 100] as position (position)}
						<path class="rule" d={`M0,${position}H100`} vector-effect="non-scaling-stroke" />
					{/each}
					{#if points.length > 1}
						<path class="area" d={`${line} L${x(last.time)},100 H${x(first.time)} Z`} />
						<path class="line" d={line} vector-effect="non-scaling-stroke" />
					{/if}
					<path class="selection" d={`M${x(selected.time)},${y(selected.amount)}V100`} vector-effect="non-scaling-stroke" />
				</svg>
				<span class="dot" style:left={`${x(selected.time)}%`} style:top={`${y(selected.amount)}%`} aria-hidden="true"></span>
			</div>
			<div class="dates" aria-hidden="true">
				<span>{dateLabel.format(first.time)}</span>
				{#if last.time - first.time >= 3 * 86_400_000}<span>{dateLabel.format((first.time + last.time) / 2)}</span>{/if}
				{#if last.time > first.time}<span>{dateLabel.format(last.time)}</span>{/if}
			</div>
		</div>
	</div>
	<div class="reading">
		<div><strong>{formatNaira(selected.amount)}</strong><span>Selected balance · {formatDateTime(selected.timestamp)} WAT</span></div>
		{#if points.length > 1}
			<input type="range" min="0" max={points.length - 1} step="1" value={index}
				aria-label="Select dated balance"
				aria-valuetext={`${formatDateTime(selected.timestamp)} WAT, ${formatNaira(selected.amount)}`}
				oninput={(event) => { selectedIndex = event.currentTarget.valueAsNumber; }} />
		{/if}
	</div>
{:else}
	<p class="empty">No dated balances were returned.</p>
{/if}

<style>
	.summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; margin: 0 0 1rem; }
	.summary div { padding: .64rem .7rem; border-radius: .65rem; background: var(--surface-soft); }
	dt, .reading span { color: var(--text-muted); font-size: var(--type-small); }
	dd { margin: .2rem 0 0; color: var(--navy); font-size: clamp(.78rem, 2vw, 1.1rem); font-weight: 800; }
	.chart { --plot-height: 11.5rem; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .55rem; margin: 0 .4rem; }
	.y-axis { position: relative; display: grid; height: var(--plot-height); color: var(--text-muted); font-size: var(--type-meta); text-align: right; }
	.y-axis span { position: relative; grid-area: 1 / 1; align-self: start; line-height: 1; transform: translateY(-50%); }
	.plot { min-width: 0; }
	.trace { position: relative; }
	svg { display: block; width: 100%; height: var(--plot-height); overflow: visible; cursor: crosshair; }
	.rule { fill: none; stroke: var(--line); stroke-width: 1; }
	.area { fill: var(--pale-blue); }
	.line { fill: none; stroke: var(--blue-accent); stroke-width: 2.5; stroke-linejoin: round; }
	.selection { fill: none; stroke: var(--steel); stroke-width: 1.5; stroke-dasharray: 3 3; }
	.dot { position: absolute; width: .62rem; height: .62rem; transform: translate(-50%, -50%); border: 2px solid var(--surface); border-radius: 50%; background: var(--blue-accent); pointer-events: none; }
	.dates { display: flex; justify-content: space-between; margin-top: .4rem; color: var(--text-muted); font-size: var(--type-meta); }
	.reading { display: flex; align-items: center; justify-content: space-between; gap: .5rem 1rem; flex-wrap: wrap; margin-top: .65rem; }
	.reading strong { display: block; color: var(--navy); font-size: var(--type-body); }
	input { width: min(100%, 11rem); min-height: 1.75rem; margin: 0; accent-color: var(--blue-accent); cursor: pointer; }
	.empty { padding: 1.4rem; color: var(--text-muted); text-align: center; }
	@media (max-width: 480px) {
		.summary { gap: .28rem; }
		.summary div { padding: .45rem .35rem; }
		dt { font-size: var(--type-meta); }
		dd { font-size: var(--type-small); }
	}
</style>
