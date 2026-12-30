<script lang="ts">
	import type { Component } from 'svelte';

	let {
		label,
		value,
		note,
		icon: Icon,
		tone = 'blue',
		tinted = false
	}: {
		label: string;
		value: string | number;
		note: string;
		icon: Component;
		tone?: 'blue' | 'teal' | 'green' | 'amber' | 'red';
		tinted?: boolean;
	} = $props();
</script>

<article class={`kpi ${tone}`} class:tinted>
	<div class="icon-wrap"><Icon size={19} strokeWidth={1.9} /></div>
	<div>
		<p>{label}</p>
		<strong>{value}</strong>
		<span>{note}</span>
	</div>
</article>

<style>
	.kpi {
		--kpi-accent: var(--blue);
		display: flex;
		min-width: 0;
		gap: 0.9rem;
		padding: 1rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		box-shadow: var(--shadow-sm);
	}
	.kpi.teal { --kpi-accent: var(--teal); }
	.kpi.green { --kpi-accent: var(--success); }
	.kpi.amber { --kpi-accent: var(--warning); }
	.kpi.red { --kpi-accent: var(--danger); }
	.kpi.tinted {
		background: color-mix(in srgb, var(--kpi-accent) 7%, var(--surface));
		border-block-start: 3px solid color-mix(in srgb, var(--kpi-accent) 66%, var(--surface));
	}
	.kpi.tinted strong { color: var(--kpi-accent); }

	.kpi > div:last-child {
		min-width: 0;
	}

	.icon-wrap {
		display: grid;
		width: 2.4rem;
		height: 2.4rem;
		flex: 0 0 auto;
		place-items: center;
		border-radius: 0.75rem;
		background: var(--pale-blue);
		color: var(--blue);
	}

	.kpi.teal .icon-wrap {
		background: color-mix(in srgb, var(--teal) 12%, var(--surface));
		color: var(--teal);
	}

	.kpi.green .icon-wrap {
		background: color-mix(in srgb, var(--success) 12%, var(--surface));
		color: var(--success);
	}

	.kpi.amber .icon-wrap {
		background: color-mix(in srgb, var(--warning) 12%, var(--surface));
		color: var(--warning);
	}

	.kpi.red .icon-wrap {
		background: color-mix(in srgb, var(--danger) 12%, var(--surface));
		color: var(--danger);
	}

	p {
		margin: 0 0 0.28rem;
		color: var(--text-muted);
		font-size: var(--type-small);
		font-weight: 700;
		letter-spacing: 0.03em;
		text-transform: uppercase;
	}

	strong {
		display: block;
		color: var(--navy);
		font-size: clamp(1.45rem, 2vw, 1.92rem);
		line-height: 1;
	}

	span {
		display: block;
		margin-top: 0.45rem;
		color: var(--text-muted);
		font-size: var(--type-small);
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
</style>
