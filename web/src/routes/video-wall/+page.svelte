<script lang="ts">
	import { Monitor, MonitorUp, RotateCcw, SquareArrowOutUpRight } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import CommandTabs from '#lib/components/CommandTabs.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { defaultLayout, savedLayout, wallKey, wallUrl, wallViews, type WallView } from '#lib/videoWall.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const key = $derived(wallKey(data.wallUser));
	let layout = $state([...defaultLayout]);
	let active = $state<number[]>([]);
	let message = $state('');
	let ready = $state(false);
	let supportsPlacement = $state(false);
	type Display = { label: string; availLeft: number; availTop: number; availWidth: number; availHeight: number };
	type DisplayWindow = Window & { getScreenDetails?: () => Promise<{ screens: Display[]; currentScreen: Display }> };
	let displays = $state<Display[]>([]);
	let targets = $state<number[]>([]);
	const windows = new Map<number, Window>();

	onMount(() => {
		layout = savedLayout(key);
		ready = true;
		supportsPlacement = 'getScreenDetails' in window;
		const channel = new BroadcastChannel(key);
		const lastSeen = new Map<number, number>();
		channel.onmessage = ({ data }) => {
			if (data.type === 'online') lastSeen.set(data.screen, Date.now());
			if (data.type === 'offline') lastSeen.delete(data.screen);
			active = [...lastSeen.keys()];
		};
		channel.postMessage({ type: 'status' });
		const timer = window.setInterval(() => {
			for (const [screen, time] of lastSeen) {
				if (Date.now() - time > 30_000) lastSeen.delete(screen);
			}
			active = [...lastSeen.keys()];
		}, 5000);
		const sync = (event: StorageEvent) => {
			if (event.key === key) layout = savedLayout(key);
		};
		window.addEventListener('storage', sync);
		return () => {
			window.removeEventListener('storage', sync);
			window.clearInterval(timer);
			channel.close();
		};
	});

	function save(next: WallView[]) {
		layout = next;
		try {
			localStorage.setItem(key, JSON.stringify(next));
			message = '';
		} catch {
			message = 'Browser storage is unavailable. Open each screen again to apply changes.';
		}
	}

	async function detectDisplays() {
		try {
			const details = await (window as DisplayWindow).getScreenDetails?.();
			if (!details) return;
			displays = details.screens.filter(display => display !== details.currentScreen);
			targets = layout.map((_, index) => index < displays.length ? index : -1);
			message = displays.length ? 'Choose a display for each window.' : 'No additional displays detected. Extend your desktop to use more screens.';
		} catch {
			message = 'Display access is unavailable. Move each window to its screen manually.';
		}
	}

	function openScreen(index: number) {
		const existing = windows.get(index);
		if (existing && !existing.closed && active.includes(index + 1)) {
			existing.focus();
			return;
		}
		const display = displays[targets[index]];
		const position = display
			? `,left=${display.availLeft},top=${display.availTop},width=${display.availWidth},height=${display.availHeight}`
			: ',width=1200,height=800';
		const popup = window.open(wallUrl(index + 1, layout[index]), `msm-wall-${index + 1}`, 'popup' + position);
		if (popup) {
			windows.set(index, popup);
			popup.focus();
			message = '';
		} else {
			message = 'The browser blocked this window. Allow pop-ups for MicroAccess and try again.';
		}
	}
</script>

<svelte:head><title>Video wall | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="dashboard">
	<PageHeader eyebrow="Na-Aka Hub · electricity operations" title="Operations command centre"
		description="Changes apply to open windows and save automatically in this browser." />
	<CommandTabs />
	<section aria-labelledby="wall-heading">
		<header>
			<div>
				<h2 id="wall-heading">Screen assignments</h2>
				<p>Open each window, move it to its display and select Full screen.</p>
			</div>
			<div class="actions">
				{#if supportsPlacement}
					<button onclick={detectDisplays}><MonitorUp size={17} />Detect displays</button>
				{/if}
				<button onclick={() => save([...defaultLayout])} disabled={!ready}><RotateCcw size={16} />Restore defaults</button>
			</div>
		</header>
		{#if message}<p class="message" role="status">{message}</p>{/if}
		<div class="screens">
			{#each layout as view, index}
				{@const online = active.includes(index + 1)}
				<article>
					<div class="screen-heading">
						<h3><Monitor size={20} />Screen {index + 1}</h3>
						<span class:online>{online ? 'Open' : 'Closed'}</span>
					</div>
					<label>View
						<select disabled={!ready} value={view} aria-label={`View for screen ${index + 1}`}
							onchange={(event) => {
								const value = event.currentTarget.value as WallView;
								save(layout.map((item, i) => i === index ? value : item));
							}}>
							{#each defaultLayout as option}
								<option value={option}>{wallViews[option].title}</option>
							{/each}
						</select>
					</label>
					<p>{wallViews[view].detail}</p>
					{#if displays.length}
						<label>Display
							<select bind:value={targets[index]} aria-label={`Display for screen ${index + 1}`}>
								<option value={-1}>Manual placement</option>
								{#each displays as display, i}
									<option value={i}>{display.label || 'Display ' + (i + 1)} · {display.availWidth} × {display.availHeight}</option>
								{/each}
							</select>
						</label>
					{/if}
					<button class="launch" disabled={!ready} onclick={() => openScreen(index)}>
						<SquareArrowOutUpRight size={17} />{online ? 'Focus' : 'Open'} screen {index + 1}
					</button>
				</article>
			{/each}
		</div>
	</section>
</AppShell>

<style>
	header, .screen-heading, .actions, h3, button { display: flex; align-items: center; gap: .6rem; }
	header, .screen-heading { justify-content: space-between; flex-wrap: wrap; }
	.actions { flex-wrap: wrap; }
	h2, h3, p { margin: 0; }
	h2, h3 { color: var(--navy); font-size: 1.15rem; }
	p { font-size: var(--type-small); color: var(--text-muted); margin-top: .3rem; }
	.message { padding: .75rem 1rem; border-radius: .65rem; background: var(--pale-blue); color: var(--navy); }
	.screens { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin-top: 1rem; }
	article { min-width: 0; display: flex; flex-direction: column; gap: .55rem; padding: 1rem; background: var(--surface); border: 1px solid var(--line); border-radius: 1rem; }
	article p { margin: 0 0 .3rem; }
	.screen-heading span { color: var(--text-muted); font-size: var(--type-small); font-weight: 600; }
	.screen-heading .online { color: var(--success); }
	label { display: grid; grid-template-columns: 4.2rem minmax(0, 1fr); align-items: center; gap: .35rem; font-size: var(--type-small); font-weight: 600; }
	select, button { padding: .7rem .85rem; border: 1px solid var(--line); border-radius: .65rem; background: var(--surface); color: var(--navy); font-size: var(--type-small); font-weight: 600; cursor: pointer; }
	select { min-width: 0; width: 100%; background: var(--surface-soft); }
	button:hover { background: var(--pale-blue); }
	.launch { margin-top: auto; justify-content: center; background: var(--action); color: white; border: 0; }
	.launch:hover { background: var(--action-hover); }
	@media (min-width: 1400px) {
		.screens { grid-template-columns: repeat(4, minmax(0, 1fr)); }
		article { padding: 1.2rem; gap: .85rem; }
		label { grid-template-columns: 1fr; }
	}
	@media (max-width: 750px) {
		.screens { grid-template-columns: 1fr; }
		label { grid-template-columns: 1fr; }
	}
</style>
