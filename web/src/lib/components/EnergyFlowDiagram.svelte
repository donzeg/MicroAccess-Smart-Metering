<script lang="ts">
	import '@fontsource-variable/inter/wght.css';
	import { Building2, Monitor, SunMedium, Zap } from '@lucide/svelte';
	import EnergyActiveComparison from '#lib/components/EnergyActiveComparison.svelte';
	import InfoPopover from '#lib/components/InfoPopover.svelte';
	import { hourRange } from '#lib/energyWindow.js';
	import { formatNumber } from '#lib/format.js';
	import type { EnergyMixHour, EnergyMixPairComparison, SourceTopology } from '#lib/types.js';

	let { hour, topology, gridComparison, generatorComparison, wall = false }: {
		wall?: boolean;
		hour: EnergyMixHour | undefined;
		topology: SourceTopology;
		gridComparison: EnergyMixPairComparison;
		generatorComparison: EnergyMixPairComparison;
	} = $props();

	const date = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric'
	});
	let intervalLabel = $derived(hour
		? `${date.format(new Date(hour.from))} · ${hourRange(hour)} WAT`
		: 'Hourly detail pending');

	let solar = $derived(hour?.solarKwh ?? null);
	let grid = $derived(hour?.gridKwh ?? null);
	let generator = $derived(hour?.generatorKwh ?? null);
	let shared = $derived(topology.gridSourceIncludesGenerator);
	let gridActive = $derived(grid !== null && grid > 0);
	let generatorActive = $derived(!shared && generator !== null && generator > 0);
	let changeover = $derived(gridActive && generatorActive);
	let companion = $derived.by(() => {
		if (shared) return 'Shared supply';
		if (changeover) return 'AEDC + generator';
		return generatorActive ? 'Generator' : 'AEDC';
	});

	// A positive reading identifies the supply. A shared meter already includes generator energy.
	let external = $derived.by(() => {
		if (shared) return grid;
		if (changeover && grid !== null && generator !== null) return grid + generator;
		if (generatorActive) return generator;
		if (gridActive) return grid;
		if (grid === 0 && (generator === 0 || !topology.generatorSeparatelyMetered)) return 0;
		return null;
	});
	let total = $derived(solar !== null && external !== null ? solar + external : null);
	let solarShare = $derived(total && solar !== null ? 100 * solar / total : null);

	let sources = $derived([
		{ tone: 'solar', name: 'Solar', meter: 'Inverter meter', value: solar, active: solar !== null && solar > 0 },
		{
			tone: 'grid', name: shared ? 'Shared supply' : 'AEDC grid',
			meter: shared ? 'AEDC / generator' : 'AEDC meter', value: grid, active: gridActive
		},
		{ tone: 'generator', name: 'Generator', meter: 'Generator meter', value: generator, active: generatorActive }
	]);
	const status = (source: typeof sources[number]) => {
		if (source.value === null) return 'No data yet';
		if (shared && source.tone === 'generator') return 'Included in shared supply';
		if (!source.active) return 'Inactive';
		return changeover && source.tone !== 'solar' ? 'Changeover' : 'Supplying';
	};
	let description = $derived(
		sources.map(source => {
			const value = source.value === null ? '' : `, ${formatNumber(source.value)} kWh`;
			return `${source.name}, ${source.meter}, ${status(source)}${value}.`;
		}).join(' ')
		+ ' The hybrid controller syncs supply to Na-Aka Hub. Total accounted energy '
		+ (total === null ? 'unavailable due to missing readings.' : `${formatNumber(total)} kWh.`)
	);
	const desktopPaths = [
		'M300 50 C410 50 395 160 525 160',
		'M300 190 H515',
		'M300 330 C410 330 395 220 525 220'
	];
	const mobilePaths = [
		'M0 50 H36 Q44 50 44 58 V355 Q44 379 20 379 H-45 Q-65 379 -65 399 V442',
		'M0 162 H21 Q29 162 29 170 V345 Q29 365 9 365 H-65 Q-85 365 -85 385 V442',
		'M0 274 H6 Q14 274 14 282 V328 Q14 351 -9 351 H-85 Q-105 351 -105 371 V442'
	];
</script>

