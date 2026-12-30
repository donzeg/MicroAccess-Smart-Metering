<script lang="ts">
	import { bankStatusLabels, collectionMethod, collectionMetrics, type CollectionsLedger } from '#lib/collections.js';
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
	let { ledger, pageHref, bankHref, linkOrders = true }: {
		ledger: CollectionsLedger;
		pageHref: (page: number) => string;
		bankHref?: string;
		linkOrders?: boolean;
	} = $props();
	const amount = (kobo: number) => formatNaira(kobo / 100);
	let pages = $derived(Math.max(1, Math.ceil(ledger.summary.orders / ledger.pageSize)));
</script>

<section class="ledger" aria-labelledby="collections-ledger-heading">
	<header>
		<div>
			<h2 id="collections-ledger-heading">Collections ledger</h2>
			<p>{ledger.from ? `${ledger.from} to ${ledger.to}` : `All dates through ${ledger.to}`} WAT · Checked {formatDateTime(ledger.asOf)} WAT</p>
		</div>
		{#if bankHref}<a href={bankHref}>Open bank reconciliation</a>{/if}
	</header>
	<dl class="totals">
		{#each collectionMetrics(ledger.summary) as item (item.label)}
			<div><dt>{item.label}</dt><dd><strong>{item.value}</strong><small>{item.detail}</small></dd></div>
		{/each}
	</dl>
	<p>Amounts follow the date of each payment, credit, refund or reversal. Bank matches refer to imported statement entries.</p>
	{#if ledger.rows.length}
		<div class="table-wrap">
			<!-- svelte-ignore a11y_no_redundant_roles (Preserve table semantics when CSS stacks cells on small screens.) -->
			<table role="table" aria-label="Order collection and reconciliation details">
				<thead><tr><th scope="col">Order and meter</th><th scope="col">Confirmed payment</th><th scope="col">Meter credit</th><th scope="col">Refund / reversal</th><th scope="col">Bank statement</th></tr></thead>
				<!-- svelte-ignore a11y_no_redundant_roles (The mobile layout changes the display of the row group.) -->
				<tbody role="rowgroup">
					{#each ledger.rows as row (row.id)}
						<!-- svelte-ignore a11y_no_redundant_roles (The mobile layout uses grid for each row.) -->
						<tr role="row">
							<td role="cell" data-label="Order and meter"><strong>{row.customerName}</strong><span>Account {row.digitalNumber} · Meter {row.meterNumber}</span>
								{#if row.site}<span>{row.site}</span>{/if}
								{#if linkOrders}<a href={'/prepaid-purchases?view=purchases&id=' + row.id}>{row.reference}</a>{:else}<span>{row.reference}</span>{/if}</td>
							<td role="cell" data-label="Confirmed payment"><strong>{row.collectedKobo ? amount(row.collectedKobo) : 'Outside selected dates'}</strong><span>{formatDateTime(row.paidAt)} WAT</span>
								<span>{collectionMethod(row.method)}{row.paymentReference ? ` · ${row.paymentReference}` : ''}</span></td>
							<td role="cell" data-label="Meter credit"><strong>{row.creditedKobo ? amount(row.creditedKobo) : row.creditedAt ? 'Outside selected dates' : row.refundedAt ? 'Unposted · refunded' : 'Awaiting credit'}</strong>
								{#if row.creditedAt}<span>{formatDateTime(row.creditedAt)} WAT</span>{/if}
								{#if row.providerTransactionId}<span>SteamaCo {row.providerTransactionId}</span>{/if}</td>
							<td role="cell" data-label="Refund / reversal">
								{#if row.refundedAt}<span>Bank refund · {row.refundedKobo ? amount(row.refundedKobo) : 'Outside selected dates'}</span><span>{formatDateTime(row.refundedAt)} WAT{row.refundReference ? ` · ${row.refundReference}` : ''}</span>{/if}
								{#if row.reversedAt}<span>Meter reversal · {row.reversedKobo ? amount(row.reversedKobo) : 'Outside selected dates'}</span><span>{formatDateTime(row.reversedAt)} WAT{row.reversalId ? ` · ${row.reversalId}` : ''}</span>{/if}
								{#if !row.refundedAt && !row.reversedAt}—{/if}
							</td>
							<td role="cell" data-label="Bank statement">{bankStatusLabels[row.bankStatus]}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p>No confirmed payment, credit, refund or reversal falls in these dates.</p>
	{/if}
	{#if pages > 1}
		<nav aria-label="Collections ledger pages">
			{#if ledger.page > 1}<a href={pageHref(ledger.page - 1)}>Previous</a>{/if}
			<span>Page {formatNumber(ledger.page)} of {formatNumber(pages)} · {formatNumber(ledger.summary.orders)} orders</span>
			{#if ledger.page < pages}<a href={pageHref(ledger.page + 1)}>Next</a>{/if}
		</nav>
	{/if}
</section>

<style>
	.ledger { border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); padding: 1rem; box-shadow: var(--shadow-sm); }
	header, nav { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: .75rem; }
	h2 { margin: 0; color: var(--navy); font-size: 1.25rem; }
	p { margin: .3rem 0 .85rem; color: var(--text-muted); font-size: var(--type-small); }
	a { color: var(--blue); font-weight: 650; }
	.totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: .65rem; margin: .25rem 0 .8rem; }
	.totals div { border: 1px solid var(--line-soft); border-radius: .7rem; background: var(--surface-soft); padding: .8rem; }
	.totals dt { font-size: var(--type-small); color: var(--text-muted); }
	.totals dd { margin: .18rem 0 0; }
	.totals strong { display: block; font-size: 1.3rem; color: var(--navy); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
	.totals small { color: var(--text-muted); font-size: var(--type-meta); }
	.table-wrap { border: 1px solid var(--line-soft); border-radius: .75rem; overflow: auto; }
	table { border-collapse: collapse; width: 100%; table-layout: fixed; }
	th, td { padding: .7rem; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
	th { background: var(--surface-soft); color: var(--steel); }
	td { border-top: 1px solid var(--line-soft); }
	td span, td a { display: block; margin-top: .18rem; font-size: var(--type-small); }
	td span { color: var(--text-muted); }
	nav { margin-top: .85rem; font-size: var(--type-small); }
	@media (max-width: 72rem) {
		table, tbody { display: block; }
		thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
		tbody tr { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); border-top: 1px solid var(--line); padding: .45rem; }
		tr:first-child { border-top: 0; }
		td:first-child { grid-column: 1 / -1; }
		td { display: block; border-top: 0; }
		td::before { content: attr(data-label); display: block; margin-bottom: .2rem; color: var(--steel); font-size: var(--type-meta); font-weight: 700; }
	}
	@media (max-width: 36rem) {
		tbody tr { grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); }
	}
</style>
