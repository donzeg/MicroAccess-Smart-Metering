<script lang="ts">
	import { CalendarRange, Fuel, SunMedium, UtilityPole, Zap } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import InfoPopover from '#lib/components/InfoPopover.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RevenueAllocationChart from '#lib/components/RevenueAllocationChart.svelte';
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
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
	let result = $derived(data.usage);
	let summary = $derived(result?.summary ?? null);
	let reportHref = $derived('/reports?' + new URLSearchParams({ report: 'revenue_valuation', period: data.period, ...data.analysisRange }));
	const money = (value: number | null) => value === null ? '—' : formatNaira(value);
	const energy = (value: number | null) => value === null ? '—' : formatNumber(value) + ' kWh';
	const share = (value: number | null, total: number | null) => total && value !== null ? (value / total * 100) + '%' : '0%';
	let refreshHref = $derived(data.customRange
		? `/revenue-costs?period=${data.period}&from=${data.customRange.from}&to=${data.customRange.to}&refresh=true`
		: `/revenue-costs?range=${data.preset ?? 'today'}&refresh=true`);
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

	const countdownLabel = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
</script>

<svelte:head><title>Revenue & cost | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="revenue" portalOnly={!!data.access && !data.access.owner}
	allowRevenue={data.access?.revenueReports} allowExecutive={data.access?.executive}
	allowAdministration={data.access?.administrators} allowPurchases={!!data.access?.finance || !!data.access?.support || !!data.access?.buildings}>
	<PageHeader
		eyebrow="Na-Aka Hub · energy performance"
		title="Revenue & cost"
		description="Compare electricity supplied with customer usage and see the value retained from solar."
		{refreshHref}
	/>

	<nav class="periods" aria-label="Revenue analysis presets">
		{#each rangeOptions as option (option.key)}
			<a class:active={data.preset === option.key && !data.customRange} href={`/revenue-costs?range=${option.key}`}><strong>{option.label}</strong><span>{option.detail}</span><small>Grouped {option.grouping.toLowerCase()}</small></a>
		{/each}
	</nav>

	{#if result}
		<section class="window-summary" aria-label="Active reporting window">
			<div><CalendarRange size={19} /><span><small>Usage window</small><strong>{data.rangeLabel}</strong></span></div>
			<p>{formatDateTime(result.range.from)} <span>to</span> {formatDateTime(result.range.to)} <small>Africa/Lagos</small></p>
			<strong>Grouped {data.groupingLabel}</strong>
		</section>
	{/if}

	<section class="filter-panel" aria-label="Custom revenue filter">
		<div class="filter-title"><CalendarRange size={18} /><div><strong>Custom usage window</strong><span>Choose exact dates and the level of detail for the charts.</span></div></div>
		<form method="GET" action="/revenue-costs">
			<label>From<input type="date" name="from" value={data.customRange?.from ?? ''} max={data.today} required /></label>
			<label>To<input type="date" name="to" value={data.customRange?.to ?? ''} max={data.today} required /></label>
			<label>Group by<select name="period" value={data.period}>{#each groupingOptions as option (option.key)}<option value={option.key}>{option.label}</option>{/each}</select></label>
			<button type="submit">Apply filter</button>
			{#if data.customRange}<a href="/revenue-costs?range=today">Clear custom dates</a>{/if}
		</form>
		<div class="sync-status">
			<InfoPopover title="Data refresh schedule" label="Explain data refresh" align="left"><p>Values use completed hours in West Africa Time. The page refreshes every 15 minutes. Use Refresh live data to request new readings.</p></InfoPopover>
			<strong>Next check {countdownLabel(autoRefreshIn)}</strong>
			{#if result}<span>Source readings checked {formatDateTime(result.dataSource.retrievedAt)} WAT</span>
				<span>{result.tariff.rates.length ? 'Band ' + result.tariff.band + ' · ' + result.tariff.rates.map(formatNaira).join(' / ') + ' per kWh' : 'No tariff for this period'}</span>{/if}
		</div>
	</section>

	{#if data.error}
		<section class="state">{data.error.message}</section>
	{:else if result && summary}
		{@const s = summary}
		{@const topology = result.sourceTopology}
		{@const charges = result.usageCharges}
		{@const meters = result.customerMeters}
		{@const reported = meters.filter(meter => meter.status === 'reported')}
		{@const incomplete = s.reportingMeters < meters.length || s.customerIntervals < meters.length * s.expectedIntervals || s.matchedIntervals < s.expectedIntervals}
		{@const sources = [
			{ label: 'Solar', icon: SunMedium, tone: 'solar', kwh: s.solarKwh, amount: s.solarValueNgn },
			{ label: topology.sharedSupplyLabel, icon: UtilityPole, tone: 'grid', kwh: s.gridKwh, amount: s.gridValueNgn },
			{ label: 'Generator', icon: Fuel, tone: 'generator', kwh: s.generatorKwh, amount: s.generatorValueNgn }
		]}
		{#if !s.expectedIntervals}
			<section class="state">The first completed hour will appear at 01:00 WAT.</section>
		{:else}
			<section class="kpis" aria-label="Recorded energy by source">
				<article>
					<span class="kpi-icon"><Zap size={20} /></span>
					<div class="kpi-copy">
						<p>Total supply</p>
						<strong>{energy(s.sourceKwh)}</strong>
						<b>{money(s.sourceValueNgn)}</b>
						<small>{s.matchedIntervals} of {s.expectedIntervals} hours matched</small>
					</div>
				</article>
				{#each sources as source (source.tone)}
					<article>
						<span class={'kpi-icon ' + source.tone}><source.icon size={20} /></span>
						<div class="kpi-copy">
							<p>{source.label}</p>
							{#if source.kwh !== null}
								<strong>{energy(source.kwh)}</strong>
								<b>{money(source.amount)}</b>
								<small>{s.sourceKwh ? (source.kwh / s.sourceKwh * 100).toFixed(1) + '% of supply' : 'Recorded usage'}</small>
							{:else}
								<strong class="no-data">{source.tone === 'generator' && topology.gridSourceIncludesGenerator
									? 'Included in shared supply' : 'No readings'}</strong>
								<small>{source.tone !== 'generator' ? 'For this period'
									: topology.gridSourceIncludesGenerator ? 'One meter for both sources'
									: topology.generatorMeterStatus === 'awaiting_first_reading' ? 'Awaiting first reading'
									: topology.generatorMeterStatus === 'unconfigured' ? 'Meter pending' : 'For this period'}</small>
							{/if}
						</div>
					</article>
				{/each}
			</section>

			<section class="hero-grid">
				<article class="panel performance">
					<div class="heading">
						<h2>Estimated operating profit</h2>
						<InfoPopover title="How the estimate works" label="Explain estimated operating profit">
							<p>Each recorded kWh is valued at the retail tariff effective for that hour. The estimate deducts grid energy at that same rate and treats solar energy as retained value.</p>
							<p>It excludes equipment, maintenance and other operating expenses. A separate generator fuel cost is needed when generator consumption is recorded.</p>
						</InfoPopover>
					</div>
					{#if s.estimatedOperatingProfitNgn !== null}
						<strong class="profit">{money(s.estimatedOperatingProfitNgn)}</strong>
						<p class="muted">Retained solar value from recorded supply</p>
						<div class="split" aria-label="Solar and grid shares of recorded supply">
							{#if s.sourceKwh}
								<span class="solar-segment" style:width={share(s.solarKwh, s.sourceKwh)}></span>
								<span class="grid-segment" style:width={share(s.gridKwh, s.sourceKwh)}></span>
							{/if}
						</div>
						<dl class="formula">
							<div><dt>Value of energy supplied</dt><dd>{money(s.sourceValueNgn)}</dd></div>
							<div><dt>Less AEDC usage at tariff</dt><dd>− {money(s.gridValueNgn)}</dd></div>
						</dl>
						{#if s.generatorKwh === null}<p class="note">Generator readings are missing for this period. The estimate covers solar and AEDC only.</p>{/if}
					{:else}
						<strong class="profit pending">Estimate pending</strong>
						<p class="note">{s.unpricedKwh > 0 && s.sourceValueNgn === null ? 'Some source readings have no applicable tariff.'
							: topology.sharedSupplyLabel !== 'AEDC grid' ? 'The selected period includes shared AEDC and generator supply.'
							: (s.generatorKwh ?? 0) > 0 ? 'Generator consumption was recorded. A fuel cost is needed for the overall estimate.'
							: 'Both solar and grid readings are needed for this estimate.'}</p>
						<dl class="formula"><div><dt>Retained solar value</dt><dd>{money(s.solarValueNgn)}</dd></div></dl>
					{/if}
				</article>
				<article class="panel comparison">
					<div class="heading">
						<h2>Supply and customer usage</h2>
						<InfoPopover title="Comparing the readings" label="Explain the usage difference">
							<p>The difference is supply minus usage recorded by customer meters. Unmetered loads, missing readings and losses can all affect it.</p>
							<p>Source and customer readings measure the same energy at different points. The figures are compared separately.</p>
						</InfoPopover>
					</div>
					{#each [{ label: 'Supply', kwh: s.sourceKwh, value: s.sourceValueNgn, tone: 'grid' },
						{ label: 'Customer meters', kwh: s.customerKwh, value: s.customerValueNgn, tone: 'customer' }] as item (item.tone)}
						<div class="comparison-row">
							<span>{item.label}</span><strong>{energy(item.kwh)}</strong><b>{money(item.value)}</b>
						</div>
						<div class="track" aria-hidden="true">
							<span class={item.tone} style:width={share(item.kwh, Math.max(s.sourceKwh ?? 0, s.customerKwh ?? 0))}></span>
						</div>
					{/each}
					<div class="comparison-row difference">
						<span>Difference</span><strong>{energy(s.differenceKwh)}</strong><b>{money(s.differenceNgn)}</b>
					</div>
					<p class="note">{s.reportingMeters} of {meters.length} customer meters reported · {s.customerIntervals} of {meters.length * s.expectedIntervals} meter hours recorded</p>
					{#if incomplete}<p class="note">Partial coverage. The difference may include missing readings and other loads.</p>{/if}
				</article>
			</section>

			<section class="panel chart-panel">
				<div class="heading chart-heading">
					<h2>Energy value by source</h2>
					<div class="legend">
						{#each sources.filter(source => source.kwh !== null) as source (source.tone)}
							<span><i class={source.tone}></i>{source.label}</span>
						{/each}
					</div>
				</div>
				<div class="chart-scroll"><RevenueAllocationChart buckets={result.buckets} period={result.period} sharedSupplyLabel={topology.sharedSupplyLabel} /></div>
			</section>

			<section class="panel evidence">
				<div class="heading">
					<h2>SteamaCo usage charges (UCH)</h2>
					<InfoPopover title="Checking meter values" label="Explain usage charges">
						<p>These charges come from SteamaCo accounts. The comparison checks them against meter readings valued at the effective tariff. Charges are never added to the energy total.</p>
					</InfoPopover>
				</div>
				{#if charges}
					{#each [{label: 'Source accounts', amount: charges.sourceNgn, entries: charges.sourceEntries, value: s.sourceValueNgn},
						{label: 'Customer accounts', amount: charges.customerNgn, entries: charges.customerEntries, value: s.customerValueNgn}] as account (account.label)}
						<div class="charge">
							<span>{account.label}<small>{account.entries} {account.entries === 1 ? 'entry' : 'entries'}</small></span>
							<strong>{money(account.amount)}</strong>
							{#if account.amount !== null && account.value !== null}
								{@const delta = Math.round((account.amount - account.value) * 100)}
								<span class:match={delta === 0}>{delta === 0 ? 'Matches meter value' : money(Math.abs(delta) / 100) + (delta > 0 ? ' above' : ' below') + ' meter value'}</span>
							{:else}
								<span>{account.amount === null ? 'No usage charges' : 'Meter value unavailable'}</span>
							{/if}
						</div>
					{/each}
					{#if charges.unmappedEntries}<p class="note">{charges.unmappedEntries} entries could not be linked to a source or customer meter.</p>{/if}
				{:else}
					<p class="note">Usage charges are temporarily unavailable. Meter values are shown above.</p>
				{/if}
			</section>

			<section class="panel evidence">
				<div class="heading">
					<h2>Customer meter readings</h2>
					<a href={reportHref}>Open valuation report</a>
				</div>
				{#each reported as meter (meter.providerId)}
					<div class="meter">
						<a href={'/meters/' + meter.providerId}>{meter.customerName || 'Customer meter'}<small>{meter.meterNumber} · {meter.observedIntervals} of {s.expectedIntervals} hours</small></a>
						<strong>{energy(meter.usageKwh)}</strong><b>{money(meter.valueNgn)}</b>
					</div>
				{:else}
					<p class="note">No customer meter readings for this period.</p>
				{/each}
				{#if reported.length < meters.length}
					<details class="missing">
						<summary>{meters.length - reported.length} meters without usage data</summary>
						{#each meters.filter(meter => meter.status !== 'reported') as meter (meter.providerId)}
							<div class="meter"><a href={'/meters/' + meter.providerId}>{meter.customerName || 'Customer meter'}<small>{meter.meterNumber}</small></a>
								<span>{meter.status === 'missing' ? 'No readings' : 'Unavailable'}</span></div>
						{/each}
					</details>
				{/if}
			</section>
		{/if}
	{/if}
</AppShell>

<style>

	.state, .panel, .filter-panel, .window-summary { border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); box-shadow: var(--shadow-sm); }
	.state { padding: 1rem; color: var(--danger); }
	.periods { display: grid; grid-template-columns: repeat(5, 1fr); gap: .55rem; margin-bottom: .65rem; }
	.periods a { padding: .68rem .8rem; border: 1px solid var(--line); border-radius: .78rem; background: color-mix(in srgb, var(--surface) 82%, transparent); color: var(--text); text-decoration: none; }
	.periods a:hover, .periods a.active { border-color: var(--sky); background: var(--surface); box-shadow: var(--shadow-sm); }.periods a.active { border-color: var(--blue-accent); background: var(--pale-blue); box-shadow: inset 0 -3px 0 var(--blue-accent), var(--shadow-sm); }
	.periods strong, .periods span, .periods small { display: block; }.periods strong { color: var(--navy); font-size: var(--type-small); }.periods span { margin-top: .15rem; color: var(--text-muted); font-size: var(--type-meta); }.periods small { margin-top: .3rem; color: var(--blue); font-size: var(--type-meta); font-weight: 800; }
	.window-summary { display: grid; grid-template-columns: minmax(12rem,.7fr) minmax(20rem,1.6fr) auto; align-items: center; gap: .8rem 1.2rem; margin-bottom: .65rem; padding: .7rem 1rem; }
	.window-summary > div { display: flex; align-items: center; gap: .6rem; color: var(--blue); }.window-summary > div span small, .window-summary > div span strong { display: block; }.window-summary > div span small { color: var(--text-muted); font-size: var(--type-meta); }.window-summary > div span strong { margin-top: .1rem; color: var(--navy); font-size: var(--type-meta); }
	.window-summary p { margin: 0; color: var(--navy); font-size: var(--type-meta); font-weight: 750; }.window-summary p span, .window-summary p small { color: var(--text-muted); font-weight: 500; }.window-summary > strong { padding: .38rem .6rem; border-radius: 999px; background: var(--pale-blue); color: var(--blue); font-size: var(--type-meta); text-transform: capitalize; white-space: nowrap; }
	.filter-panel { display: grid; grid-template-columns: minmax(12rem,.7fr) minmax(31rem,1.5fr); gap: .8rem 1.2rem; margin-bottom: .8rem; padding: .85rem 1rem; }
	.filter-title { display: flex; align-items: center; gap: .65rem; color: var(--blue); }.filter-title strong, .filter-title span { display: block; }.filter-title strong { color: var(--navy); font-size: var(--type-small); }.filter-title span { margin-top: .16rem; color: var(--text-muted); font-size: var(--type-meta); }
	.filter-panel form { display: flex; align-items: flex-end; justify-content: flex-end; flex-wrap: wrap; gap: .45rem; }.filter-panel label { display: grid; gap: .25rem; color: var(--text-muted); font-size: var(--type-meta); font-weight: 750; }.filter-panel input, .filter-panel select { min-height: 2.75rem; box-sizing: border-box; padding: .45rem .55rem; border: 1px solid var(--line); border-radius: .55rem; background: var(--surface-soft); color: var(--text); font-size: var(--type-body); }.filter-panel button, .filter-panel form > a { display: inline-flex; min-height: 2.75rem; box-sizing: border-box; align-items: center; padding: .48rem .7rem; border: 0; border-radius: .55rem; background: var(--action); color: white; font-size: var(--type-meta); font-weight: 800; text-decoration: none; cursor: pointer; }.filter-panel form > a { border: 1px solid var(--line); background: var(--surface-soft); color: var(--text); }
	.sync-status { display: flex; grid-column: 1 / -1; flex-wrap: wrap; align-items: center; gap: .45rem 1rem; padding-top: .65rem; border-top: 1px solid var(--line-soft); color: var(--text-muted); font-size: var(--type-meta); }.sync-status span { display: inline-flex; align-items: center; gap: .35rem; }.sync-status strong { color: var(--blue); }

	.kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .75rem; margin-bottom: .8rem; }
	.kpis article { display: flex; min-width: 0; align-items: flex-start; gap: .75rem; padding: 1rem; border: 1px solid var(--line); border-radius: .9rem; background: var(--surface); box-shadow: var(--shadow-sm); }
	.kpi-copy { min-width: 0; flex: 1; overflow-wrap: anywhere; }
	.kpi-copy p, .kpi-copy strong, .kpi-copy b, .kpi-copy small { display: block; margin: 0; }
	.kpi-copy p { font-weight: 650; color: var(--text); font-size: var(--type-small); }
	.kpi-copy strong { color: var(--navy); font-size: 1.3rem; margin: .2rem 0; }
	.kpi-copy .no-data { font-size: 1.05rem; }
	.kpi-copy b { font-size: 1.08rem; color: var(--navy); }
	.kpi-copy small, .muted, .note, .charge small, .meter small { display: block; color: var(--text-muted); font-size: var(--type-meta); margin-top: .3rem; }
	.kpi-icon { display: grid; width: 2.4rem; height: 2.4rem; flex: 0 0 auto; place-items: center; border-radius: .65rem; background: var(--pale-blue); color: var(--blue); }
	.kpi-icon.solar { color: var(--success); background: color-mix(in srgb, var(--solar-accent) 14%, var(--surface)); }
	.kpi-icon.generator { color: var(--warning); background: color-mix(in srgb, var(--generator) 16%, var(--surface)); }
	.hero-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: .8rem; margin-bottom: .8rem; }
	.panel { min-width: 0; padding: 1.1rem; }
	.heading { display: flex; align-items: center; justify-content: space-between; gap: .7rem; flex-wrap: wrap; }
	.heading h2 { color: var(--navy); font-size: 1.12rem; margin: 0; }
	.heading a, .meter a { color: var(--blue); font-weight: 650; font-size: var(--type-small); text-decoration: none; }
	.heading a:hover, .meter a:hover { text-decoration: underline; }
	.profit { display: block; color: var(--solar-label); font-size: clamp(1.6rem, 3vw, 2.3rem); line-height: 1.25; letter-spacing: -.025em; overflow-wrap: anywhere; }
	.profit.pending { color: var(--warning); font-size: 1.45rem; }
	.muted, .note { margin-bottom: 0; }
	.note { margin-top: .6rem; }
	.split, .track { display: flex; overflow: hidden; border-radius: 1rem; background: var(--line-soft); }
	.split { height: 1rem; margin: .85rem 0; }
	.solar-segment, .legend .solar { background: var(--solar-accent); }
	.grid-segment, .legend .grid, .track .grid { background: var(--blue-accent); }
	.legend .generator { background: var(--generator); }
	.track .customer { background: var(--teal); }
	.track { height: .6rem; margin-top: .35rem; }
	.formula { margin: 0; }
	.formula div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .4rem; padding: .35rem 0; }
	.formula dt, .comparison-row span { color: var(--text-muted); font-size: var(--type-small); }
	.formula dd { margin: 0; color: var(--navy); font-weight: 700; }
	.comparison-row, .meter, .charge { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, .85fr) minmax(0, 1fr); align-items: center; gap: .6rem; overflow-wrap: anywhere; }
	.comparison-row { margin-top: .85rem; }
	.comparison-row strong, .comparison-row b, .meter strong, .meter b { text-align: right; color: var(--navy); font-variant-numeric: tabular-nums; }
	.comparison-row.difference { border-top: 1px solid var(--line); padding-top: .85rem; }
	.difference strong, .difference b { color: var(--warning); }
	.chart-panel, .evidence { margin-bottom: .8rem; }
	.chart-heading { margin-bottom: 1rem; }
	.legend { display: flex; flex-wrap: wrap; gap: .75rem; }
	.legend span { display: flex; align-items: center; gap: .35rem; font-size: var(--type-meta); color: var(--text-muted); }
	.legend i { width: .7rem; height: .7rem; border-radius: .2rem; }
	.chart-scroll { overflow-x: auto; padding: .4rem .2rem .55rem; overscroll-behavior-inline: contain; }
	.evidence .heading { margin-bottom: .7rem; }
	.charge, .meter { padding: .8rem 0; border-top: 1px solid var(--line-soft); }
	.charge strong { color: var(--navy); }
	.charge > span:last-child { text-align: right; color: var(--text-muted); font-size: var(--type-small); }
	.charge > span.match:last-child { color: var(--success); font-weight: 650; }
	.missing summary { padding: .65rem 0; cursor: pointer; color: var(--blue); font-size: var(--type-small); }
	.missing .meter { grid-template-columns: 1fr auto; }
	@media (max-width: 1300px) {
		.periods { grid-template-columns: repeat(3,1fr); }
		.window-summary { grid-template-columns: 1fr auto; }
		.window-summary p { grid-column: 1 / -1; grid-row: 2; }
		.kpis { grid-template-columns: repeat(2,minmax(0,1fr)); }
		.filter-panel { grid-template-columns: 1fr; }
		.filter-panel form { justify-content: flex-start; }
		.sync-status { grid-column: 1; }
	}
	@media (max-width: 1100px) { .hero-grid { grid-template-columns: 1fr; } }
	@media (max-width: 899px) { .periods { grid-template-columns: repeat(2,minmax(0,1fr)); } }
	@media (max-width: 599px) {
		.window-summary { grid-template-columns: 1fr; }
		.window-summary p, .window-summary > strong { grid-column: 1; grid-row: auto; }
		.window-summary > strong { justify-self: start; }
		.filter-panel form { align-items: stretch; flex-direction: column; }
		.filter-panel form > a, .filter-panel button { min-height: 2.75rem; justify-content: center; }
		.kpis { grid-template-columns: 1fr; }
		.panel { padding: .85rem; }
		.comparison-row, .meter, .charge { grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: .3rem; }
		.comparison-row span, .meter a, .charge > span:first-child { grid-column: 1 / -1; }
		.comparison-row strong, .meter strong { text-align: left; }
		.charge > span:last-child { font-size: var(--type-meta); }
		.missing .meter a { grid-column: auto; }
	}
</style>
