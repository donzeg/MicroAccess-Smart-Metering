<script lang="ts">
	import {
		Activity,
		BadgeCheck,
		Calculator,
		CalendarRange,
		CircleAlert,
		FileText,
		Landmark,
		ReceiptText
	} from '@lucide/svelte';
	import AppShell from '#lib/components/AppShell.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';

	let { data, form } = $props();
	let latest = $derived(data.bills[0] ?? null);

	const naira = (value: number): string => new Intl.NumberFormat('en-NG', {
		style: 'currency', currency: 'NGN', minimumFractionDigits: 2, maximumFractionDigits: 2
	}).format(value);
	const number = (value: number, digits = 0): string => new Intl.NumberFormat('en-NG', {
		minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, 3)
	}).format(value);
	const date = (value: string | null): string => value
		? new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
		: 'Not stated';
</script>

<svelte:head><title>AEDC bills | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="aedc">
	<PageHeader
		eyebrow="Supplier invoice register"
		title="AEDC bills"
		description="Capture each physical AEDC bill exactly as issued, then check its readings, tariff, VAT and totals without changing the source document."
	/>

	{#if form?.success}
		<div class:review={form.validationStatus === 'review_required'} class="notice success">
			{#if form.validationStatus === 'matched'}<BadgeCheck size={18} />{:else}<CircleAlert size={18} />{/if}
			<span><strong>Bill recorded.</strong> {form.validationStatus === 'matched' ? 'All five arithmetic checks matched.' : 'One or more arithmetic checks need review.'}</span>
		</div>
	{:else if form?.message}
		<div class="notice error"><CircleAlert size={18} /><span>{form.message}</span></div>
	{/if}

	{#if data.error}
		<section class="state">{data.error.message}</section>
	{/if}

	{#if latest}
		<section class="latest-grid" aria-label="Latest AEDC bill summary">
			<article><span><ReceiptText size={19} /></span><div><small>Latest bill</small><strong>{latest.billNumber}</strong><em>{latest.billingCycle}</em></div></article>
			<article><span><Activity size={19} /></span><div><small>Energy billed</small><strong>{number(latest.billedUnitsKwh)} kWh</strong><em>{naira(latest.tariffNgnPerKwh)} per kWh</em></div></article>
			<article><span><Landmark size={19} /></span><div><small>Total amount due</small><strong>{naira(latest.totalAmountDueNgn)}</strong><em>Due {date(latest.dueDate)}</em></div></article>
			<article class:warning={latest.validation.status === 'review_required'}><span>{#if latest.validation.status === 'matched'}<BadgeCheck size={19} />{:else}<CircleAlert size={19} />{/if}</span><div><small>Arithmetic checks</small><strong>{latest.validation.status === 'matched' ? 'Matched' : 'Review required'}</strong><em>{latest.validation.checks.filter((check) => check.matched).length} of {latest.validation.checks.length} checks matched</em></div></article>
		</section>
	{/if}

	<details class="entry" open={data.bills.length === 0}>
		<summary><span><FileText size={19} /></span><div><strong>Record an AEDC bill</strong><small>Use the values printed on the physical invoice. The app will calculate variances after saving.</small></div></summary>
		<form method="POST">
			<fieldset>
				<legend>Bill identity</legend>
				<label>Bill number<input name="billNumber" maxlength="80" required /></label>
				<label>Account number<input name="accountNumber" maxlength="80" required /></label>
				<label>Meter number<input name="meterNumber" maxlength="80" required /></label>
				<label>Billing cycle<input name="billingCycle" maxlength="80" placeholder="e.g. November 2026" required /></label>
				<label>Period start<input type="date" name="billingPeriodStart" required /></label>
				<label>Period end<input type="date" name="billingPeriodEnd" required /></label>
				<label>Due date<input type="date" name="dueDate" /></label>
				<label>Source reference<input name="sourceReference" maxlength="240" placeholder="Invoice file or document reference" required /></label>
			</fieldset>

			<fieldset>
				<legend>Meter reading and tariff</legend>
				<label>Previous actual reading (kWh)<input type="number" name="previousActualReadingKwh" min="0" step="0.001" required /></label>
				<label>Latest actual reading (kWh)<input type="number" name="latestActualReadingKwh" min="0" step="0.001" required /></label>
				<label>Multiplier<input type="number" name="multiplier" min="0.000001" step="0.000001" value="1" required /></label>
				<label>Billed units (kWh)<input type="number" name="billedUnitsKwh" min="0" step="0.001" required /></label>
				<label>Tariff (NGN/kWh)<input type="number" name="tariffNgnPerKwh" min="0.01" step="0.01" value="209.50" required /></label>
				<label>VAT rate (%)<input type="number" name="vatRatePercent" min="0" step="0.001" value="7.5" required /></label>
			</fieldset>

			<fieldset>
				<legend>Bill values</legend>
				<label>Energy charge (NGN)<input type="number" name="energyChargeNgn" min="0" step="0.01" required /></label>
				<label>VAT amount (NGN)<input type="number" name="vatAmountNgn" min="0" step="0.01" required /></label>
				<label>Current bill (NGN)<input type="number" name="currentBillNgn" min="0" step="0.01" required /></label>
				<label>Payment shown (NGN)<input type="number" name="paymentNgn" min="0" step="0.01" value="0" required /></label>
				<label>Net arrears (NGN)<input type="number" name="netArrearsNgn" step="0.01" value="0" required /></label>
				<label>Total amount due (NGN)<input type="number" name="totalAmountDueNgn" step="0.01" required /></label>
				<label class="wide">Notes<textarea name="notes" maxlength="1000" rows="3" placeholder="Optional observation about the source bill"></textarea></label>
			</fieldset>

			<div class="form-footer"><span><Calculator size={17} /> Five checks run automatically after saving.</span><button type="submit">Record and check bill</button></div>
		</form>
	</details>

	<section class="register">
		<div class="section-heading"><div><p>Invoice history</p><h2>AEDC bill register</h2></div><span>{data.bills.length} recorded</span></div>
		{#if data.bills.length === 0}
			<div class="empty"><ReceiptText size={24} /><strong>No AEDC bills recorded yet</strong><span>Use the form above to add the first physical invoice.</span></div>
		{:else}
			<div class="bill-list">
				{#each data.bills as bill (bill.id)}
					<article class:warning={bill.validation.status === 'review_required'}>
						<header><div><small>{bill.billingCycle}</small><h3>Bill {bill.billNumber}</h3><span>{date(bill.billingPeriodStart)} – {date(bill.billingPeriodEnd)}</span></div><strong>{naira(bill.totalAmountDueNgn)}</strong></header>
						<div class="facts"><span><small>Account</small><strong>{bill.accountNumber}</strong></span><span><small>Meter</small><strong>{bill.meterNumber}</strong></span><span><small>Energy</small><strong>{number(bill.billedUnitsKwh)} kWh</strong></span><span><small>Tariff</small><strong>{naira(bill.tariffNgnPerKwh)}/kWh</strong></span><span><small>VAT</small><strong>{naira(bill.vatAmountNgn)}</strong></span></div>
						<div class="check-heading"><span>{#if bill.validation.status === 'matched'}<BadgeCheck size={16} /> All arithmetic checks matched{:else}<CircleAlert size={16} /> Arithmetic review required{/if}</span><small>Source: {bill.sourceReference}</small></div>
						<div class="checks">
							{#each bill.validation.checks as check (check.key)}
								<div class:failed={!check.matched}><span>{check.label}</span><strong>{check.matched ? 'Matched' : `${check.variance > 0 ? '+' : ''}${check.unit === 'NGN' ? naira(check.variance) : `${number(check.variance, 3)} kWh`}`}</strong></div>
							{/each}
						</div>
					</article>
				{/each}
			</div>
		{/if}
	</section>
</AppShell>

<style>
	.notice,.state{display:flex;align-items:center;gap:.65rem;margin-bottom:.75rem;padding:.8rem 1rem;border:1px solid color-mix(in srgb,var(--success) 35%,var(--line));border-radius:.8rem;background:color-mix(in srgb,var(--success) 8%,var(--surface));color:var(--success);font-size:.65rem}.notice.review,.notice.error,.state{border-color:color-mix(in srgb,var(--warning) 40%,var(--line));background:color-mix(in srgb,var(--warning) 9%,var(--surface));color:var(--warning)}.state{color:var(--danger)}
	.latest-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem;margin-bottom:.8rem}.latest-grid article{display:flex;min-width:0;align-items:center;gap:.7rem;padding:.85rem;border:1px solid var(--line);border-radius:.9rem;background:var(--surface);box-shadow:var(--shadow-sm)}.latest-grid article>span{display:grid;width:2.4rem;height:2.4rem;flex:0 0 auto;place-items:center;border-radius:.7rem;background:var(--pale-blue);color:var(--blue)}.latest-grid article.warning>span{background:color-mix(in srgb,var(--warning) 14%,var(--surface));color:var(--warning)}.latest-grid small,.latest-grid strong,.latest-grid em{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.latest-grid small{color:var(--text-muted);font-size:.52rem}.latest-grid strong{margin-top:.15rem;color:var(--navy);font-size:.76rem}.latest-grid em{margin-top:.12rem;color:var(--text-muted);font-size:.49rem;font-style:normal}
	.entry,.register{margin-bottom:.8rem;border:1px solid var(--line);border-radius:1rem;background:var(--surface);box-shadow:var(--shadow-sm)}.entry summary{display:flex;align-items:center;gap:.7rem;padding:1rem;cursor:pointer;list-style:none}.entry summary::-webkit-details-marker{display:none}.entry summary>span{display:grid;width:2.3rem;height:2.3rem;place-items:center;border-radius:.65rem;background:var(--pale-blue);color:var(--blue)}.entry summary strong,.entry summary small{display:block}.entry summary strong{color:var(--navy);font-size:.76rem}.entry summary small{margin-top:.15rem;color:var(--text-muted);font-size:.53rem}.entry form{padding:0 1rem 1rem;border-top:1px solid var(--line-soft)}fieldset{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.65rem;margin:1rem 0 0;padding:0;border:0}legend{grid-column:1/-1;margin-bottom:.15rem;color:var(--steel);font-size:.57rem;font-weight:850;letter-spacing:.06em;text-transform:uppercase}label{display:grid;gap:.28rem;color:var(--text-muted);font-size:.53rem;font-weight:750}input,textarea{width:100%;min-width:0;box-sizing:border-box;padding:.62rem .68rem;border:1px solid var(--line);border-radius:.58rem;background:var(--surface-soft);color:var(--text);font:inherit;font-size:.64rem}input{min-height:2.45rem}textarea{resize:vertical}.wide{grid-column:span 2}.form-footer{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-top:1rem;padding-top:.85rem;border-top:1px solid var(--line-soft)}.form-footer span{display:flex;align-items:center;gap:.4rem;color:var(--text-muted);font-size:.54rem}.form-footer button{min-height:2.55rem;padding:.6rem .9rem;border:0;border-radius:.6rem;background:var(--action);color:#fff;font-size:.62rem;font-weight:850;cursor:pointer}
	.register{padding:1rem}.section-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:.8rem}.section-heading p{margin:0 0 .25rem;color:var(--steel);font-size:.57rem;font-weight:850;letter-spacing:.06em;text-transform:uppercase}.section-heading h2{margin:0;color:var(--navy);font-size:1rem}.section-heading>span{padding:.35rem .55rem;border-radius:999px;background:var(--pale-blue);color:var(--blue);font-size:.54rem;font-weight:800}.empty{display:grid;min-height:10rem;place-items:center;align-content:center;gap:.35rem;border:1px dashed var(--line);border-radius:.8rem;color:var(--text-muted);text-align:center}.empty strong{color:var(--navy);font-size:.72rem}.empty span{font-size:.55rem}.bill-list{display:grid;gap:.7rem}.bill-list article{overflow:hidden;border:1px solid var(--line);border-radius:.82rem;background:var(--surface)}.bill-list article.warning{border-color:color-mix(in srgb,var(--warning) 42%,var(--line))}.bill-list header{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:.8rem;background:var(--surface-soft)}.bill-list header small,.bill-list header span{display:block;color:var(--text-muted);font-size:.5rem}.bill-list h3{margin:.14rem 0;color:var(--navy);font-size:.75rem}.bill-list header>strong{color:var(--navy);font-size:.86rem}.facts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.6rem;padding:.75rem}.facts span{min-width:0}.facts small,.facts strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.facts small{color:var(--text-muted);font-size:.49rem}.facts strong{margin-top:.15rem;color:var(--text);font-size:.6rem}.check-heading{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.6rem .75rem;border-top:1px solid var(--line-soft)}.check-heading span{display:flex;align-items:center;gap:.35rem;color:var(--success);font-size:.55rem;font-weight:800}.warning .check-heading span{color:var(--warning)}.check-heading small{color:var(--text-muted);font-size:.49rem}.checks{display:grid;grid-template-columns:repeat(5,1fr);border-top:1px solid var(--line-soft)}.checks div{padding:.55rem .65rem;border-left:1px solid var(--line-soft)}.checks div:first-child{border-left:0}.checks span,.checks strong{display:block}.checks span{color:var(--text-muted);font-size:.47rem}.checks strong{margin-top:.12rem;color:var(--success);font-size:.53rem}.checks .failed strong{color:var(--warning)}
	@media(max-width:1200px){.latest-grid{grid-template-columns:repeat(2,1fr)}fieldset{grid-template-columns:repeat(2,1fr)}.checks{grid-template-columns:repeat(2,1fr)}.checks div{border-top:1px solid var(--line-soft)}}
	@media(max-width:650px){.latest-grid{grid-template-columns:1fr}fieldset{grid-template-columns:1fr}.wide{grid-column:auto}.form-footer,.check-heading,.bill-list header{align-items:stretch;flex-direction:column}.form-footer button{width:100%}.facts{grid-template-columns:repeat(2,1fr)}.checks{grid-template-columns:1fr}.checks div{border-left:0}.bill-list header>strong{font-size:.8rem}.entry summary{align-items:flex-start}}
</style>
