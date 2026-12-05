<script lang="ts">
	import { Building2, Fuel, Gauge, PanelsTopLeft, UtilityPole } from '@lucide/svelte';
	import InfoPopover from '#lib/components/InfoPopover.svelte';
	import { formatNumber } from '#lib/format.js';
	import type { EnergyMixHour, SourceTopology } from '#lib/types.js';

	let { hour, topology, isCurrent, gridConfigured }: {
		hour: EnergyMixHour | undefined;
		topology: SourceTopology;
		isCurrent: boolean;
		gridConfigured: boolean;
	} = $props();

	const date = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric'
	});
	const time = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
	});
	const kwh = (value: number | null, unavailable = 'No reading') =>
		value === null ? unavailable : `${formatNumber(value)} kWh`;

	let solar = $derived(hour?.solarKwh ?? null);
	let grid = $derived(topology.gridSourceIncludesGenerator ? null : hour?.gridKwh ?? null);
	let shared = $derived(topology.gridSourceIncludesGenerator ? hour?.gridKwh ?? null : null);
	let generator = $derived(hour?.generatorKwh ?? null);
	let gridFallback = $derived(topology.gridSourceIncludesGenerator ? 'AEDC-only reading unavailable'
		: gridConfigured ? 'No reading' : 'Meter unavailable');

	let solarActive = $derived(solar !== null && solar > 0);
	let gridActive = $derived(grid !== null && grid > 0);
	let sharedActive = $derived(shared !== null && shared > 0);
	let generatorActive = $derived(generator !== null && generator > 0);
	let bothExternal = $derived(gridActive && generatorActive);
	let outputTone = $derived(topology.gridSourceIncludesGenerator ? 'shared'
		: gridActive && !generatorActive ? 'grid' : generatorActive && !gridActive ? 'generator' : 'shared');
	let outputActive = $derived(topology.gridSourceIncludesGenerator ? sharedActive : gridActive || generatorActive);
	let expectedReadings = $derived([solar, hour?.gridKwh ?? null,
		...(topology.generatorSeparatelyMetered ? [generator] : [])]);
	let total = $derived(expectedReadings.some((value) => value !== null)
		? expectedReadings.reduce<number>((sum, value) => sum + (value ?? 0), 0)
		: null);

	let intervalLabel = $derived(hour
		? `${date.format(new Date(hour.from))} · ${time.format(new Date(hour.from))}–${time.format(new Date(hour.to))} WAT`
		: 'Hourly detail pending');
	let accessibleLabel = $derived(
		`${intervalLabel}. Inverter meter: ${kwh(solar)}. AEDC meter: ${kwh(grid, gridFallback)}. `
		+ `Generator meter: ${kwh(generator)}. `
		+ (topology.gridSourceIncludesGenerator ? `Shared supply: ${kwh(shared)}. ` : '')
		+ `Total accounted energy: ${kwh(total)}.`
	);
</script>

