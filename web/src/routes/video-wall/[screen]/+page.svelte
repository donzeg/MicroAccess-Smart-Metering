<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { Maximize, Minimize } from '@lucide/svelte';
	import { onMount, untrack } from 'svelte';
	import EnergyFlowDiagram from '#lib/components/EnergyFlowDiagram.svelte';
	import EnergyConsumptionProfile from '#lib/components/EnergyConsumptionProfile.svelte';
	import EnergyMixChart from '#lib/components/EnergyMixChart.svelte';
	import MeterFreshnessChart from '#lib/components/MeterFreshnessChart.svelte';
	import SourcePower from '#lib/components/SourcePower.svelte';
	import { hasHourlyReading, hourRange, latestRecordedHour } from '#lib/energyWindow.js';
	import { formatDateTime, formatNumber } from '#lib/format.js';
	import { savedLayout, wallKey, wallUrl, wallViews } from '#lib/videoWall.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let now = $state(Date.now());
	let full = $state(false);
	let controlsVisible = $state(true);
	let hideTimer: number | undefined;
	let failed = $state(false);
	let fullscreenError = $state(false);
	let snapshot = $state.raw(untrack(() => data));
	let view = $derived(data.view);
	let overview = $derived(snapshot.overview);
	let energy = $derived(snapshot.energy);
	let hour = $derived(latestRecordedHour(energy?.hourlyProfile ?? []));
	let source = $derived(overview?.dataSource ?? energy?.dataSource);
	let refreshPeriod = $derived(view === 'overview' || view === 'exceptions' ? 300_000 : 900_000);
	let stale = $derived(source && now - Date.parse(source.retrievedAt) > refreshPeriod * 2);
	let pendingHour = $derived.by(() => {
		if (view !== 'energy' || !hour || !hasHourlyReading(hour)) return null;
		const end = Date.parse(hour.to);
		if (now - end <= 90 * 60_000) return null;
		return hourRange({ from: hour.to, to: new Date(end + 3_600_000).toISOString() });
	});
	let noReadings = $derived(view === 'energy' && energy && energy.summary.expectedIntervals > 0
		&& (!hour || !hasHourlyReading(hour)));
	let pageIndex = $state(0);
	let pageCount = $derived(view === 'exceptions' ? Math.ceil((overview?.exceptions.length ?? 0) / 5) : 0);
	let issues = $derived(overview?.exceptions.slice(pageIndex * 5, pageIndex * 5 + 5) ?? []);

	$effect(() => {
		if (data.view !== snapshot.view || data.screen !== snapshot.screen) {
			pageIndex = 0;
			failed = false;
			snapshot = data;
		} else if (!data.error) {
			if (view === 'exceptions' && pageIndex * 5 >= (data.overview?.exceptions.length ?? 0)) pageIndex = 0;
			snapshot = data;
		}
	});

	onMount(() => {
		const key = wallKey(data.wallUser);
		const channel = new BroadcastChannel(key);
		const notify = () => channel.postMessage({ type: 'online', screen: data.screen });
		const offline = () => channel.postMessage({ type: 'offline', screen: data.screen });
		channel.onmessage = ({ data }) => {
			if (data.type === 'status') notify();
		};
		notify();
		const presence = window.setInterval(notify, 10_000);
		const sync = (event: StorageEvent) => {
			if (event.key !== key) return;
			const next = savedLayout(key)[data.screen - 1];
			if (next !== view) void goto(wallUrl(data.screen, next), { replaceState: true });
		};
		const updateFull = () => {
			full = Boolean(document.fullscreenElement);
			showControls();
		};
		window.addEventListener('storage', sync);
		window.addEventListener('pagehide', offline);
		document.addEventListener('fullscreenchange', updateFull);

		let lastRefresh = Date.now();
		let refreshing = false;
		const tick = async () => {
			now = Date.now();
			if (refreshing || now - lastRefresh < refreshPeriod) return;
			lastRefresh = now;
			refreshing = true;
			try {
				await invalidate('msm:wall');
				failed = false;
			} catch {
				failed = true;
			} finally {
				refreshing = false;
			}
		};
		const timer = window.setInterval(tick, 10_000);
		const rotate = window.setInterval(() => {
			if (pageCount > 1) pageIndex = (pageIndex + 1) % pageCount;
		}, 15_000);
		return () => {
			offline();
			channel.close();
			window.clearTimeout(hideTimer);
			window.clearInterval(presence);
			window.clearInterval(timer);
			window.clearInterval(rotate);
			window.removeEventListener('storage', sync);
			window.removeEventListener('pagehide', offline);
			document.removeEventListener('fullscreenchange', updateFull);
		};
	});

	function showControls() {
		if (!full && controlsVisible) return;
		controlsVisible = true;
		window.clearTimeout(hideTimer);
		if (full) hideTimer = window.setTimeout(() => { controlsVisible = false; }, 3000);
	}

	async function toggleFullscreen() {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await document.documentElement.requestFullscreen();
			fullscreenError = false;
		} catch {
			fullscreenError = true;
		}
	}
