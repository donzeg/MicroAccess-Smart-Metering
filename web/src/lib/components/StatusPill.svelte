<script lang="ts">
	let {
		label,
		tone = 'neutral'
	}: { label: string; tone?: 'success' | 'danger' | 'warning' | 'info' | 'neutral' } = $props();
</script>

<span class={`pill ${tone}`}><i></i>{label}</span>

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.38rem;
		max-width: 100%;
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: var(--surface-soft);
		color: var(--text-muted);
		font-size: var(--type-small);
		font-weight: 700;
		line-height: 1.2;
		white-space: nowrap;
	}

	i {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: currentColor;
	}

	.success {
		background: color-mix(in srgb, var(--success) 12%, var(--surface));
		color: var(--success);
	}

	.danger {
		background: color-mix(in srgb, var(--danger) 12%, var(--surface));
		color: var(--danger);
	}

	.warning {
		background: color-mix(in srgb, var(--warning) 12%, var(--surface));
		color: var(--warning);
	}

	.info {
		background: var(--pale-blue);
		color: var(--blue);
	}
</style>
