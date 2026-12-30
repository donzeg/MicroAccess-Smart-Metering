<script lang="ts">
	import { ArrowLeft, CircleDollarSign, Gauge, ReceiptText, WalletCards } from '@lucide/svelte';
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import InfoPopover from '#lib/components/InfoPopover.svelte';
	import BalanceHistoryChart from '#lib/components/BalanceHistoryChart.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let page = $state(1);
	let pageSize = $state(10);
	let transactions = $derived(data.customer?.transactions ?? []);
	let lastTopUp = $derived(transactions.find(({ category, amount }) => amount > 0 && (category === 'PAY' || category === 'UCU')));
	const transactionLabels: Record<string, string> = { UCH: 'Usage charge', PAY: 'Payment', UCU: 'User credit update' };
	const isTestCredit = (category: string, reference: string) =>
		category === 'PAY' && /^MSM-TEST-[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}$/i.test(reference);
	const transactionLabel = (category: string, reference: string) =>
		isTestCredit(category, reference) ? 'Live test credit' : transactionLabels[category] ?? category;
	let pagedTransactions = $derived(transactions.slice((page - 1) * pageSize, page * pageSize));
	const changePageSize = (value: number) => { pageSize = value; page = 1; };

	onMount(() => {
		const timer = window.setInterval(() => {
			if (document.visibilityState === 'visible') void invalidate('msm:customer-account');
		}, 2 * 60_000);
		return () => window.clearInterval(timer);
	});
</script>

