<script lang="ts">
	import { AlertTriangle, ChevronRight, ClipboardCheck, CloudOff, Fuel, Gauge, Radio, Sun, Users, UtilityPole, Zap } from '@lucide/svelte';
	import CommandTabs from '#lib/components/CommandTabs.svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import KpiCard from '#lib/components/KpiCard.svelte';
	import MeterFreshnessChart from '#lib/components/MeterFreshnessChart.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import { formatDateTime, formatNumber } from '#lib/format.js';
	import type { MeterConnectivity, MeterOperationalRole, OperationsException, SourceIntervals } from '#lib/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let overview = $derived(data.overview);
	let sourceMeters = $derived(
		(overview?.meters ?? []).filter((meter) =>
			['grid_source', 'solar_source', 'generator_source', 'distribution_or_bulk'].includes(meter.operationalRole)
		)
	);
	const percentage = (value: number, total: number) => total === 0 ? 0 : Math.round((value / total) * 100);
	const roleLabels: Record<MeterOperationalRole, string> = {
		grid_source: 'Grid source', solar_source: 'Solar source', generator_source: 'Generator source',
		distribution_or_bulk: 'Distribution / bulk', customer_load: 'Customer load', unknown: 'Unclassified'
	};
	const tone = (value: MeterConnectivity): 'success' | 'danger' | 'warning' | 'neutral' =>
		value === 'online' ? 'success' : value === 'never_online' ? 'danger' : value === 'offline' ? 'warning' : 'neutral';
	const sourceIcons = { solar_source: Sun, grid_source: UtilityPole, generator_source: Fuel, distribution_or_bulk: Zap };
	const severityTone: Record<OperationsException['severity'], 'danger' | 'warning' | 'info' | 'neutral'> = {
		critical: 'danger', high: 'warning', medium: 'info', low: 'neutral'
	};
	const localDate = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', dateStyle: 'medium' });
	const localTime = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
	const intervalLabel = ({ from, to }: NonNullable<SourceIntervals['meters'][number]['interval']>) => {
		const start = new Date(from);
		const end = new Date(to);
		const day = localDate.format(start);
		const endDay = localDate.format(end);
		return `${day} · ${localTime.format(start)}–${day === endDay ? '' : `${endDay} `}${localTime.format(end)} WAT`;
	};
</script>

