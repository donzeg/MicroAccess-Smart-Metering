<script lang="ts">
	import {
		Activity,
		CalendarRange,
		ChevronRight,
		Clock3,
		Fuel,
		SunMedium,
		UtilityPole
	} from '@lucide/svelte';
	import { onMount } from 'svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import EnergyActiveComparison from '#lib/components/EnergyActiveComparison.svelte';
	import EnergyConsumptionProfile from '#lib/components/EnergyConsumptionProfile.svelte';
	import EnergyMixChart from '#lib/components/EnergyMixChart.svelte';
	import EnergyFlowDiagram from '#lib/components/EnergyFlowDiagram.svelte';
	import SourcePower from '#lib/components/SourcePower.svelte';
	import InfoPopover from '#lib/components/InfoPopover.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatDateTime, formatNumber } from '#lib/format.js';
	import type { EnergyMixPeriod } from '#lib/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const rangeOptions = [
		{ key: 'today', label: 'Today', detail: 'Midnight to latest completed hour', grouping: 'Hourly' },
		{ key: '7d', label: '7 Days', detail: 'Seven calendar days', grouping: 'Daily' },
		{ key: '30d', label: '30 Days', detail: 'Thirty calendar days', grouping: 'Daily' },
		{ key: '12m', label: '12 Months', detail: 'Twelve calendar months', grouping: 'Monthly' },
		{ key: 'ytd', label: 'Year to Date', detail: 'January 1 to today', grouping: 'Monthly' }
	];
	const groupingOptions: Array<{ key: EnergyMixPeriod; label: string }> = [
		{ key: 'hourly', label: 'Hourly' },
		{ key: 'daily', label: 'Daily' },
		{ key: 'weekly', label: 'Weekly' },
		{ key: 'monthly', label: 'Monthly' }
	];
	const lagosDate = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', dateStyle: 'medium'
	});
	const lagosTime = new Intl.DateTimeFormat('en-NG', {
		timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
	});
	let result = $derived(data.energyMix);
	let summary = $derived(result?.summary ?? null);
	let sharedSupplyLabel = $derived(result?.sourceTopology.sharedSupplyLabel ?? 'AEDC grid');
	let gridIncludesGenerator = $derived(result?.sourceTopology.gridSourceIncludesGenerator ?? false);
	let combinedGenerator = $derived(result?.sourceTopology.generatorSeparatelyMetered ?? false);
	let missingIntervals = $derived(summary ? Math.max(0, summary.expectedIntervals - summary.matchedIntervals) : 0);
	let solarSources = $derived(result?.sourceMeters.filter((meter) => meter.role === 'solar_source') ?? []);
	let gridSources = $derived(result?.sourceMeters.filter((meter) => meter.role === 'grid_source') ?? []);
	let generatorSources = $derived(result?.sourceMeters.filter((meter) => meter.role === 'generator_source') ?? []);
	let allSources = $derived([...solarSources, ...gridSources, ...generatorSources]);
	let hourlyProfile = $derived(result?.hourlyProfile ?? []);
	let latestHour = $derived(hourlyProfile.findLast((hour) =>
		hour.solarKwh !== null || hour.gridKwh !== null || hour.generatorKwh !== null) ?? hourlyProfile.at(-1));
	let profileGridLabel = $derived(gridIncludesGenerator ? 'AEDC / generator supply' : 'AEDC grid');
	let wholeWindowSolarStatus = $derived(
		!summary || !result || summary.totalKwh <= 0
			? 'no_data'
			: summary.solarPercent < result.target.solarMinimumPercent
				? 'below_target'
				: summary.solarPercent > result.target.solarMaximumPercent
					? 'above_target'
					: 'within_target'
	);
	let refreshHref = $derived(data.customRange
		? `/energy-mix?period=${data.period}&from=${data.customRange.from}&to=${data.customRange.to}&refresh=true`
		: `/energy-mix?range=${data.preset ?? 'today'}&refresh=true`);
	let autoRefreshIn = $state(15 * 60);

	onMount(() => {
		const current = new URL(window.location.href);
		if (current.searchParams.has('refresh')) {
			current.searchParams.delete('refresh');
			window.history.replaceState({}, '', current);
		}
		const timer = window.setInterval(() => {
			autoRefreshIn -= 1;
			if (autoRefreshIn <= 0) window.location.reload();
		}, 1000);
		return () => window.clearInterval(timer);
	});

	const targetLabel = (status: string): string => ({
		within_target: 'Within solar target',
		below_target: 'Below solar target',
		above_target: 'Above target range',
		no_data: 'No accounted energy'
	})[status] ?? 'Target status unavailable';

	const countdownLabel = (seconds: number): string =>
		`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

	function readingWindow(first: string | null, last: string | null): string {
		const start = first ?? last;
		if (!start) return '';
		const date = new Date(start);
		const day = lagosDate.format(date);
		const time = lagosTime.format(date);
		if (!last || start === last) return `${day} · ${time}`;
		const end = new Date(last);
		if (day === lagosDate.format(end)) return `${day} · ${time}–${lagosTime.format(end)}`;
		return `${formatDateTime(start)} – ${formatDateTime(last)}`;
	}
</script>

<svelte:head><title>Energy mix | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="energy">
	<PageHeader
		eyebrow="Na-Aka Hub energy operations"
		title="Energy mix"
		description={gridIncludesGenerator
			? 'Track solar consumption, shared conventional supply and the dedicated generator meter.'
			: 'Compare solar, AEDC grid and separately metered generator energy across the selected reporting window.'}
		{refreshHref}
	/>

	<nav class="periods" aria-label="Energy comparison presets">
		{#each rangeOptions as option (option.key)}
			<a class:active={data.preset === option.key && !data.customRange} href={`/energy-mix?range=${option.key}`}>
				<strong>{option.label}</strong><span>{option.detail}</span><small>Grouped {option.grouping.toLowerCase()}</small>
			</a>
		{/each}
	</nav>

	{#if result}
		<section class="window-summary" aria-label="Active reporting window">
			<div><CalendarRange size={19} /><span><small>Active reporting window</small><strong>{data.rangeLabel}</strong></span></div>
			<p>{formatDateTime(result.range.from)} <span>to</span> {formatDateTime(result.range.to)} <small>Africa/Lagos</small></p>
			<strong>Grouped {data.groupingLabel}</strong>
		</section>
	{/if}

	<section class="filter-panel" aria-label="Custom energy data filter">
		<div class="filter-title"><CalendarRange size={18} /><div><strong>Custom analysis window</strong><span>Choose exact dates and how the results should be grouped.</span></div></div>
		<form method="GET" action="/energy-mix">
			<label>From<input type="date" name="from" value={data.customRange?.from ?? ''} max={data.today} required /></label>
			<label>To<input type="date" name="to" value={data.customRange?.to ?? ''} max={data.today} required /></label>
			<label>Group by<select name="period" value={data.period}>
				{#each groupingOptions as option (option.key)}<option value={option.key}>{option.label}</option>{/each}
			</select></label>
			<button type="submit">Apply filter</button>
			{#if data.customRange}<a href="/energy-mix?range=today">Clear custom dates</a>{/if}
		</form>
		<div class="sync-status">
			<InfoPopover title="Data refresh schedule" label="Explain data refresh" align="left"><p>Vendor readings normally arrive hourly. MSM checks this view every 15 minutes.</p></InfoPopover>
			<strong>Next check {countdownLabel(autoRefreshIn)}</strong>
			{#if result}<span>Last synced {formatDateTime(result.dataSource.retrievedAt)}{result.dataSource.cached ? ' · short cache used' : ' · provider checked'}</span>{/if}
		</div>
	</section>

	{#if data.preset === 'today'}<SourcePower />{/if}

	{#if data.error}
		<section class="state error">{data.error.message}</section>
	{:else if result && summary && summary.expectedIntervals === 0}
		<section class="state no-completed-data">
			<span><Clock3 size={24} /></span>
			<div>
				<strong>No completed hourly interval yet</strong>
				<p>Today’s energy view begins after the first full hour is completed in Africa/Lagos. The page will check again automatically, or you can select an earlier reporting window now.</p>
			</div>
		</section>
	{:else if result && summary}
		{@const { solarMinimumPercent, solarMaximumPercent } = result.target}
		{@const hasEnergy = summary.totalKwh > 0}
		<EnergyFlowDiagram hour={latestHour} topology={result.sourceTopology}
			gridConfigured={gridSources.length > 0} isCurrent={latestHour?.to === data.currentHourEnd} />

		<section class="panel comparison-panel" aria-labelledby="energy-comparison-heading">
			<div class="heading">
				<div><h2 id="energy-comparison-heading">Solar contribution by active supply</h2><p>Matched hours in the selected period</p></div>
				<InfoPopover title="How the hourly comparisons work" label="Explain matched-hour comparisons">
					<p>Each percentage compares solar and the named supply during hours when that supply recorded consumption and both readings were available. Energy recovered from cumulative registers is excluded from hourly comparisons.</p>
					<p>If a changeover occurs within an hour, that hour can appear in both comparisons.</p>
					<ul>
						<li>{gridIncludesGenerator ? 'Shared supply' : 'AEDC'} · {summary.solarVsGrid.matchedActiveIntervals} of {summary.solarVsGrid.companionActiveIntervals} active hours matched</li>
						<li>Generator · {summary.solarVsGenerator.matchedActiveIntervals} of {summary.solarVsGenerator.companionActiveIntervals} active hours matched</li>
					</ul>
				</InfoPopover>
			</div>
			<div class="comparison-grid">
				<EnergyActiveComparison comparison={summary.solarVsGrid} source={gridIncludesGenerator ? 'Shared supply' : 'AEDC'} />
				<EnergyActiveComparison comparison={summary.solarVsGenerator} source="Generator" />
			</div>
		</section>

		<div class="chart-grid">
			<section class="panel chart-panel">
				<div class="heading chart-heading">
					<div>
						<h2>Hourly consumption profile</h2>
						<p>{latestHour ? lagosDate.format(new Date(latestHour.from)) : 'Final day in the selected range'} · kWh per hour</p>
					</div>
					<InfoPopover title="How to read the hourly profile" label="Explain the hourly consumption profile">
						<p>The profile shows recorded hourly consumption for the final day in the selected range. A dash marks an unavailable reading. The shaded column is the hour shown in the flow diagram.</p>
					</InfoPopover>
				</div>
				<div class="legend">
					<span><i class="solar-dot"></i>Solar energy used</span><span><i class="grid-dot"></i>{profileGridLabel}</span>
					{#if summary.generatorConfigured}<span><i class="generator-dot"></i>Generator</span>{/if}
				</div>
				<EnergyConsumptionProfile hours={hourlyProfile} gridLabel={profileGridLabel}
					generatorConfigured={summary.generatorConfigured} selectedHour={latestHour?.from} />
			</section>

			<section class="panel chart-panel">
				<div class="heading chart-heading">
					<div>
						<h2>Consumption history by source</h2>
						<p>{formatNumber(summary.totalKwh)} kWh accounted · {data.rangeLabel}</p>
					</div>
					<InfoPopover title="How to read consumption history" label="Explain the energy trend">
						<p>The number above each bar is total kWh. The percentage is matched-source coverage. A dash means no matched hours were available, while zero means the matched sources recorded no consumption. Accounted totals can include energy recovered from meter registers.</p>
					</InfoPopover>
				</div>
				<div class="legend">
					<span><i class="solar-dot"></i>Solar energy used</span><span><i class="grid-dot"></i>{sharedSupplyLabel}</span>
					{#if combinedGenerator}<span><i class="generator-dot"></i>Generator</span>{/if}
					<span><i class="missing-dot"></i>Missing data</span>
				</div>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (Long reporting ranges make this chart scroll horizontally.) -->
				<div class="chart-scroll" role="region" aria-label="Scrollable consumption history" tabindex="0">
					<EnergyMixChart buckets={result.buckets} period={result.period} {sharedSupplyLabel}
						generatorConfigured={combinedGenerator} />
				</div>
			</section>
		</div>

		<section class="panel support-card" aria-labelledby="solar-contribution-title">
			<div class="support-heading">
				<span class="support-icon"><SunMedium size={20} aria-hidden="true" /></span>
				<h2 id="solar-contribution-title">Whole-window solar contribution</h2>
				<strong class="target-status" class:good={wholeWindowSolarStatus === 'within_target'}
					class:warn={wholeWindowSolarStatus === 'below_target' || wholeWindowSolarStatus === 'above_target'}>
					{targetLabel(wholeWindowSolarStatus)}
				</strong>
			</div>
			<div class="support-metric">
				<strong>{hasEnergy ? `${summary.solarPercent.toFixed(1)}%` : '—'}</strong>
				{#if hasEnergy}<span>{formatNumber(summary.solarKwh)} kWh of {formatNumber(summary.totalKwh)} kWh</span>{/if}
			</div>
			<div class="solar-scale" role="img"
				style:--target-midpoint={`${(solarMinimumPercent + solarMaximumPercent) / 2}%`}
				aria-label={`${hasEnergy ? `Solar contribution ${summary.solarPercent.toFixed(1)} percent` : 'No accounted energy'}. Target ${solarMinimumPercent} to ${solarMaximumPercent} percent.`}>
				<div class="target-caption">Target {solarMinimumPercent}–{solarMaximumPercent}%</div>
				<div class="target-track">
					{#if hasEnergy}
						<span class="actual-fill" style:width={`${Math.min(100, Math.max(0, summary.solarPercent))}%`}></span>
					{/if}
					<span class="target-zone" class:overlapping={hasEnergy && summary.solarPercent > solarMinimumPercent}
						style:left={`${solarMinimumPercent}%`} style:width={`${solarMaximumPercent - solarMinimumPercent}%`}></span>
				</div>
				<div class="scale-endpoints"><span>0%</span><span>100%</span></div>
			</div>
			<div class="support-footer">
				<div>
					<Activity size={18} aria-hidden="true" />
					<span><small>Whole-window coverage</small><strong>{formatNumber(summary.coveragePercent, 1)}% · {summary.matchedIntervals}/{summary.expectedIntervals} hours</strong></span>
				</div>
				<InfoPopover title="Energy coverage and recovered readings" label="Explain energy coverage">
					<p>{missingIntervals} hourly detail {missingIntervals === 1 ? 'interval is' : 'intervals are'} unavailable. Accounted totals include {formatNumber(summary.registerRecoveredKwh)} kWh recovered from cumulative-register movement after connectivity gaps.</p>
				</InfoPopover>
			</div>
		</section>

		<section class="panel sources" aria-labelledby="source-meters-title">
			<h2 id="source-meters-title">Source meters</h2>
			<div class="source-list">
				{#each allSources as meter (meter.providerId)}
					{@const windowLabel = readingWindow(meter.firstReadingAt, meter.latestReadingAt)}
					<a class="source-card" data-role={meter.role} href={`/meters/${meter.providerId}`}>
						<div class="source-identity">
							<span class="source-icon">
								{#if meter.role === 'solar_source'}<SunMedium size={19} aria-hidden="true" />
								{:else if meter.role === 'grid_source'}<UtilityPole size={19} aria-hidden="true" />
								{:else}<Fuel size={19} aria-hidden="true" />{/if}
							</span>
							<div>
								<strong>{meter.name}</strong>
								<small>{meter.role === 'grid_source' ? `${sharedSupplyLabel} · ` : ''}{meter.meterNumber}</small>
							</div>
							<ChevronRight class="source-chevron" size={19} aria-hidden="true" />
						</div>
						<div class="source-window">
							{#if meter.observedIntervals > 0}
								<strong>{formatNumber(meter.observedIntervals)} {meter.observedIntervals === 1 ? 'reading' : 'readings'}</strong>
							{:else}
								<strong><span aria-hidden="true">—</span><span class="visually-hidden">No readings in this window</span></strong>
							{/if}
							{#if windowLabel}<small>{windowLabel}</small>{/if}
						</div>
					</a>
				{/each}
				{#if !summary.generatorConfigured && generatorSources.length === 0}
					<div class="source-card" data-role="generator_source">
						<div class="source-identity">
							<span class="source-icon"><Fuel size={19} aria-hidden="true" /></span>
							<div>
								<strong>Generator meter</strong>
								<small>{gridIncludesGenerator ? 'Included in the shared supply meter' : 'Meter not configured'}</small>
							</div>
						</div>
					</div>
				{/if}
			</div>
		</section>
	{/if}
</AppShell>

<style>
	.state, .panel, .filter-panel, .window-summary { border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); box-shadow: var(--shadow-sm); }
	.state { padding: 1rem; }
	.state.error { color: var(--danger); }
	.state.no-completed-data { display: flex; align-items: center; gap: .8rem; color: var(--blue); }
	.state.no-completed-data > span { display: grid; width: 2.7rem; height: 2.7rem; flex: 0 0 auto; place-items: center; border-radius: .75rem; background: var(--pale-blue); }
	.state.no-completed-data strong { display: block; color: var(--navy); font-size: .78rem; }
	.state.no-completed-data p { margin: .25rem 0 0; color: var(--text-muted); font-size: .58rem; line-height: 1.55; }
	.periods { display: grid; grid-template-columns: repeat(5, 1fr); gap: .55rem; margin-bottom: .65rem; }
	.periods a { padding: .68rem .8rem; border: 1px solid var(--line); border-radius: .78rem; background: color-mix(in srgb, var(--surface) 82%, transparent); color: var(--text); text-decoration: none; }
	.periods a:hover, .periods a.active { border-color: var(--sky); background: var(--surface); box-shadow: var(--shadow-sm); }
	.periods a.active { border-color: var(--blue-accent); background: var(--pale-blue); box-shadow: inset 0 -3px 0 var(--blue-accent), var(--shadow-sm); }
	.periods strong, .periods span, .periods small { display: block; }.periods strong { color: var(--navy); font-size: .72rem; }.periods span { margin-top: .15rem; color: var(--text-muted); font-size: .55rem; }.periods small { margin-top: .3rem; color: var(--blue); font-size: .49rem; font-weight: 800; }
	.window-summary { display: grid; grid-template-columns: minmax(12rem,.7fr) minmax(20rem,1.6fr) auto; align-items: center; gap: .8rem 1.2rem; margin-bottom: .65rem; padding: .7rem 1rem; }
	.window-summary > div { display: flex; align-items: center; gap: .6rem; color: var(--blue); }.window-summary > div span small, .window-summary > div span strong { display: block; }.window-summary > div span small { color: var(--text-muted); font-size: .48rem; }.window-summary > div span strong { margin-top: .1rem; color: var(--navy); font-size: .68rem; }
	.window-summary p { margin: 0; color: var(--navy); font-size: .58rem; font-weight: 750; }.window-summary p span, .window-summary p small { color: var(--text-muted); font-weight: 500; }.window-summary > strong { padding: .38rem .6rem; border-radius: 999px; background: var(--pale-blue); color: var(--blue); font-size: .53rem; text-transform: capitalize; white-space: nowrap; }
	.filter-panel { display: grid; grid-template-columns: minmax(12rem,.7fr) minmax(31rem,1.5fr); gap: .8rem 1.2rem; margin-bottom: .8rem; padding: .85rem 1rem; }
	.filter-title { display: flex; align-items: center; gap: .65rem; color: var(--blue); }.filter-title div { min-width: 0; }.filter-title strong, .filter-title span { display: block; }.filter-title strong { color: var(--navy); font-size: .7rem; }.filter-title span { margin-top: .16rem; color: var(--text-muted); font-size: .53rem; }
	.filter-panel form { display: flex; align-items: flex-end; justify-content: flex-end; gap: .45rem; }.filter-panel label { display: grid; gap: .25rem; color: var(--text-muted); font-size: .5rem; font-weight: 750; }.filter-panel input, .filter-panel select { min-height: 2.15rem; box-sizing: border-box; padding: .45rem .55rem; border: 1px solid var(--line); border-radius: .55rem; background: var(--surface-soft); color: var(--text); font-size: .62rem; }.filter-panel button, .filter-panel form > a { display: inline-flex; min-height: 2.15rem; box-sizing: border-box; align-items: center; padding: .48rem .7rem; border: 0; border-radius: .55rem; background: var(--action); color: white; font-size: .58rem; font-weight: 800; text-decoration: none; cursor: pointer; }.filter-panel form > a { border: 1px solid var(--line); background: var(--surface-soft); color: var(--text); }
	.sync-status { display: flex; grid-column: 1 / -1; flex-wrap: wrap; align-items: center; gap: .45rem 1rem; padding-top: .65rem; border-top: 1px solid var(--line-soft); color: var(--text-muted); font-size: .54rem; }.sync-status span { display: inline-flex; align-items: center; gap: .35rem; }.sync-status strong { color: var(--blue); }
	.panel { padding: 1rem; }
	.heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
	.heading p { margin: 0 0 .3rem; color: var(--steel); font-size: .58rem; font-weight: 850; letter-spacing: .06em; text-transform: uppercase; }
	.heading h2 { margin: 0; color: var(--navy); font-size: 1.02rem; }
	.comparison-panel { margin-bottom: .8rem; }
	.comparison-panel .heading, .chart-heading { align-items: center; margin-bottom: .7rem; }
	.comparison-panel .heading p, .chart-heading p {
		margin: .25rem 0 0;
		color: var(--text-muted);
		font-size: .75rem;
		font-weight: 500;
		letter-spacing: 0;
		text-transform: none;
	}
	.comparison-grid, .chart-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .8rem; }
	.chart-grid { margin-bottom: .8rem; }
	.chart-panel { min-width: 0; }
	.support-card, .sources { min-width: 0; font-synthesis: weight; }
	.support-card { display: grid; gap: .8rem; margin-bottom: .8rem; }
	.support-heading { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .65rem; }
	.support-heading h2, .sources h2 { margin: 0; color: var(--navy); font-size: 1.12rem; font-weight: 800; }
	.target-status {
		padding: .35rem .62rem;
		border-radius: 999px;
		background: var(--surface-soft);
		color: var(--text-muted);
		font-size: .7rem;
		font-weight: 750;
	}
	.target-status.good { background: color-mix(in srgb, var(--solar-accent) 15%, var(--surface)); color: var(--success); }
	.target-status.warn { background: color-mix(in srgb, var(--generator) 22%, var(--surface)); color: var(--warning); }
	.support-icon, .source-icon { display: grid; width: 2.5rem; height: 2.5rem; place-items: center; border-radius: .7rem; }
	.support-icon { background: color-mix(in srgb, var(--solar-accent) 16%, var(--surface)); color: var(--solar-label); }
	.support-metric { display: flex; flex-wrap: wrap; align-items: center; gap: .42rem .7rem; }
	.support-metric > strong {
		color: color-mix(in srgb, var(--solar-accent) 72%, var(--solar-label));
		font-size: 2.05rem;
		font-weight: 800;
		line-height: 1.1;
	}
	.support-metric > span { padding-inline-start: .7rem; border-inline-start: 1px solid var(--pale); color: var(--text-muted); font-size: .85rem; }
	.solar-scale { position: relative; padding-top: 1.36rem; }
	.target-caption {
		position: absolute;
		top: 0;
		left: clamp(4.5rem, var(--target-midpoint), calc(100% - 4.5rem));
		transform: translateX(-50%);
		color: var(--navy);
		font-size: .75rem;
		font-weight: 750;
		white-space: nowrap;
	}
	.target-track { position: relative; height: .72rem; border-radius: 999px; background: var(--pale-blue); }
	.actual-fill, .target-zone { position: absolute; inset-block-start: 0; height: 100%; border-radius: inherit; }
	.actual-fill { inset-inline-start: 0; background: var(--solar-accent); }
	.target-zone { background: var(--blue-accent); }
	.target-zone.overlapping { height: .25rem; }
	.target-zone::before {
		content: '';
		position: absolute;
		bottom: calc(100% + .12rem);
		left: 50%;
		transform: translateX(-50%);
		border: .24rem solid transparent;
		border-bottom: 0;
		border-top-color: var(--blue-accent);
	}
	.scale-endpoints { display: flex; justify-content: space-between; margin-top: .25rem; color: var(--text-muted); font-size: .73rem; }
	.support-footer { display: flex; align-items: center; justify-content: space-between; gap: .6rem; padding-top: .62rem; border-top: 1px solid var(--line-soft); }
	.support-footer > div { display: flex; align-items: center; gap: .58rem; color: var(--blue); }
	.support-footer small, .support-footer strong { display: block; }
	.support-footer small { color: var(--text-muted); font-size: .72rem; }
	.support-footer strong { margin-top: .1rem; color: var(--navy); font-size: .84rem; font-weight: 750; }
	.legend { display: flex; flex-wrap: wrap; gap: .4rem .75rem; margin-bottom: .6rem; }
	.legend span { display: flex; align-items: center; gap: .3rem; color: var(--text-muted); font-size: .69rem; }
	.legend i { width: .55rem; height: .55rem; border-radius: .16rem; }
	.solar-dot { background: var(--solar-accent); }
	.grid-dot { background: var(--blue-accent); }
	.generator-dot { background: var(--generator); }
	.missing-dot { border: 1px dashed var(--text-muted); background: transparent; }
	.chart-scroll { overflow-x: auto; padding: .4rem .2rem .55rem; scrollbar-gutter: stable; overscroll-behavior-inline: contain; }
	.sources h2 { margin-bottom: .75rem; }
	.sources { container-type: inline-size; }
	.source-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .65rem; }
	.source-card {
		--source-accent: var(--blue-accent);
		--source-ink: var(--blue);
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: .66rem;
		padding: .72rem;
		border: 1px solid color-mix(in srgb, var(--source-accent) 14%, var(--surface));
		border-top: .28rem solid var(--source-accent);
		border-radius: .68rem;
		background: color-mix(in srgb, var(--source-accent) 8%, var(--surface));
		color: inherit;
		text-decoration: none;
	}
	.source-card[data-role='solar_source'] { --source-accent: var(--solar-accent); --source-ink: var(--solar-label); }
	.source-card[data-role='generator_source'] { --source-accent: var(--generator); --source-ink: var(--warning); }
	a.source-card:hover { background: color-mix(in srgb, var(--source-accent) 13%, var(--surface)); }
	.source-identity { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .55rem; }
	.source-icon { background: color-mix(in srgb, var(--source-accent) 16%, var(--surface)); color: var(--source-ink); }
	.source-identity :global(.source-chevron) { color: var(--blue); }
	.source-card strong, .source-card small { display: block; overflow-wrap: anywhere; }
	.source-card strong { color: var(--navy); font-size: .88rem; font-weight: 750; }
	.source-window strong { font-size: 1.04rem; font-weight: 800; }
	.source-card small { margin-top: .12rem; color: var(--text-muted); font-size: .73rem; }
	.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	@container (max-width: 43rem) { .source-list { grid-template-columns: 1fr; } }
	@media (max-width: 1250px) { .periods { grid-template-columns: repeat(3, 1fr); }.window-summary { grid-template-columns: 1fr auto; }.window-summary p { grid-column: 1 / -1; grid-row: 2; }.filter-panel { grid-template-columns: 1fr; }.filter-panel form { justify-content: flex-start; }.sync-status { grid-column: 1; } }
	@media (max-width: 1130px) { .chart-grid { grid-template-columns: 1fr; } }
	@media (max-width: 899px) { .periods { grid-template-columns: repeat(2,1fr); }.chart-scroll { border-right: 1px solid var(--line-soft); border-left: 1px solid var(--line-soft); } }
	@media (max-width: 599px) { .periods, .window-summary, .comparison-grid { grid-template-columns: 1fr; }.window-summary p, .window-summary > strong { grid-column: 1; grid-row: auto; }.window-summary > strong { justify-self: start; }.filter-panel form { align-items: stretch; flex-direction: column; }.filter-panel form > a, .filter-panel button { min-height: 2.75rem; justify-content: center; }.support-heading { grid-template-columns: auto minmax(0,1fr); }.target-status { grid-column: 2; justify-self: start; } }
</style>