<svelte:head><title>{data.customer?.displayName ?? 'Customer'} | MicroAccess Smart Metering</title></svelte:head>
<AppShell active="customers">
	<PageHeader eyebrow="Customer operations · account detail" title={data.customer?.displayName ?? 'Account unavailable'} description="Monetary balance, meter assignment and the retrieved SteamaCo transaction window." refreshHref="?refresh=true" refreshReload />
	<a class="back" href="/customers"><ArrowLeft size={15} />Back to customer accounts</a>
	{#if data.error || !data.customer}<section class="state">{data.error?.message ?? 'The account could not be loaded.'}</section>{:else}
		{@const customer = data.customer}
		{#if customer.dataSource}
			<p class="freshness" class:stale={customer.dataSource.status === 'provider_unavailable'} role="status">
				{customer.dataSource.status === 'provider_unavailable' ? 'SteamaCo refresh unavailable · Last retrieved' : 'SteamaCo data retrieved'}
				{formatDateTime(customer.dataSource.retrievedAt)} WAT
			</p>
		{/if}
		<section class="kpis">
			<article class:negative={(customer.accountBalance ?? 0) < 0}><WalletCards size={18} /><span>Latest provider balance</span><strong>{formatNaira(customer.accountBalance)}</strong><p>SteamaCo account ledger</p></article>
			<article><Gauge size={18} /><span>Energy balance</span><strong>{formatNumber(customer.energyBalanceKwh)} <small>kWh</small></strong><p>{customer.energyBalanceSource === 'derived_from_monetary_balance' ? `Derived from the Naira balance at ${formatNaira(customer.energyBalanceRateNgnPerKwh)}/kWh` : customer.energyBalanceSource === 'provider' ? 'Residual energy reported by provider' : 'Energy balance unavailable'}</p></article>
			<article><ReceiptText size={18} /><span>Retrieved transactions</span><strong>{customer.transactionSummary.retrievedCount}</strong><p>{formatDateTime(customer.transactionSummary.from)} – {formatDateTime(customer.transactionSummary.to)}</p></article>
			<article>
				<CircleDollarSign size={18} /><span>Last top-up</span>
				<strong>{lastTopUp ? formatNaira(lastTopUp.amount) : '—'}</strong>
				<p>{lastTopUp ? `${transactionLabel(lastTopUp.category, lastTopUp.reference)} · ${formatDateTime(lastTopUp.timestamp)} WAT` : 'No top-up in the retrieved transactions'}</p>
			</article>
		</section>
		{#if customer.warnings.length > 0}<div class="account-info"><InfoPopover title="Account data notes" label="Explain account data"> <ul>{#each customer.warnings as warning}<li>{warning}</li>{/each}</ul></InfoPopover></div>{/if}
		<section class="grid">
			<article class="panel chart"><div class="heading"><div><p>Balance history</p><h2>Provider account balance trend</h2></div><span>{customer.balances.length} dated balances</span></div><BalanceHistoryChart balances={customer.balances} latestBalance={customer.accountBalance} label={`Account balance over time for ${customer.displayName}`} /></article>
			<aside class="panel profile"><div class="heading"><div><p>Account setup</p><h2>Billing profile</h2></div></div><dl><div><dt>Account number</dt><dd>{customer.accountNumber || 'Not provided'}</dd></div><div><dt>Assigned meter</dt><dd>{customer.assignedMeterNumber ?? 'Unassigned'}</dd></div><div><dt>Tariff band</dt><dd>{customer.tariffBand}</dd></div><div><dt>Energy price</dt><dd>{formatNaira(customer.energyPrice)}/kWh</dd></div><div><dt>Control type</dt><dd>{customer.controlType}</dd></div><div><dt>Site</dt><dd>{customer.siteName}</dd></div></dl></aside>
		</section>
		<section class="panel transactions"><div class="heading"><div><p>Provider ledger</p><h2>Transaction history</h2></div><span>{customer.transactionSummary.retrievedCount} records</span></div><div class="table-wrap"><table><thead><tr><th>Timestamp</th><th>Category</th><th>Amount</th><th>Balance after posting</th><th>Meter</th><th>Reference</th></tr></thead><tbody>{#each pagedTransactions as transaction (transaction.providerId)}<tr><td data-label="Timestamp">{formatDateTime(transaction.timestamp)}</td><td data-label="Category">{transactionLabel(transaction.category, transaction.reference)}</td><td data-label="Amount" class:debit={transaction.amount < 0}>{formatNaira(transaction.amount)}</td><td data-label="Balance after posting">{formatNaira(transaction.accountBalance)}</td><td data-label="Meter">{transaction.meterNumber || 'Not provided'}</td><td data-label="Reference">{transaction.reference || 'Not provided'}</td></tr>{:else}<tr><td colspan="6" class="empty">No transactions were returned.</td></tr>{/each}</tbody></table></div><Pagination total={customer.transactions.length} {page} {pageSize} onPageChange={(value) => page = value} onPageSizeChange={changePageSize} /></section>
	{/if}
</AppShell>

<style>
	.back { display: inline-flex; align-items: center; gap: .35rem; margin: -.4rem 0 .8rem; color: var(--blue); font-size: var(--type-small); font-weight: 800; text-decoration: none; }
	.freshness { margin: 0 0 .75rem; color: var(--text-muted); font-size: var(--type-small); }
	.freshness.stale { color: var(--warning); font-weight: 750; }
	.panel, .state { border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); box-shadow: var(--shadow-sm); }.state { padding: 1rem; color: var(--danger); }
	.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: .75rem; }.kpis article { padding: .9rem; border: 1px solid var(--line); border-radius: .9rem; background: var(--surface); }.kpis :global(svg) { color: var(--teal); }.kpis span, .kpis strong, .kpis p { display: block; }.kpis span { margin-top: .6rem; color: var(--text-muted); font-size: var(--type-meta); }.kpis strong { margin-top: .3rem; color: var(--navy); font-size: 1rem; }.kpis small { font-size: var(--type-meta); }.kpis p { margin: .3rem 0 0; color: var(--text-muted); font-size: var(--type-meta); }.kpis .negative strong { color: var(--danger); }
	.account-info { display: flex; justify-content: flex-end; margin-top: .45rem; }
	.grid { display: grid; grid-template-columns: 2fr .8fr; gap: .75rem; margin-top: .75rem; }.chart, .profile, .transactions { padding: 1rem; }.heading { display: flex; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }.heading p { margin: 0 0 .3rem; color: var(--steel); font-size: var(--type-meta); font-weight: 850; text-transform: uppercase; }.heading h2 { margin: 0; color: var(--navy); font-size: 1.03rem; }.heading > span { color: var(--text-muted); font-size: var(--type-meta); }
	dl { margin: 0; }dl div { display: grid; grid-template-columns: 1fr 1.3fr; gap: .5rem; padding: .68rem 0; border-top: 1px solid var(--line-soft); font-size: var(--type-meta); }dt { color: var(--text-muted); }dd { margin: 0; color: var(--navy); font-weight: 750; text-align: right; }
	.transactions { margin-top: .75rem; }.table-wrap { max-height: 31rem; overflow: auto; border: 1px solid var(--line-soft); border-radius: .75rem; scrollbar-gutter:stable; overscroll-behavior-inline:contain; }table { width: 100%; border-collapse: collapse; font-size: var(--type-meta); }th { position: sticky; top: 0; padding: .68rem; background: var(--surface-soft); color: var(--text-muted); font-size: var(--type-meta); text-align: left; text-transform: uppercase; }td { padding: .68rem; border-top: 1px solid var(--line-soft); white-space: nowrap; }.debit { color: var(--danger); font-weight: 750; }.empty { padding: 2rem; text-align: center; color: var(--text-muted); }
	@media (max-width: 1050px) { .kpis { grid-template-columns: repeat(2, 1fr); }.grid { grid-template-columns: 1fr; } }@media (max-width: 599px) { .kpis { grid-template-columns: 1fr; }.heading { align-items:flex-start; flex-direction:column; }.table-wrap{max-height:none;overflow:visible;border:0}.table-wrap table,.table-wrap tbody,.table-wrap tr,.table-wrap td{display:block;width:100%;box-sizing:border-box}.table-wrap thead{display:none}.table-wrap tbody{display:grid;gap:.75rem}.table-wrap tr{overflow:hidden;border:1px solid var(--line);border-radius:.85rem;background:var(--surface);box-shadow:var(--shadow-sm)}.table-wrap td{display:grid;grid-template-columns:minmax(7.4rem,40%) minmax(0,1fr);gap:.6rem;padding:.62rem .72rem;border-top:1px solid var(--line-soft);white-space:normal;overflow-wrap:anywhere}.table-wrap td:first-child{border-top:0}.table-wrap td::before{color:var(--text-muted);content:attr(data-label);font-size: var(--type-meta);font-weight:800;text-transform:uppercase}.table-wrap .empty{display:block}.table-wrap .empty::before{display:none} }
</style>