<svelte:head><title>Command centre | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="dashboard">
	<PageHeader
		eyebrow="Na-Aka Hub · electricity operations"
		title="Operations command centre"
		description="Current estate position and the priority decisions that need attention. Detailed work now lives in dedicated pages."
		refreshHref="/?refresh=true"
	/>

	<CommandTabs />

	{#if data.error}
		<section class="error-card"><AlertTriangle size={24} /><div><h2>Live data is temporarily unavailable</h2><p>{data.error.message}</p></div></section>
	{:else if overview}
		<section class="live-banner" class:cached={overview.dataSource.cached}><div><span></span><strong>{overview.dataSource.cached ? 'Cached SteamaCo data' : 'Live SteamaCo data'}</strong><small>Read-only and interpreted by MSM</small></div><p>Retrieved {formatDateTime(overview.dataSource.retrievedAt)}</p></section>

		<section class="kpi-grid" aria-label="Operational key figures">
			<KpiCard label="Meter estate" value={overview.summary.totalMeters} note={`${overview.summary.sourceMeters} source / bulk classified`} icon={Gauge} tinted />
			<KpiCard label="Online now" value={overview.summary.onlineMeters} note={`${percentage(overview.summary.onlineMeters, overview.summary.totalMeters)}% of observed meters`} icon={Radio} tone="green" tinted />
			<KpiCard label="Never online" value={overview.summary.neverOnlineMeters} note="Requires commissioning evidence" icon={CloudOff} tone="red" tinted />
			<KpiCard label="Assigned meters" value={overview.summary.assignedMeters} note={`${overview.summary.unassignedMeters} need disposition`} icon={ClipboardCheck} tone="teal" tinted />
			<KpiCard label="Provider customers" value={overview.summary.totalCustomers} note={`${overview.summary.customersWithoutMeter} without observed meter`} icon={Users} tone="amber" tinted />
		</section>

		<section class="dashboard-grid">
			<article class="panel">
				<div class="heading"><div><p>Communications health</p><h2>Meter freshness distribution</h2></div><a href="/meters">Open meter register</a></div>
				<MeterFreshnessChart items={overview.freshnessDistribution} total={overview.summary.totalMeters} />
			</article>

			<article id="source-meters" class="panel source-panel">
				<div class="heading"><div><p>Incoming energy</p><h2>Source and bulk meters</h2></div><a href="/energy-mix">Open energy mix</a></div>
				<div class="source-list">
					{#each sourceMeters as meter (meter.providerId)}
						{@const Icon = sourceIcons[meter.operationalRole as keyof typeof sourceIcons] ?? Zap}
						<article class="source" data-role={meter.operationalRole}>
							<a class="source-heading" href={`/meters/${meter.providerId}`}>
								<span class="source-icon"><Icon size={17} aria-hidden="true" /></span>
								<span class="source-identity"><strong>{meter.name}</strong><small>{meter.meterNumber} · {roleLabels[meter.operationalRole]}</small></span>
								<StatusPill label={meter.connectivityLabel} tone={tone(meter.connectivity)} />
							</a>
							<dl class="source-readings">
								<div><dt>Latest cumulative register</dt><dd>{formatNumber(meter.latestReadingKwh)}{meter.latestReadingKwh === null ? '' : ' kWh'}</dd></div>
								<div><dt>Last meter reading</dt><dd>{#if meter.lastReadingAt}<time datetime={meter.lastReadingAt}>{formatDateTime(meter.lastReadingAt)} WAT</time>{:else}Not available{/if}</dd></div>
								<div>
									{#await data.sourceIntervals}
										<dt>Latest recorded hour</dt><dd><span class="reading-note" role="status">Checking hourly readings…</span></dd>
									{:then report}
										{@const reading = report?.meters.find((row) => row.providerId === meter.providerId && row.meterNumber === meter.meterNumber)}
										<dt>{reading?.interval && reading.interval.to === report?.to ? 'Latest completed hour' : 'Latest recorded hour'}</dt>
										<dd>
											{#if reading?.interval}
												<strong>{formatNumber(reading.interval.kwh)} kWh{reading.interval.sharedSupply ? ' · Shared AEDC / generator' : ''}</strong>
												<small>{intervalLabel(reading.interval)}{reading.interval.to === report?.to ? '' : ' · Earlier interval'}</small>
											{:else}
												<span class="reading-note">{reading?.status === 'missing' ? 'No complete hour in the last 24 hours' : 'Hourly data unavailable'}</span>
											{/if}
										</dd>
									{/await}
								</div>
							</dl>
						</article>
					{:else}
						<p class="empty">No source or bulk meters are classified.</p>
					{/each}
				</div>
			</article>
		</section>

		<section class="panel exceptions">
			<div class="heading"><div><p>Action queue</p><h2>Priority operational exceptions</h2></div><a href="/exceptions">Open exception workspace</a></div>
			<div class="exception-list">
				{#each overview.exceptions.slice(0, 5) as item (item.key)}
					<a href={`/exceptions?type=${item.key}`} data-severity={item.severity}>
						<span class="exception-severity"><StatusPill label={item.severity} tone={severityTone[item.severity]} /></span>
						<div><h3>{item.label}</h3><p>{item.action}</p></div>
						<strong>{item.count}</strong><ChevronRight size={16} aria-hidden="true" />
					</a>
				{:else}
					<p class="empty">No priority exceptions are currently listed.</p>
				{/each}
			</div>
		</section>

	{/if}
</AppShell>

<style>
	.live-banner, .error-card, .panel { border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); box-shadow: var(--shadow-sm); }
	.live-banner { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: .85rem; padding: .75rem .9rem; }
	.live-banner > div { display: flex; align-items: center; gap: .5rem; }
	.live-banner > div > span { width: .46rem; height: .46rem; border-radius: 50%; background: var(--success); }
	.live-banner.cached > div > span { background: var(--warning); }
	.live-banner strong { color: var(--navy); font-size: var(--type-small); }
	.live-banner small, .live-banner p { margin: 0; color: var(--text-muted); font-size: var(--type-meta); }
	.error-card { display: flex; gap: 1rem; padding: 1.4rem; color: var(--danger); }
	.error-card h2 { margin: 0; color: var(--navy); }
	.error-card p { color: var(--text-muted); }
	.kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .75rem; margin-bottom: .75rem; }
	.dashboard-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: .75rem; align-items: start; }
	.panel { min-width: 0; padding: 1rem; }
	.heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
	.heading p { margin: 0 0 .35rem; color: var(--steel); font-size: var(--type-meta); font-weight: 850; letter-spacing: .09em; text-transform: uppercase; }
	.heading h2 { margin: 0; color: var(--navy); font-size: 1.03rem; }
	.heading a { color: var(--blue); font-size: var(--type-meta); font-weight: 800; text-decoration: none; }
	.source-panel { scroll-margin-top: calc(var(--bar-height) + 1rem); }
	.source-list { display: grid; gap: .45rem; }
	.source { --source-accent: var(--teal); --source-mark: var(--source-accent); display: grid; gap: .5rem; min-width: 0;
		padding: .65rem .7rem; border: 1px solid var(--line-soft); border-inline-start: 3px solid var(--source-mark); border-radius: .72rem; }
	.source[data-role='grid_source'] { --source-accent: var(--blue); --source-mark: var(--blue-accent); }
	.source[data-role='solar_source'] { --source-accent: var(--success); --source-mark: var(--solar-accent); }
	.source[data-role='generator_source'] { --source-accent: var(--warning); --source-mark: var(--generator); }
	.source-heading { display: grid; grid-template-columns: 2rem minmax(0,1fr) auto; align-items: center; gap: .55rem;
		color: inherit; text-decoration: none; border-radius: .35rem; }
	.source-heading:hover .source-identity strong { color: var(--blue); text-decoration: underline; text-underline-offset: .15em; }
	.source-icon { display: grid; width: 2rem; height: 2rem; place-items: center; border-radius: .6rem;
		background: color-mix(in srgb, var(--source-mark) 15%, var(--surface)); color: var(--source-accent); }
	.source-identity strong, .source-identity small, .source-readings small { display: block; overflow-wrap: anywhere; }
	.source-identity strong { color: var(--navy); font-size: var(--type-small); }
	.source-identity small, .source-readings small, .source-readings dt { color: var(--text-muted); font-size: var(--type-meta); }
	.source-readings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7.45rem),1fr));
		gap: .45rem .65rem; margin: 0; border-top: 1px solid var(--line-soft); padding-top: .45rem; }
	.source-readings dd { margin: .12rem 0 0; overflow-wrap: anywhere; color: var(--navy); font-size: var(--type-small); font-variant-numeric: tabular-nums; }
	.reading-note, .empty { color: var(--text-muted); font-size: var(--type-small); }
	.exceptions { margin-top: .75rem; }
	.exception-list { display: grid; gap: .35rem; }
	.exception-list a { display: grid; grid-template-columns: minmax(4.6rem,auto) minmax(0,1fr) auto 1rem; align-items: center;
		gap: .65rem; padding: .45rem .6rem; border: 1px solid var(--line-soft); border-radius: .62rem;
		background: var(--surface); color: var(--text-muted); text-decoration: none; }
	.exception-list a[data-severity='critical'] { background: color-mix(in srgb, var(--danger) 6%, var(--surface)); }
	.exception-list a:hover { border-color: var(--sky); }
	.exception-severity { text-transform: capitalize; }
	.exception-list a > strong { color: var(--navy); font-size: 1.15rem; font-variant-numeric: tabular-nums; }
	.exception-list h3 { margin: 0 0 .1rem; color: var(--navy); font-size: var(--type-small); overflow-wrap: anywhere; }
	.exception-list p { margin: 0; color: var(--text-muted); font-size: var(--type-small); line-height: 1.45; }
	@media (max-width: 1399px) { .kpi-grid { grid-template-columns: repeat(3, minmax(0,1fr)); } }
	@media (max-width: 1099px) { .dashboard-grid { grid-template-columns: minmax(0,1fr); } }
	@media (max-width: 899px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0,1fr)); } }
	@media (max-width: 599px) {
		.kpi-grid { grid-template-columns: minmax(0,1fr); }
		.live-banner { align-items: flex-start; flex-direction: column; gap: .35rem; }
		.live-banner > div, .heading { flex-wrap: wrap; }
		.source-heading { grid-template-columns: 2rem minmax(0,1fr); }
		.source-heading > :global(.pill) { grid-column: 2; justify-self: start; }
		.exception-list a { grid-template-columns: minmax(0,1fr) auto 1rem; gap: .3rem .5rem; }
		.exception-severity { grid-column: 1 / -1; }
		.panel { padding: .8rem; }
	}
</style>
