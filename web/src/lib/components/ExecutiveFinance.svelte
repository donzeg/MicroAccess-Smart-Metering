<script lang="ts">
	import { ArrowDownLeft, ArrowUpRight, Landmark, ReceiptText, Wallet } from '@lucide/svelte';
	import type { ExecutiveFinance } from '#lib/executive.js';
	import type { EnergyMixPeriod } from '#lib/types.js';
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
	import InfoPopover from '#lib/components/InfoPopover.svelte';

	let { finance, period, ledgerHref, supplierHref, siteScoped }: { finance: ExecutiveFinance | null;
		period: EnergyMixPeriod; ledgerHref: string; supplierHref?: string; siteScoped: boolean } = $props();
	let ledger = $derived(finance?.collections);
	let series = $derived(ledger?.series ?? []);
	let months = $derived(finance?.suppliers?.months ?? []);
	let invoiceTotal = $derived(months.reduce((total, month) => total + month.amountNgn, 0));
	let invoiceCount = $derived(months.reduce((total, month) => total + month.bills, 0));
	let maxBill = $derived(Math.max(1, ...months.map(month => month.amountNgn)));
	let selectedStart = $state<string>();
	let selected = $derived(series.find(point => point.start === selectedStart) ??
		series.findLast(point => point.grossKobo || point.refundedKobo) ?? series.at(-1));
	const compact = new Intl.NumberFormat('en-NG', { style:'currency', currency:'NGN', notation:'compact', maximumFractionDigits:1 });
	const hours = new Intl.DateTimeFormat('en-GB', {timeZone:'Africa/Lagos',hour:'2-digit',minute:'2-digit'});
	const days = new Intl.DateTimeFormat('en-GB', {timeZone:'Africa/Lagos',day:'numeric',month:'short'});
	const monthName = new Intl.DateTimeFormat('en-GB', {timeZone:'Africa/Lagos',month:'short',year:'numeric'});
	const naira = (kobo: number) => formatNaira(kobo / 100);
	const shortDate = (point: string) => (period === 'hourly' ? hours : period === 'monthly' ? monthName : days).format(new Date(point));
	const bucketLabel = (point: string) => period === 'weekly' ? `Week of ${days.format(new Date(point))}` :
		period === 'hourly' ? `${formatDateTime(point)} WAT` : shortDate(point);
	const billMonth = (month: string) => monthName.format(new Date(month + 'T00:00:00Z'));
	let scale = $derived.by(() => {
		const maximum = Math.max(1, ...series.map(point => Math.max(point.grossKobo, point.refundedKobo)));
		const step = 10 ** Math.floor(Math.log10(maximum));
		return Math.ceil(maximum / step) * step;
	});
	let hasRefunds = $derived(series.some(point => point.refundedKobo > 0));
	let metrics = $derived([
		{ label:'Confirmed collections', value:ledger?.summary.grossKobo, icon:ArrowDownLeft, tone:'collections',
			detail:ledger ? `${formatNumber(ledger.summary.payments)} confirmed ${ledger.summary.payments === 1 ? 'payment' : 'payments'}` : '' },
		{ label:'Bank refunds', value:ledger?.summary.refundedKobo, icon:ArrowUpRight, tone:'refunds', detail:'By refund date' },
		{ label:'Net collections', value:ledger?.summary.netKobo, icon:Wallet, tone:'net', detail:'After bank refunds' }
	]);

	function moveSelection(event: KeyboardEvent, index: number) {
		let next = index;
		if (event.key === 'ArrowLeft') next--;
		else if (event.key === 'ArrowRight') next++;
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = series.length - 1;
		else return;
		event.preventDefault();
		const control = event.currentTarget as HTMLButtonElement;
		control.parentElement?.querySelectorAll('button')[next]?.focus();
	}
</script>