{#snippet path(d: string, tone: string, active: boolean, animate: boolean)}
	<path {d} data-tone={tone} class="line" class:active />
	{#if active && animate}<path {d} class="pulse" />{/if}
{/snippet}

{#snippet energy(value: number | null)}
	{@const formatted = value === null ? '—' : formatNumber(value)}
	<strong class="reading" class:long={formatted.length > 5}>
		{formatted}{#if value !== null}<span>&nbsp;kWh</span>{/if}
	</strong>
{/snippet}

<section class="energy-system" class:wall aria-labelledby="energy-flow-title">
	<header>
		<div>
			<h2 id="energy-flow-title">Energy flow</h2>
			<p>{intervalLabel}</p>
		</div>
		<div class="context">
			<span class="pill">Latest hourly reading</span>
			{#if !wall}
			<InfoPopover title="How to read the energy flow" label="Explain the energy flow">
				<p>The hourly total combines solar with the supply recorded during this hour. A missing required reading leaves the total unavailable.</p>
				<p>Selected-period shares use only hours with readings from both meters while the external supply was active. Recovered register totals are excluded.</p>
				<ul>
					<li>{shared ? 'Shared supply' : 'AEDC'} · {gridComparison.matchedActiveIntervals} of {gridComparison.companionActiveIntervals} active hours matched</li>
					<li>Generator · {generatorComparison.matchedActiveIntervals} of {generatorComparison.companionActiveIntervals} active hours matched</li>
				</ul>
				<p>AEDC and generator readings in one hour can indicate a changeover during that hour.</p>
				{#if shared}<p>The shared meter covers both external sources. Its energy is counted once.</p>{/if}
			</InfoPopover>
			{/if}
		</div>
	</header>
	<div class="diagram" role="img" aria-label={description}>
		<svg class="desktop" viewBox="0 0 1120 380" preserveAspectRatio="none" aria-hidden="true">
			{#each sources as source, index}
				{@render path(desktopPaths[index], source.tone, source.active, !changeover || index === 0)}
			{/each}
			{@render path('M655 190 H812', 'output', total !== null && total > 0, !changeover)}
		</svg>
		<div class="sources">
			{#each sources as source (source.tone)}
				<div class="source" data-tone={source.tone} class:inactive={!source.active} class:missing={source.value === null}>
					<span class="icon">
						{#if source.tone === 'solar'}
							<SunMedium />
						{:else if source.tone === 'grid'}
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
								<path d="M6 22 12 2 18 22 M4 8H20 M5 13H19 M8 19l8-6 M16 19l-8-6" />
							</svg>
						{:else}
							<Monitor /><Zap class="bolt" />
						{/if}
					</span>
					<div class="name">
						<strong>{source.name}</strong>
						<small>{source.value === null ? status(source) : source.meter}</small>
						{#if source.value !== null && status(source) !== 'Supplying'}<small>{status(source)}</small>{/if}
					</div>
					{@render energy(source.value)}
				</div>
			{/each}
			<svg class="mobile inputs" viewBox="-220 0 270 442" preserveAspectRatio="none" aria-hidden="true">
				{#each sources as source, index}
					{@render path(mobilePaths[index], source.tone, source.active, !changeover || index === 0)}
				{/each}
			</svg>
		</div>
		<div class="controller">
			<strong>Hybrid<br />controller</strong>
			<small>Syncs supply</small>
		</div>
		<svg class="mobile output" viewBox="0 0 12 48" aria-hidden="true">
			{@render path('M6 0 V48', 'output', total !== null && total > 0, !changeover)}
		</svg>
		<div class="hub">
			<Building2 />
			<strong>Na-Aka Hub</strong>
			{@render energy(total)}
			<small>Total accounted energy</small>
			{#if total === null}<small>Missing readings</small>{/if}
		</div>
	</div>
	{#if changeover || shared}
		<p class="notice">{shared ? 'The shared meter records AEDC and generator supply together.' : 'AEDC and generator both recorded energy during this hour. A changeover may have occurred.'}</p>
	{/if}
	<div class="shares">
		<EnergyActiveComparison title={wall && hour ? hourRange(hour) + ' WAT' : 'This hour'} source={companion} solarPercent={solarShare}
			companionPercent={solarShare === null ? null : 100 - solarShare}
			unavailable={total === 0 ? 'No energy supplied' : 'Missing readings'} />
		<EnergyActiveComparison title={shared ? 'Selected period · Shared supply' : 'Selected period · AEDC-active hours'}
			source={shared ? 'Shared supply' : 'AEDC'}
			solarPercent={gridComparison.available ? gridComparison.solarPercent : null}
			companionPercent={gridComparison.available ? gridComparison.companionPercent : null}
			unavailable="No matched hours" />
		<EnergyActiveComparison title="Selected period · Generator-active hours" source="Generator"
			solarPercent={generatorComparison.available ? generatorComparison.solarPercent : null}
			companionPercent={generatorComparison.available ? generatorComparison.companionPercent : null}
			unavailable={topology.generatorMeterStatus === 'reporting' ? 'No matched hours' : 'Waiting for generator data'} />
	</div>
</section>

<style>
	.energy-system {
		--page: #f6f8fb;
		--ink: #0f172a;
		--muted: #475569;
		--card: white;
		--border: #e2e8f0;
		--missing-border: #cbd5e1;
		--solar: #16a34a;
		--solar-text: #15803d;
		--grid: #2563eb;
		--grid-text: #1d4ed8;
		--generator-line: #b45309;
		--generator-text: #b45309;
		container-type: inline-size;
		margin-bottom: 1rem;
		padding: clamp(1rem, 2.4vw, 2.5rem);
		background: var(--page);
		color: var(--ink);
		font-family: 'Inter Variable', Inter, sans-serif;
		border-radius: 20px;
		line-height: 1.25;
	}
	.energy-system.wall { padding: 0; margin: 0; }
	:global(html[data-theme='dark']) .energy-system {
		--page: #101b2d;
		--hub-line: #64748b;
		--ink: #f1f5f9;
		--muted: #cbd5e1;
		--card: #1e293b;
		--border: #334155;
		--missing-border: #64748b;
		--solar-text: #86efac;
		--grid-text: #93c5fd;
		--generator-text: #fdba74;
	}
	header, .context, .source { display: flex; align-items: center; }
	header { justify-content: space-between; gap: .75rem; margin-bottom: 2.8cqw; }
	h2 { font-size: clamp(1.5rem, 2.5cqw, 2rem); margin: 0; font-weight: 720; }
	p { color: var(--muted); margin: .35rem 0 0; font-size: clamp(.875rem, 1.35cqw, 1.1rem); }
	.context { gap: .6rem; }
	.pill {
		color: var(--muted);
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 2rem;
		padding: .65rem 1.05rem;
		font-size: clamp(.8rem, 1.24cqw, 1rem);
		font-weight: 600;
	}
	.diagram {
		position: relative;
		display: grid;
		grid-template-columns: 26.786% 18.75% 13.393% 13.392% 27.679%;
		aspect-ratio: 1120 / 380;
		align-items: center;
	}
	.desktop { position: absolute; inset: 0; width: 100%; height: 100%; }
	.mobile { display: none; }
	[data-tone="solar"] { --line-color: var(--solar); --accent: var(--solar-text); --tint: #dcfce7; }
	[data-tone="grid"] { --line-color: var(--grid); --accent: var(--grid-text); --tint: #dbeafe; }
	[data-tone="generator"] { --line-color: var(--generator-line); --accent: var(--generator-text); --tint: #ffedd5; }
	[data-tone="output"] { --line-color: var(--hub-line, var(--ink)); }
	.line, .pulse { fill: none; }
	.line { stroke: #94a3b8; stroke-width: 3; stroke-dasharray: 6 8; }
	.line.active { stroke: var(--line-color); stroke-width: 6; stroke-dasharray: none; }
	.pulse {
		stroke: white;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-dasharray: 2 18;
		animation: flow 1s linear infinite;
	}
	@keyframes flow { to { stroke-dashoffset: -20; } }
	@media (prefers-reduced-motion: reduce) {
		.pulse { animation: none; }
	}
	.sources {
		display: grid;
		grid-template-rows: repeat(3, minmax(0, 1fr));
		height: 100%;
		gap: 3.57cqw;
	}
	.source {
		position: relative;
		box-sizing: border-box;
		gap: 1.35cqw;
		padding: 0 1.65cqw;
		background: var(--card);
		border-radius: 20px;
		border: 1px solid color-mix(in srgb, var(--line-color) 30%, var(--card));
	}
	.source.inactive { --accent: var(--muted); --tint: var(--border); border-color: var(--border); }
	.source.missing { border: 2px dashed var(--missing-border); background: var(--page); }
	.icon {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 4.65cqw;
		aspect-ratio: 1;
		background: var(--tint);
		color: var(--line-color);
		border-radius: 28%;
	}
	.inactive .icon { color: var(--muted); }
	.icon :global(svg) { width: 54%; height: 54%; }
	.icon :global(.bolt) { position: absolute; top: 34%; width: 24%; height: 24%; }
	.name { font-size: max(.94rem, 1.43cqw); }
	.name strong { font-weight: 650; }
	small { display: block; color: var(--muted); font-size: max(.78rem, 1.16cqw); }
	.reading {
		font-variant-numeric: tabular-nums;
		font-size: max(1.28rem, 2.36cqw);
		line-height: 1.1;
		white-space: nowrap;
	}
	.reading span { font-size: .54em; }
	.source .reading { margin-left: auto; color: var(--accent); }
	.source .reading.long { font-size: clamp(.875rem, 1.5cqw, 1.1rem); }
	.source .long span { display: block; text-align: right; }
	.controller, .hub {
		position: relative;
		display: flex;
		align-items: center;
		flex-direction: column;
		justify-content: center;
		text-align: center;
	}
	.controller {
		grid-column: 3;
		aspect-ratio: 1;
		border: .54cqw solid var(--ink);
		background: var(--card);
		border-radius: 50%;
		font-size: 1.7cqw;
		line-height: 1.18;
	}
	.controller small { margin-top: .4cqw; font-size: 1.1cqw; }
	.hub {
		grid-column: 5;
		height: 73.68%;
		background: #0f172a;
		color: white;
		border-radius: 2.5cqw;
		font-size: 1.68cqw;
		gap: .85cqw;
	}
	.hub :global(svg) { color: #93c5fd; width: 4.4cqw; height: 4.4cqw; stroke-width: 1.7; }
	.hub .reading { font-size: 5.45cqw; }
	.hub .reading.long { font-size: 3.55cqw; }
	.hub .reading span { font-size: .36em; }
	.hub small { color: #cbd5e1; }
	.notice { text-align: center; margin-top: 1rem; }
	.shares { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.45cqw; margin-top: 2.85cqw; }
	@container (width < 65rem) {
		.source { padding: 0 1cqw; gap: 1cqw; }
		.icon { width: 4cqw; }
		.source .reading { font-size: 1.23rem; }
		.source .reading span { font-size: .65em; }
		.source .reading.long { font-size: .9rem; }
		.controller small { font-size: .73rem; }
	}
	@container (width < 51rem) {
		header { flex-wrap: wrap; margin-bottom: 1rem; }
		.context { justify-content: space-between; width: 100%; }
		.desktop { display: none; }
		.diagram { display: flex; flex-direction: column; }
		.mobile { display: block; }
		.sources {
			position: relative;
			width: 100%;
			height: 442px;
			grid-template-rows: repeat(3, 100px);
			gap: 12px;
		}
		.source { width: 81.481%; padding: 0 .8rem; gap: .6rem; }
		.icon { width: 2.6rem; }
		.inputs { position: absolute; width: 100%; height: 100%; inset: 0; pointer-events: none; }
		.mobile path { vector-effect: non-scaling-stroke; }
		.controller { margin-top: -38px; width: 9.25rem; font-size: 1.1rem; border-width: 5px; }
		.controller small { margin-top: .35rem; font-size: .77rem; }
		.output { height: 3rem; width: 1rem; }
		.hub { width: 100%; height: auto; padding: 1.5rem 0; border-radius: 20px; gap: .6rem; font-size: 1.15rem; }
		.hub :global(svg) { width: 2.6rem; height: 2.6rem; }
		.hub .reading { font-size: min(3.2rem, 14cqw); }
		.hub .reading.long { font-size: min(3.2rem, 11cqw); }
		.hub small { font-size: .875rem; }
		.shares { grid-template-columns: 1fr; gap: .8rem; margin-top: 1rem; }
	}
	@container (width < 25rem) {
		.source { padding: 0 .65rem; gap: .45rem; }
		.icon { width: 2rem; }
		.name { font-size: .88rem; }
		small { font-size: .74rem; }
		.source .reading { font-size: 1.05rem; text-align: right; }
	}
	@container (width < 19rem) {
		.source { padding: 0 .5rem; gap: .35rem; }
		.icon { width: 1.65rem; }
		.source .reading, .source .reading.long { font-size: .875rem; }
		.source .reading span { display: block; }
	}
</style>