{#snippet flow(path: string, tone: string, active: boolean, moving: boolean)}
	<path d={path} class="flow-line" class:active data-tone={tone}
		marker-end={active ? `url(#energy-arrow-${tone})` : undefined} />
	{#if active && moving}
		<path d={path} class="flow-pulse" data-tone={tone} />
	{/if}
{/snippet}

{#snippet externalMeter(x: number, y: number, label: string, reading: number | null, fallback?: string)}
	<g transform={`translate(${x} ${y})`}>
		<rect class="device" x="-43" y="-28" width="86" height="56" rx="10" />
		<rect class="screen" x="-34" y="-19" width="68" height="23" rx="4" />
		<text class="meter-value" text-anchor="middle" y="-3">{reading === null ? '—' : kwh(reading)}</text>
		<circle class="meter-indicator" class:recording={reading !== null && reading > 0} cx="-23" cy="15" r="4" />
		<path class="device-detail" d="M -10 12 H 26 M -10 18 H 16" />
		<text class="node-name" y="49" text-anchor="middle">{label}</text>
		{#if fallback && (reading === null || reading === 0)}
			<text class="node-note" y="67" text-anchor="middle">{reading === 0 ? 'Inactive' : fallback}</text>
		{/if}
	</g>
{/snippet}

<section class="energy-system" aria-labelledby="energy-flow-heading">
	<header>
		<div>
			<h2 id="energy-flow-heading">Energy flow</h2>
			<p>Latest hourly readings in range <span>· {intervalLabel}</span></p>
		</div>
		<InfoPopover title="How to read the energy flow" label="Explain the energy flow">
			<p>The diagram shows energy recorded by the meters for one completed hour. Moving dots indicate energy recorded in the latest completed hour. A confirmed zero indicates inactivity for that hour.</p>
			<p>Each external source is shown with its own meter. The changeover selects the supply. If both sources record energy in the same hour, the readings can reflect a changeover within that hour.</p>
			{#if topology.gridSourceIncludesGenerator}
				<p>The shared meter measures conventional supply after the changeover. Its reading is counted once in the building total. The generator meter is shown independently.</p>
			{/if}
		</InfoPopover>
	</header>

	<svg class="desktop-diagram" viewBox="0 0 1200 360" role="img" aria-label={accessibleLabel}>
		<defs>
			{#each ['solar', 'grid', 'generator', 'shared'] as tone (tone)}
				<marker id={`energy-arrow-${tone}`} viewBox="0 0 12 12" refX="11" refY="6"
					markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto">
					<path d="M0 0 12 6 0 12Z" class="arrow" data-tone={tone} />
				</marker>
			{/each}
		</defs>

		{@render flow('M191 159 H306', 'solar', false, false)}
		{@render flow('M394 159 H518', 'solar', solarActive, isCurrent)}
		{@render flow('M1055 90 H984', 'grid', gridActive, isCurrent && !bothExternal)}
		{@render flow('M894 90 H876 Q863 90 863 103 V130 Q863 142 851 142 H826', 'grid', gridActive, isCurrent && !bothExternal)}
		{@render flow('M1055 247 H984', 'generator', generatorActive, isCurrent && !bothExternal)}
		{@render flow('M894 247 H876 Q863 247 863 234 V188 Q863 176 851 176 H826', 'generator', generatorActive, isCurrent && !bothExternal)}
		{@render flow('M752 159 H681', outputTone, outputActive, isCurrent && !bothExternal)}
		{#if topology.gridSourceIncludesGenerator}
			<text x="717" y="128" text-anchor="middle" class="node-note shared-label">Shared supply</text>
			<text x="717" y="145" text-anchor="middle" class="shared-value">{kwh(shared)}</text>
		{/if}

		<!-- Solar equipment -->
		<g transform="translate(70 109)">
			<circle cx="102" cy="12" r="14" fill="#efb94c" />
			<path d="M20 24H116L94 98H-3Z" class="solar-face" />
			<path d="M42 24 19 98 M66 24 43 98 M90 24 67 98 M13 49H108 M5 74H101" class="solar-cell" />
			<path d="M17 100V119H86V100 M4 119H98" class="equipment-line" />
			<text x="54" y="151" text-anchor="middle" class="node-name">Solar supply</text>
		</g>
		<g transform="translate(350 159)">
			<rect class="device" x="-37" y="-42" width="74" height="84" rx="12" />
			<rect class="screen" x="-30" y="-28" width="60" height="26" rx="4" />
			<text class="meter-value" text-anchor="middle" y="-10">{solar === null ? '—' : kwh(solar)}</text>
			<circle class="meter-indicator" class:recording={solarActive} cx="-20" cy="12" r="4" />
			<path class="device-detail" d="M-9 11H22 M-9 20H22 M-9 29H12" />
			<text y="64" text-anchor="middle" class="node-name">Inverter meter</text>
			{#if solar === null}<text y="82" text-anchor="middle" class="node-note">No reading</text>{/if}
		</g>

		<!-- Building -->
		<g transform="translate(526 45)">
			<path class="building-roof" d="M0 28 44 0H145L117 28Z" />
			<path class="building-side" d="M117 28 145 0V187L117 209Z" />
			<path class="building-front" d="M0 28H117V209H0Z" />
			{#each [43, 73, 103, 133, 163] as y (y)}
				{#each [11, 47, 83] as x (x)}
					<rect class="building-window" {x} {y} width="23" height="15" rx="2" />
				{/each}
				<path class="building-window" d={`M125 ${y}l12 -9v16l-12 9Z`} />
			{/each}
			<rect class="screen" x="45" y="184" width="30" height="25" />
			<text x="70" y="239" text-anchor="middle" class="building-name">Na-Aka Hub</text>
			<text x="70" y="268" text-anchor="middle" class="node-value" class:unavailable={total === null}>{kwh(total)}</text>
			<text x="70" y="291" text-anchor="middle" class="node-note">Total accounted energy</text>
		</g>

		<!-- Two inputs meet only at the changeover -->
		<g transform="translate(789 159)">
			<rect class="device" x="-35" y="-25" width="70" height="50" rx="9" />
			<path class="equipment-line" d="M-16 9 -2 -8 17 9" />
			<circle class="device" cx="-16" cy="9" r="4" />
			<circle class="device" cx="17" cy="9" r="4" />
			<text y="46" text-anchor="middle" class="node-name">Changeover</text>
		</g>
		{@render externalMeter(939, 90, 'AEDC meter', grid, gridFallback)}
		{@render externalMeter(939, 247, 'Generator meter', generator)}
		<g transform="translate(1110 51)">
			<path class="tower" d="M0 0 -36 72H36L0 0 M-42 23H42 M-43 36H43 M-21 48H21 M-30 60H30 M-22 58 18 40 M22 58 -18 40 M0 0V72" />
			<text y="97" text-anchor="middle" class="node-name">AEDC grid</text>
		</g>
		<g transform="translate(1062 218)">
			<path class="generator-top" d="M0 16 22 2H96L77 16Z" />
			<path class="generator-front" d="M0 16H77V59H0Z" />
			<path class="generator-side" d="M77 16 96 2V45L77 59Z" />
			<rect class="screen" x="10" y="25" width="21" height="25" rx="3" />
			<path class="vent" d="M14 31H27 M14 37H27 M14 43H27" />
			<rect class="screen" x="43" y="25" width="18" height="13" rx="2" />
			<text x="46" y="84" text-anchor="middle" class="node-name">Generator</text>
		</g>
	</svg>

	<div class="mobile-diagram">
		<div class="mobile-building">
			<Building2 size={30} aria-hidden="true" />
			<div><strong>Na-Aka Hub</strong><small>Total accounted energy</small></div>
			<b>{kwh(total)}</b>
		</div>
		<div class="mobile-lanes">
			<div class="mobile-lane solar" class:feeding={solarActive}>
				<PanelsTopLeft size={20} aria-hidden="true" />
				<div><strong>Inverter meter</strong><small>Solar energy used</small></div>
				<b>{kwh(solar)}</b>
			</div>
			<div class="mobile-lane grid" class:feeding={gridActive}>
				<UtilityPole size={20} aria-hidden="true" />
				<div><strong>AEDC meter</strong><small>AEDC grid → Changeover</small></div>
				<b>{kwh(grid, gridFallback)}{grid === 0 ? ' · Inactive' : ''}</b>
			</div>
			<div class="mobile-lane generator" class:feeding={generatorActive}>
				<Fuel size={20} aria-hidden="true" />
				<div><strong>Generator meter</strong><small>Generator → Changeover</small></div>
				<b aria-label={kwh(generator)}>{kwh(generator, '—')}</b>
			</div>
			{#if topology.gridSourceIncludesGenerator}
				<div class="mobile-lane shared" class:feeding={sharedActive}>
					<Gauge size={20} aria-hidden="true" />
					<div><strong>Shared supply</strong><small>Changeover → Na-Aka Hub</small></div>
					<b>{kwh(shared)}</b>
				</div>
			{/if}
		</div>
	</div>

	{#if topology.gridSourceIncludesGenerator || bothExternal}
		<p class="flow-note">
			<Gauge size={16} aria-hidden="true" />
			{topology.gridSourceIncludesGenerator
				? 'Shared supply is measured after the changeover.'
				: 'AEDC and generator both recorded energy within this hour.'}
		</p>
	{/if}
</section>

<style>
	.energy-system {
		container-type: inline-size;
		margin-bottom: .8rem;
		padding: 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		box-shadow: var(--shadow-sm);
	}
	header { display: flex; align-items: center; justify-content: space-between; gap: .8rem; }
	h2 { margin: 0; color: var(--navy); font-size: 1.2rem; }
	header p { margin: .32rem 0 0; color: var(--text-muted); font-size: .76rem; }
	header p span { color: var(--blue); font-weight: 650; }
	.desktop-diagram { display: block; width: 100%; height: auto; margin: .4rem 0 0; }
	.flow-line, .flow-pulse { fill: none; stroke-linecap: round; stroke-linejoin: round; }
	.flow-line { stroke: var(--text-muted); stroke-width: 2; stroke-dasharray: 4 7; opacity: .6; }
	.flow-line.active { stroke: var(--flow-color); stroke-width: 3; stroke-dasharray: none; opacity: 1; }
	.flow-pulse {
		stroke: color-mix(in srgb, var(--flow-color) 72%, white);
		stroke-width: 6;
		stroke-dasharray: 1 18;
		animation: power-flow 850ms linear infinite;
	}
	.arrow { fill: var(--flow-color); }
	[data-tone="solar"] { --flow-color: var(--solar-accent); }
	[data-tone="grid"] { --flow-color: var(--blue-accent); }
	[data-tone="generator"] { --flow-color: var(--generator); }
	[data-tone="shared"] { --flow-color: var(--teal); }
	@keyframes power-flow { to { stroke-dashoffset: -19; } }
	@media (prefers-reduced-motion: reduce) { .flow-pulse { display: none; } }
	.device { fill: var(--surface-soft); stroke: var(--steel); stroke-width: 2; }
	.screen { fill: var(--nav-surface); }
	.device-detail, .equipment-line, .tower { fill: none; stroke: var(--steel); stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
	.tower { stroke: var(--blue-accent); stroke-width: 3; }
	.solar-face { fill: color-mix(in srgb, var(--action) 34%, var(--nav-surface)); stroke: var(--sky); stroke-width: 3; }
	.solar-cell { fill: none; stroke: var(--sky); stroke-width: 1.5; }
	.building-roof { fill: color-mix(in srgb, var(--steel) 31%, var(--surface)); }
	.building-side { fill: var(--steel); }
	.building-front { fill: color-mix(in srgb, var(--steel) 53%, var(--surface)); }
	.building-window { fill: color-mix(in srgb, var(--action) 46%, var(--nav-surface)); }
	.generator-top { fill: #f3bf75; }
	.generator-front { fill: #da943a; }
	.generator-side { fill: #a46924; }
	.vent { stroke: #b9cfe0; stroke-width: 1.5; }
	.meter-indicator { fill: var(--text-muted); }
	.meter-indicator.recording { fill: var(--solar-accent); }
	.meter-value { fill: #fff; font-size: 13px; font-weight: 750; }
	.node-name, .node-value, .building-name { fill: var(--navy); font-weight: 740; }
	.node-name { font-size: 16px; }
	.node-value { font-size: 25px; font-variant-numeric: tabular-nums; }
	.node-value.unavailable { fill: var(--text-muted); font-size: 16px; }
	.building-name { font-size: 24px; }
	.node-note { fill: var(--text-muted); font-size: 13px; }
	.shared-label { font-size: 12px; }
	.shared-value { fill: var(--navy); font-size: 14px; font-weight: 750; }
	.flow-note { display: flex; align-items: center; gap: .45rem; margin: .35rem 0 0; color: var(--text-muted); font-size: .75rem; line-height: 1.45; }
	.flow-note :global(svg) { flex: none; color: var(--blue); }
	.mobile-diagram { display: none; }

	@container (max-width: 750px) {
		.desktop-diagram { display: none; }
		.mobile-diagram { display: grid; gap: .65rem; margin: .9rem 0; }
		.mobile-lanes { display: grid; gap: .4rem; }
		.mobile-building, .mobile-lane {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr) minmax(0, auto);
			align-items: center;
			gap: .58rem;
			padding: .65rem;
			border: 1px solid var(--line-soft);
			border-radius: .65rem;
			background: var(--surface-soft);
		}
		.mobile-building { color: var(--blue); background: var(--pale-blue); }
		.mobile-lane { border-inline-start: 3px dashed var(--line); }
		.mobile-lane.feeding { border-inline-start: 3px solid currentColor; }
		.mobile-lane.solar { color: var(--solar-accent); }
		.mobile-lane.grid { color: var(--blue-accent); }
		.mobile-lane.generator { color: var(--generator); }
		.mobile-lane.shared { color: var(--teal); }
		.mobile-building strong, .mobile-lane strong { display: block; color: var(--navy); font-size: .8rem; }
		.mobile-building small, .mobile-lane small { display: block; margin-top: .16rem; color: var(--text-muted); font-size: .68rem; line-height: 1.25; }
		.mobile-building b, .mobile-lane b { max-width: 11ch; color: var(--navy); font-size: .73rem; text-align: right; }
		.mobile-lane.feeding b { color: currentColor; }
	}
</style>