<section class="finance" aria-labelledby="executive-finance-title">
	<header class="section-heading">
		<div><h2 id="executive-finance-title">Financial performance</h2>
			{#if ledger}<p>{siteScoped ? 'Assigned sites · ' : ''}Collections checked {formatDateTime(ledger.asOf)} WAT</p>{/if}
		</div>
		<a class="detail-link" href={ledgerHref}>Open collections report <ArrowUpRight size={15} /></a>
	</header>
	<dl class="financial-kpis">
		{#each metrics as metric (metric.label)}
			<div class={'metric ' + metric.tone}>
				<dt><span class="metric-icon"><metric.icon size={18} aria-hidden="true" /></span>{metric.label}</dt>
				<dd><strong>{metric.value === undefined ? 'Unavailable' : naira(metric.value)}</strong>{#if metric.value !== undefined}<small>{metric.detail}</small>{/if}</dd>
			</div>
		{/each}
	</dl>

	<div class="financial-charts">
		<article class="panel cash" aria-labelledby="cash-chart-title">
			<header class="panel-heading"><h3 id="cash-chart-title">Collections over time</h3><InfoPopover title="Cash in and out" label="Explain the collections chart">
				<p>Collections follow payment confirmation in MSM. Refunds follow the date money was returned. The figures use West Africa Time.</p>
			</InfoPopover></header>
			{#if ledger && selected && (ledger.summary.grossKobo || ledger.summary.refundedKobo)}
				<div class="legend"><span><i class="in" aria-hidden="true"></i>Confirmed collections</span><span><i class="out" aria-hidden="true"></i>Bank refunds</span></div>
				<div class="plot" class:has-refunds={hasRefunds}>
					<div class="axis" aria-hidden="true"><span>{compact.format(scale / 100)}</span><span>₦0</span>{#if hasRefunds}<span>{compact.format(-scale / 100)}</span>{/if}</div>
					<div class="plot-scroll">
						<div class="points" role="group" aria-label="Collection periods. Use left and right arrow keys to explore."
							style:grid-template-columns={'repeat(' + series.length + ', minmax(2.65rem, 1fr))'}>
							{#each series as point, index (point.start)}
								<button type="button" class:active={selected.start === point.start} tabindex={selected.start === point.start ? 0 : -1}
									aria-pressed={selected.start === point.start}
									aria-label={bucketLabel(point.start) + ' · Collections ' + naira(point.grossKobo) + ' · Refunds ' + naira(point.refundedKobo)}
									onclick={() => selectedStart = point.start} onfocus={() => selectedStart = point.start} onkeydown={(event) => moveSelection(event,index)}>
									<span class="positive"><i class="in" style:height={(point.grossKobo / scale) * 100 + '%'}></i></span>
									{#if hasRefunds}<span class="negative"><i class="out" style:height={(point.refundedKobo / scale) * 100 + '%'}></i></span>{/if}
									<small>{index % Math.max(1, Math.ceil(series.length / 12)) === 0 || index === series.length - 1 ? shortDate(point.start) : ''}</small>
								</button>
							{/each}
						</div>
					</div>
				</div>
				<dl class="selected-period" aria-live="polite">
					<div><dt>Period</dt><dd>{bucketLabel(selected.start)}</dd></div>
					<div><dt>Collections</dt><dd>{naira(selected.grossKobo)}</dd></div>
					<div><dt>Refunds</dt><dd>{naira(selected.refundedKobo)}</dd></div>
					<div><dt>Net</dt><dd>{naira(selected.grossKobo - selected.refundedKobo)}</dd></div>
				</dl>
			{:else}
				<div class="empty"><Landmark size={24} aria-hidden="true" />{ledger ? 'No collections or refunds in this period.' : 'Collection history is unavailable.'}</div>
			{/if}
		</article>

		<article class="panel suppliers" aria-labelledby="supplier-chart-title">
			<header class="panel-heading"><h3 id="supplier-chart-title">Recorded AEDC costs</h3><InfoPopover title="Recorded supplier costs" label="Explain invoice costs">
				<p>Current invoice charges are grouped by billing-period end. The total includes VAT. Arrears and payments appear in the invoice register.</p>
			</InfoPopover></header>
			{#if months.length}
				<div class="bill-total"><strong>{formatNaira(invoiceTotal)}</strong><span>{formatNumber(invoiceCount)} {invoiceCount === 1 ? 'invoice' : 'invoices'}</span></div>
				<ul class="bill-chart" aria-label="Current AEDC invoice charges by billing month">
					{#each months as month (month.month)}
						<li><span>{billMonth(month.month)}</span><strong>{formatNaira(month.amountNgn)}</strong>
							<i aria-hidden="true"><b style:width={(month.amountNgn / maxBill) * 100 + '%'}></b></i></li>
					{/each}
				</ul>
			{:else}
				<div class="empty"><ReceiptText size={24} aria-hidden="true" />{siteScoped ? 'Estate-wide invoices require all-site access.'
					: finance?.suppliers ? 'No AEDC invoices recorded for this period.' : 'AEDC invoice figures are unavailable.'}</div>
			{/if}
			{#if supplierHref}<a class="detail-link" href={supplierHref}>Open AEDC bills <ArrowUpRight size={15} /></a>{/if}
		</article>
	</div>
</section>

<style>
	.finance { --cash-in: var(--solar-accent); --cash-out: #b85232; margin-bottom: 1.25rem; }
	:global([data-theme='dark']) .finance { --cash-out: #ff9373; }
	.section-heading, .panel-heading { display:flex; align-items:center; justify-content:space-between; gap:.7rem; }
	.section-heading { flex-wrap:wrap; margin-bottom:.55rem; }
	h2, h3, p { margin:0; }
	h2 { color:var(--navy); font-size:1.22rem; }
	h3 { color:var(--navy); font-size:1.05rem; }
	p, .legend, .axis, .selected-period dt { color:var(--text-muted); font-size:var(--type-meta); }
	.detail-link { display:inline-flex; align-items:center; gap:.25rem; color:var(--blue); text-decoration:none; font-size:var(--type-small); font-weight:750; }
	.detail-link:hover { text-decoration:underline; }
	.financial-kpis { margin:0 0 .7rem; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.65rem; }
	.metric, .panel { min-width:0; padding:.9rem; border:1px solid var(--line); background:var(--surface); border-radius:.9rem; box-shadow:var(--shadow-sm); }
	.metric { --tone:var(--success); background:linear-gradient(140deg,color-mix(in srgb,var(--tone) 7%,var(--surface)),var(--surface) 60%); }
	.metric.refunds { --tone:var(--warning); }
	.metric.net { --tone:var(--blue); }
	dt { display:flex; align-items:center; gap:.45rem; color:var(--text-muted); }
	.metric-icon { display:grid; flex:0 0 2rem; height:2rem; place-items:center; border-radius:.55rem; background:color-mix(in srgb,var(--tone) 13%,var(--surface)); color:var(--tone); }
	dd { margin:0; }
	.metric strong, .bill-total strong { color:var(--navy); font-size:clamp(1.32rem,2.25vw,2rem); line-height:1.25; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
	.metric dd { margin-top:.5rem; }
	.metric small, .bill-total span { display:block; color:var(--text-muted); font-size:var(--type-meta); }
	.financial-charts { display:grid; grid-template-columns:minmax(0,1.8fr) minmax(15rem,1fr); gap:.7rem; }
	.legend { display:flex; gap:.5rem 1.1rem; flex-wrap:wrap; margin:.25rem 0 .7rem; }
	.legend span { display:inline-flex; gap:.38rem; align-items:center; }
	i.in, i.out { display:block; background:var(--cash-in); border-radius:.2rem; }
	i.out { background:var(--cash-out); }
	.legend i { width:.72rem; height:.72rem; }
	.plot { --bar-height:7rem; --refund-height:0rem; display:grid; grid-template-columns:auto minmax(0,1fr); gap:.35rem; }
	.plot.has-refunds { --bar-height:5rem; --refund-height:5rem; }
	.axis { position:relative; min-width:2.65rem; text-align:right; }
	.axis span { position:absolute; right:0; top:0; white-space:nowrap; transform:translateY(-45%); }
	.axis span:nth-child(2) { top:var(--bar-height); }
	.axis span:nth-child(3) { top:calc(var(--bar-height) + var(--refund-height)); }
	.plot-scroll { overflow:auto; padding:.12rem .15rem .35rem; }
	.points { display:grid; grid-template-rows:1fr; min-width:max-content; border-top:1px solid var(--line-soft); }
	.points button { display:grid; grid-template-rows:var(--bar-height) auto; min-width:0; padding:0; color:var(--text-muted); border:0; background:transparent; cursor:pointer; }
	.has-refunds .points button { grid-template-rows:var(--bar-height) var(--refund-height) auto; }
	.points button:hover, .points button.active { background:var(--surface-soft); color:var(--navy); }
	.points button:focus-visible { outline-offset:-2px; }
	.points button span { display:flex; align-items:flex-end; justify-content:center; }
	.points .positive { border-bottom:1px solid var(--line); }
	.points .negative { align-items:flex-start; border-bottom:1px solid var(--line-soft); }
	.points button i { width:min(55%,1.4rem); }
	.points button small { min-height:2rem; padding:.25rem .15rem; font-size:var(--type-meta); line-height:1.2; overflow-wrap:anywhere; }
	.selected-period { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.5rem; margin:.35rem 0 0; padding:.55rem .65rem; background:var(--surface-soft); border-radius:.65rem; }
	.selected-period dd { color:var(--navy); font-size:var(--type-small); font-weight:700; overflow-wrap:anywhere; }
	.bill-total { display:flex; gap:.5rem; align-items:baseline; flex-wrap:wrap; margin:.35rem 0 .65rem; }
	.bill-chart { display:grid; max-height:13rem; overflow:auto; gap:.65rem; padding:0; margin:.2rem 0 .85rem; list-style:none; }
	.bill-chart li { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:.24rem; color:var(--text); font-size:var(--type-meta); }
	.bill-chart i { grid-column:1/-1; height:.56rem; border-radius:1rem; background:var(--line-soft); overflow:hidden; }
	.bill-chart b { display:block; height:100%; background:var(--blue-accent); border-radius:inherit; }
	.suppliers { display:flex; flex-direction:column; }
	.suppliers .detail-link { align-self:flex-start; margin-top:auto; padding-top:.6rem; }
	.empty { display:flex; flex:1; min-height:7rem; align-items:center; justify-content:center; flex-wrap:wrap; gap:.55rem; padding:.65rem; text-align:center; color:var(--text-muted); background:var(--surface-soft); border-radius:.65rem; }
	@media (max-width:900px) { .financial-charts { grid-template-columns:1fr; } }
	@media (max-width:615px) { .financial-kpis, .selected-period { grid-template-columns:repeat(2,minmax(0,1fr)); } .metric.net { grid-column:1/-1; } }
	@media print { .finance .panel, .metric { break-inside:avoid; box-shadow:none; } .detail-link { display:none; } .bill-chart { max-height:none; } }
</style>