</script>

<svelte:head><title>Screen {data.screen} · {wallViews[view].title} | MicroAccess</title></svelte:head>

<svelte:window onpointermove={showControls} onpointerdown={showControls} onkeydown={showControls} />

<main>
	<header>
		<div class="identity">
			<strong>Na-Aka Hub</strong>
			<span>Screen {data.screen}</span>
		</div>
		<div class="status" class:warning={stale || pendingHour || noReadings || failed || !!data.error} role="status">
			{#if failed || data.error}Refresh failed
			{:else if stale}Stale data
			{:else if noReadings}No hourly readings yet
			{:else if pendingHour}Waiting for {pendingHour} reading
			{:else if source?.cached}Cached data
			{/if}
			{#if source}<time datetime={source.retrievedAt}>Retrieved {formatDateTime(source.retrievedAt)} WAT</time>{/if}
		</div>
		<button class:idle={full && !controlsVisible} onclick={toggleFullscreen} aria-label={full ? 'Exit full screen' : 'Full screen'}>
			{#if full}<Minimize size={19} />Exit full screen{:else}<Maximize size={19} />Full screen{/if}
		</button>
	</header>
	{#if fullscreenError}<p role="alert">Use your browser’s full screen command for this window.</p>{/if}
	{#if !source}
		<section class="empty">
			<h1>{wallViews[view].title}</h1>
			<p>{data.error ?? 'Data is temporarily unavailable.'}</p>
		</section>
	{:else if view === 'energy' && energy}
		<section class="flow">
			{#if energy.summary.expectedIntervals === 0}
				<h1>Energy flow</h1><p>Waiting for the first completed hour of the day.</p>
			{:else}
				<EnergyFlowDiagram wall {hour} topology={energy.sourceTopology}
					gridComparison={energy.summary.solarVsGrid} generatorComparison={energy.summary.solarVsGenerator} />
			{/if}
		</section>
	{:else if view === 'overview' && overview}
		<section class="overview">
			<h1>Operations overview</h1>
			<div class="figures">
				<div><span>Meter estate</span><strong>{overview.summary.totalMeters}</strong></div>
				<div class="online"><span>Online now</span><strong>{overview.summary.onlineMeters}</strong></div>
				<div class="warning"><span>Never online</span><strong>{overview.summary.neverOnlineMeters}</strong></div>
				<div><span>Assigned meters</span><strong>{overview.summary.assignedMeters}</strong></div>
			</div>
			<article>
				<h2>Meter freshness</h2>
				<MeterFreshnessChart readOnly items={overview.freshness} total={overview.summary.totalMeters} />
			</article>
		</section>
	{:else if view === 'exceptions' && overview}
		<section>
			<div class="heading">
				<h1>Priority exceptions</h1>
				{#if pageCount > 1}<span>Page {pageIndex + 1} of {pageCount}</span>{/if}
			</div>
			<div class="issues">
				{#each issues as item (item.key)}
					<article data-severity={item.severity}>
						<span>{item.severity}</span>
						<div><h2>{item.label}</h2><p>{item.action}</p></div>
						<strong>{formatNumber(item.count)}</strong>
					</article>
				{:else}
					<article><h2>No priority exceptions reported</h2></article>
				{/each}
			</div>
		</section>
	{:else if view === 'trends' && energy}
		<section class="trends">
			<h1>Power and trends</h1>
			<SourcePower wall />
			<div class="charts">
				<article>
					<h2>Hourly consumption · Today</h2>
					<EnergyConsumptionProfile hours={energy.hourlyProfile ?? []} selectedHour={hour?.from}
						gridLabel={energy.sourceTopology.sharedSupplyLabel} generatorConfigured={energy.summary.generatorConfigured} />
				</article>
				<article>
					<h2>Energy by source · Last 7 days</h2>
					<EnergyMixChart buckets={energy.buckets} period={energy.period}
						sharedSupplyLabel={energy.sourceTopology.sharedSupplyLabel}
						generatorConfigured={energy.sourceTopology.generatorSeparatelyMetered} />
				</article>
			</div>
			<div class="legend">
				<span>kWh</span><span class="solar">Solar</span><span class="grid">{energy.sourceTopology.sharedSupplyLabel}</span>
				{#if energy.summary.generatorConfigured}<span class="generator">Generator</span>{/if}
				<span>— Missing readings</span><span>% Reading coverage</span>
			</div>
		</section>
	{/if}
</main>

<style>
	main {
		--type-small: clamp(.9rem, 1.3vw, 1.6rem);
		--type-meta: clamp(.85rem, 1.1vw, 1.35rem);
		--type-body: clamp(1rem, 1.5vw, 1.85rem);
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		box-sizing: border-box;
		padding: 1.5vh 2.5vw;
		font-family: 'Inter Variable', Inter, sans-serif;
		background: var(--canvas);
		font-size: var(--type-small);
	}
	header, .identity, .status, .heading, .legend, button {
		display: flex; align-items: center; gap: .8rem;
	}
	header, .heading { justify-content: space-between; flex-wrap: wrap; }
	header { padding-bottom: 1.4vh; border-bottom: 1px solid var(--line); }
	.identity strong { color: var(--navy); font-size: var(--type-body); }
	.identity span, .status time, .heading span { color: var(--text-muted); font-size: var(--type-meta); }
	.status { margin-left: auto; font-weight: 600; color: var(--success); }
	.status.warning { color: var(--warning); }
	.figures .warning strong { color: var(--warning); }
	button {
		border: 1px solid var(--line); border-radius: .6rem; padding: .5rem .8rem;
		font-size: var(--type-meta); color: var(--navy); background: var(--surface); cursor: pointer;
	}
	button.idle:not(:focus-visible) { opacity: 0; pointer-events: none; }
	button:hover { background: var(--pale-blue); }
	section { width: 100%; max-width: 165vh; margin: auto; padding: 2vh 0; }
	.flow { max-width: 146vh; }
	.empty { text-align: center; }
	h1, h2, p { margin: 0; }
	h1, h2 { color: var(--navy); line-height: 1.2; }
	h1 { font-size: clamp(1.5rem, 2.3vw, 3rem); }
	h2 { font-size: clamp(1.1rem, 1.55vw, 2.1rem); }
	p { color: var(--text-muted); font-size: var(--type-small); margin-top: .35rem; }
	.figures, .charts, .issues, .trends, .overview { display: grid; gap: 1.6vh; }
	.figures { grid-template-columns: repeat(4, minmax(0, 1fr)); }
	.charts { grid-template-columns: 1.2fr 1fr; }
	article, .figures div {
		min-width: 0; padding: 2vh 1.5vw; background: var(--surface);
		border: 1px solid var(--line); border-radius: 1.2rem;
	}
	.figures div { display: flex; flex-direction: column; gap: .35rem; }
	.figures span { color: var(--text-muted); }
	.figures strong, .issues strong { color: var(--navy); font-size: clamp(2rem, 4vw, 5rem); line-height: 1.1; }
	.online strong { color: var(--success); }
	article h2 { margin-bottom: 1.2vh; }
	.overview :global(.buckets) { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6vh 2vw; }
	.overview :global(.buckets .row) { grid-template-columns: .8rem minmax(0,1fr) auto 4em; gap: .75rem; min-height: 4.5vh; }
	.overview :global(.swatch) { height: .8rem; width: .8rem; }
	.overview :global(.distribution) { height: 2.5vh; margin: 1.5vh 0; }
	.issues { margin-top: 2vh; }
	.issues article { display: flex; align-items: center; gap: 2vw; min-height: 8vh; }
	.issues h2 { margin: 0; }
	.issues strong { margin-left: auto; font-size: clamp(1.9rem, 3vw, 4rem); }
	.issues span {
		min-width: 5em; text-align: center; font-weight: 650; text-transform: capitalize;
		border-radius: .6rem; padding: .5rem; color: var(--blue); background: var(--pale-blue);
	}
	.issues [data-severity="critical"] span { color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, var(--surface)); }
	.issues [data-severity="high"] span { color: var(--warning); background: color-mix(in srgb, var(--warning) 10%, var(--surface)); }
	.charts :global(.chart) { min-width: 0; height: 30vh; }
	.charts :global(.profile-scroll svg) { min-width: 0; }
	.charts :global(.profile-scroll) { display: grid; align-items: center; min-height: 30vh; }
	.legend { flex-wrap: wrap; gap: 1.4rem; font-size: var(--type-meta); color: var(--text-muted); }
	.legend span[class]::before { content: ''; display: inline-block; margin-right: .45rem; width: .8rem; height: .8rem; background: var(--tone); border-radius: .2rem; }
	.solar { --tone: var(--solar-accent); }
	.grid { --tone: var(--blue-accent); }
	.generator { --tone: var(--generator); }
	@media (max-width: 850px) {
		.figures { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.charts, .overview :global(.buckets) { grid-template-columns: 1fr; }
		.status { margin-left: 0; }
		.issues article { flex-wrap: wrap; }
		article, .figures div { padding: 1rem; }
	}
</style>
