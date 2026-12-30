<script lang="ts">
	import {
		Activity,
		BadgeCheck,
		CircleAlert,
		Landmark,
		ReceiptText
	} from '@lucide/svelte';
	import { enhance } from '$app/forms';
	import { currency,documentLink } from '#lib/financial.js';
	import type { AedcBillInput, AedcBill } from '#lib/types.js';
	import AppShell from '#lib/components/AppShell.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';

	let { data, form } = $props();
	let latest = $derived<AedcBill | null>(data.bills[0] ?? null);

	let reading = $state(false);
	let uploadError = $state('');
	function checkUpload(input: HTMLInputElement) {
		const file = input.files?.[0];
		uploadError = file && file.size > 5 * 1024 * 1024
			? 'This file is larger than 5 MB. Choose a smaller PDF, JPEG or PNG.'
			: '';
	}
	let manual = $state(false);
	let editing = $state<AedcBill>();
	let draft = $derived(editing ? undefined : form?.draft);
	let failedCorrection = $derived((form as {correction?:AedcBillInput['correction']} | null)?.correction);
	let correction = $derived(editing ?? failedCorrection);
	let values = $derived<Partial<AedcBillInput>>(draft?.bill ?? editing ?? {
		accountNumber:latest?.accountNumber,meterNumber:latest?.meterNumber,multiplier:latest?.multiplier ?? 1,
		tariffNgnPerKwh:latest?.tariffNgnPerKwh ?? 209.5,vatRatePercent:latest?.vatRatePercent ?? 7.5,
		billingPeriodStart:latest?.billingPeriodEnd,previousActualReadingKwh:latest?.latestActualReadingKwh,
		paymentNgn:0,netArrearsNgn:0
	});
	const status = (id:string) => data.register?.bills.find(row=>row.id===id);
	const fields: {name:keyof AedcBillInput;label:string;type?:string;step?:string;optional?:boolean}[] = [
		{name:'billNumber',label:'Bill number'}, {name:'billingCycle',label:'Billing cycle'},
		{name:'billingPeriodStart',label:'Period start',type:'date'}, {name:'billingPeriodEnd',label:'Period end',type:'date'},
		{name:'billedUnitsKwh',label:'Billed units (kWh)',step:'0.001'}, {name:'currentBillNgn',label:'Current bill (₦)',step:'0.01'},
		{name:'netArrearsNgn',label:'Balance brought forward (₦)',step:'0.01'}, {name:'totalAmountDueNgn',label:'Amount due (₦)',step:'0.01'},
		{name:'accountNumber',label:'Account number'}, {name:'meterNumber',label:'Meter number'},
		{name:'dueDate',label:'Due date',type:'date',optional:true}, {name:'sourceReference',label:'Source reference'},
		{name:'previousActualReadingKwh',label:'Previous reading (kWh)',step:'0.001'}, {name:'latestActualReadingKwh',label:'Latest reading (kWh)',step:'0.001'},
		{name:'multiplier',label:'Multiplier',step:'0.000001'}, {name:'tariffNgnPerKwh',label:'Tariff (₦/kWh)',step:'0.01'},
		{name:'vatRatePercent',label:'VAT (%)',step:'0.001'}, {name:'energyChargeNgn',label:'Energy charge (₦)',step:'0.01'},
		{name:'vatAmountNgn',label:'VAT amount (₦)',step:'0.01'}, {name:'paymentNgn',label:'Payment shown on bill (₦)',step:'0.01'}
	];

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



{#snippet inputField(field:typeof fields[number])}
	<label>{field.label}
		<input readonly={Boolean(correction && field.name==='accountNumber')} name={field.name} type={field.type ?? (field.step?'number':'text')} step={field.step}
			value={values[field.name] ?? ''} required={!field.optional} oninvalid={event=>{
				const details=event.currentTarget.closest('details');
				if(details) details.open=true;
			}}/>
	</label>
{/snippet}

<AppShell active="aedc">
	<PageHeader
		eyebrow="Supplier invoice register"
		title="AEDC bills"
		description="Keep the original postpaid invoice and track payments against it."
	/>

	{#if form?.success}
		<div class:review={form.validationStatus === 'review_required'} class="notice success">
			{#if form.validationStatus === 'matched'}<BadgeCheck size={18} />{:else}<CircleAlert size={18} />{/if}
			<span><strong>{form.corrected?'Bill corrected.':'Bill recorded.'}</strong> {form.validationStatus === 'matched' ? 'All five arithmetic checks matched.' : 'One or more arithmetic checks need review.'}</span>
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

	<section class="entry" id="entry">
		<form method="POST" enctype="multipart/form-data" use:enhance={({cancel})=>{
			if (uploadError) {
				cancel();
				return;
			}
			reading=true;editing=undefined;manual=false;
			return async ({result,update})=>{
				reading=false;
				if (result.type==='error' && result.status===413) {
					uploadError='The server rejected this upload because of its size. Choose a smaller file and try again.';
					return;
				}
				await update();
			};
		}}>
			<div class="form-footer">
				<label>Upload AEDC bill · PDF, JPEG or PNG up to 5 MB<input type="file" name="file" required accept="image/png,image/jpeg,application/pdf" onchange={event=>checkUpload(event.currentTarget)}/></label>
				<button name="upload" value="yes" disabled={reading || Boolean(uploadError)}>{reading?'Reading invoice…':'Read bill'}</button>
				{#if !draft && !editing}<button type="button" onclick={()=>manual=!manual}>{manual?'Hide form':'Enter manually'}</button>{/if}
				<a href="/financial-reconciliation">Payments & reconciliation</a>
			</div>
			{#if uploadError}<p class="notice error" role="alert">{uploadError}</p>{/if}
		</form>
		{#if draft || manual || editing}
			{#key values}
			<form method="POST" use:enhance={()=>async({result,update})=>{
				if(result.type==='success'){editing=undefined;manual=false;}
				await update();
			}}>
				<input type="hidden" name="documentId" value={draft?.id ?? ''}/>
				<div class="form-footer">
					<strong>{correction?'Correct invoice':draft?.id?'Review invoice':'Manual entry'}</strong>
					{#if correction}
						<input type="hidden" name="correctionId" value={correction.id}/>
						<input type="hidden" name="updatedAt" value={correction.updatedAt}/>
						<label>Reason for correction<input name="reason" required minlength="3" maxlength="500" value={failedCorrection?.reason ?? ''}/></label>
						<a href="/aedc-bills" data-sveltekit-reload>Cancel</a>
					{/if}
					{#if draft?.id}<a href={documentLink(draft.id)}>Download original</a>{/if}
					{#if draft && !draft.complete}<span>Check missing or unclear values in Edit details.</span>{/if}
				</div>
				{#if draft && 'checks' in draft && draft.checks?.some(check=>!check.matched)}
					<div class="notice review">Check these figures against the original before saving.
						{draft.checks.filter(check=>!check.matched).map(check=>check.label).join(', ')}
					</div>
				{/if}
				<fieldset>
					{#each fields.slice(0,8) as field}
						{@render inputField(field)}
					{/each}
				</fieldset>
				<details open={!draft?.complete || Boolean('checks' in draft && draft.checks?.some(check=>!check.matched))}>
					<summary>Edit details</summary>
					<fieldset>
						{#each fields.slice(8) as field}
							{@render inputField(field)}
						{/each}
						<label class="wide">Notes<textarea name="notes" maxlength="1000" rows="2" value={values.notes ?? ''}></textarea></label>
					</fieldset>
				</details>
				{#if draft?.id}
					<details open={draft.history.length<12 || draft.history.some(row=>!row.date || row.amountKobo===null)}>
						<summary>Printed history · {draft.history.length} entries</summary>
						<p>Check the dates and amounts against the original. These entries are for reference. Confirm payments in Financial reconciliation.</p>
						{#each ['bill','payment'] as kind,index}
							<fieldset>
								<legend>{kind==='bill'?'Bills':'Payments'}</legend>
								{#each Array(6) as _,i}
									{@const row=draft.history.filter(item=>item.kind===kind)[i]}
									{@const n=index*6+i}
									<label>Date<input type="date" name={'history-date-'+n} value={row?.date ?? ''}/></label>
									<label>Amount (₦)<input type="number" step="0.01" min="0" name={'history-amount-'+n} value={row?.amountKobo!=null?row.amountKobo/100:''}/></label>
								{/each}
							</fieldset>
						{/each}
					</details>
				{/if}
				<div class="form-footer"><span>Confirm the printed figures before saving.</span><button type="submit">{correction?'Save correction':'Save invoice'}</button></div>
			</form>
			{/key}
		{/if}
	</section>



	<section class="register">
		<div class="section-heading"><div><p>Invoice history</p><h2>AEDC bill register</h2></div>{#if data.selectedBill}<a href="/aedc-bills">View all bills</a>{:else}<span>{data.bills.length} recorded</span>{/if}</div>
		{#if data.bills.length === 0}
			<div class="empty"><ReceiptText size={24} /><strong>{data.selectedBill ? "Bill unavailable" : "No AEDC bills recorded yet"}</strong>{#if !data.selectedBill}<span>Upload the first invoice above.</span>{/if}</div>
		{:else}
			<div class="bill-list">
				{#each data.bills as bill (bill.id)}
					{@const payment = status(bill.id)}
					<article id={bill.id} class:warning={bill.validation.status === 'review_required'}>
						<header><div><small>{bill.billingCycle}</small><h3>Bill {bill.billNumber}</h3><span>{date(bill.billingPeriodStart)} – {date(bill.billingPeriodEnd)}</span></div><strong>{naira(bill.totalAmountDueNgn)}</strong></header>
						<div class="facts"><span><small>Account</small><strong>{bill.accountNumber}</strong></span><span><small>Meter</small><strong>{bill.meterNumber}</strong></span><span><small>Energy</small><strong>{number(bill.billedUnitsKwh)} kWh</strong></span><span><small>Tariff</small><strong>{naira(bill.tariffNgnPerKwh)}/kWh</strong></span><span><small>VAT</small><strong>{naira(bill.vatAmountNgn)}</strong></span></div>
						<div class="check-heading">
							<span>{(payment?.paid ?? 0)>=Math.round(bill.totalAmountDueNgn*100) ? 'Paid' : payment?.paid?'Partly paid':'Unpaid'} · {currency(payment?.paid ?? 0)} confirmed
								{#if payment?.pending} · {currency(payment.pending)} pending{/if}
							</span>
							{#if payment?.document}<a href={documentLink(payment.document)}>Original bill</a>{/if}
							{#if !payment?.pending && !payment?.paid && data.register}
								<button type="button" onclick={()=>{editing=bill;manual=false;document.getElementById('entry')?.scrollIntoView();}}>Correct bill</button>
							{/if}
							{#if (payment?.paid ?? 0)+(payment?.pending ?? 0)<Math.round(bill.totalAmountDueNgn*100)}
								<a href={'/financial-reconciliation?from='+bill.billingPeriodEnd+'&bill='+bill.id+'#payment'}>Record payment</a>
							{/if}
						</div>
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
	{#if data.register?.history.length && !data.selectedBill}
		<details class="register"><summary>Printed account history · {data.register.history.length} entries</summary>
			{#each data.register.history as row}
				<div class="check-heading"><span>{row.date} · {row.kind==='bill'?'Bill':'Payment'} · {row.account}</span>
					<a href={'#'+row.bill}>{currency(row.amount)}</a></div>
			{/each}
		</details>
	{/if}
</AppShell>

<style>
	.entry .form-footer{flex-wrap:wrap;align-items:end;justify-content:flex-start;border:0}
	.entry summary{padding:.8rem 0;color:var(--blue);font-weight:650}
	.entry details{margin-top:.7rem;border-top:1px solid var(--line)}
	.entry p,.entry a,.register a{font-size:var(--type-small)}
	.check-heading button{border:0;background:none;cursor:pointer;color:var(--blue);font:inherit;text-decoration:underline}
	.entry input:invalid:not([type=file]){border-color:var(--warning)}
	.entry button:disabled{opacity:.6}
	.register summary{cursor:pointer;font-weight:650}

	.notice,.state{display:flex;align-items:center;gap:.65rem;margin-bottom:.75rem;padding:.8rem 1rem;border:1px solid color-mix(in srgb,var(--success) 35%,var(--line));border-radius:.8rem;background:color-mix(in srgb,var(--success) 8%,var(--surface));color:var(--success);font-size: var(--type-meta)}.notice.review,.notice.error,.state{border-color:color-mix(in srgb,var(--warning) 40%,var(--line));background:color-mix(in srgb,var(--warning) 9%,var(--surface));color:var(--warning)}.state{color:var(--danger)}
	.latest-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem;margin-bottom:.8rem}.latest-grid article{display:flex;min-width:0;align-items:center;gap:.7rem;padding:.85rem;border:1px solid var(--line);border-radius:.9rem;background:var(--surface);box-shadow:var(--shadow-sm)}.latest-grid article>span{display:grid;width:2.4rem;height:2.4rem;flex:0 0 auto;place-items:center;border-radius:.7rem;background:var(--pale-blue);color:var(--blue)}.latest-grid article.warning>span{background:color-mix(in srgb,var(--warning) 14%,var(--surface));color:var(--warning)}.latest-grid small,.latest-grid strong,.latest-grid em{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.latest-grid small{color:var(--text-muted);font-size: var(--type-meta)}.latest-grid strong{margin-top:.15rem;color:var(--navy);font-size: var(--type-small)}.latest-grid em{margin-top:.12rem;color:var(--text-muted);font-size: var(--type-meta);font-style:normal}
	.entry,.register{margin-bottom:.8rem;border:1px solid var(--line);border-radius:1rem;background:var(--surface);box-shadow:var(--shadow-sm)}.entry summary{display:flex;align-items:center;gap:.7rem;padding:1rem;cursor:pointer;list-style:none}.entry summary::-webkit-details-marker{display:none}.entry form{padding:0 1rem 1rem;border-top:1px solid var(--line-soft)}fieldset{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.65rem;margin:1rem 0 0;padding:0;border:0}legend{grid-column:1/-1;margin-bottom:.15rem;color:var(--steel);font-size: var(--type-meta);font-weight:850;letter-spacing:.06em;text-transform:uppercase}label{display:grid;gap:.28rem;color:var(--text-muted);font-size: var(--type-meta);font-weight:750}input,textarea{width:100%;min-width:0;box-sizing:border-box;padding:.62rem .68rem;border:1px solid var(--line);border-radius:.58rem;background:var(--surface-soft);color:var(--text);font:inherit;font-size: var(--type-meta)}input{min-height:2.45rem}textarea{resize:vertical}.wide{grid-column:span 2}.form-footer{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-top:1rem;padding-top:.85rem;border-top:1px solid var(--line-soft)}.form-footer span{display:flex;align-items:center;gap:.4rem;color:var(--text-muted);font-size: var(--type-meta)}.form-footer button{min-height:2.55rem;padding:.6rem .9rem;border:0;border-radius:.6rem;background:var(--action);color:#fff;font-size: var(--type-meta);font-weight:850;cursor:pointer}
	.register{padding:1rem}.section-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:.8rem}.section-heading p{margin:0 0 .25rem;color:var(--steel);font-size: var(--type-meta);font-weight:850;letter-spacing:.06em;text-transform:uppercase}.section-heading h2{margin:0;color:var(--navy);font-size:1rem}.section-heading>span{padding:.35rem .55rem;border-radius:999px;background:var(--pale-blue);color:var(--blue);font-size: var(--type-meta);font-weight:800}.empty{display:grid;min-height:10rem;place-items:center;align-content:center;gap:.35rem;border:1px dashed var(--line);border-radius:.8rem;color:var(--text-muted);text-align:center}.empty strong{color:var(--navy);font-size: var(--type-small)}.empty span{font-size: var(--type-meta)}.bill-list{display:grid;gap:.7rem}.bill-list article{overflow:hidden;border:1px solid var(--line);border-radius:.82rem;background:var(--surface)}.bill-list article.warning{border-color:color-mix(in srgb,var(--warning) 42%,var(--line))}.bill-list header{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:.8rem;background:var(--surface-soft)}.bill-list header small,.bill-list header span{display:block;color:var(--text-muted);font-size: var(--type-meta)}.bill-list h3{margin:.14rem 0;color:var(--navy);font-size: var(--type-small)}.bill-list header>strong{color:var(--navy);font-size: var(--type-body)}.facts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.6rem;padding:.75rem}.facts span{min-width:0}.facts small,.facts strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.facts small{color:var(--text-muted);font-size: var(--type-meta)}.facts strong{margin-top:.15rem;color:var(--text);font-size: var(--type-meta)}.check-heading{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.6rem .75rem;border-top:1px solid var(--line-soft)}.check-heading span{display:flex;align-items:center;gap:.35rem;color:var(--success);font-size: var(--type-meta);font-weight:800}.warning .check-heading span{color:var(--warning)}.check-heading small{color:var(--text-muted);font-size: var(--type-meta)}.checks{display:grid;grid-template-columns:repeat(5,1fr);border-top:1px solid var(--line-soft)}.checks div{padding:.55rem .65rem;border-left:1px solid var(--line-soft)}.checks div:first-child{border-left:0}.checks span,.checks strong{display:block}.checks span{color:var(--text-muted);font-size: var(--type-meta)}.checks strong{margin-top:.12rem;color:var(--success);font-size: var(--type-meta)}.checks .failed strong{color:var(--warning)}
	@media(max-width:1200px){.latest-grid{grid-template-columns:repeat(2,1fr)}fieldset{grid-template-columns:repeat(2,1fr)}.checks{grid-template-columns:repeat(2,1fr)}.checks div{border-top:1px solid var(--line-soft)}}
	@media(max-width:650px){.latest-grid{grid-template-columns:1fr}fieldset{grid-template-columns:1fr}.wide{grid-column:auto}.form-footer,.check-heading,.bill-list header{align-items:stretch;flex-direction:column}.form-footer button{width:100%}.facts{grid-template-columns:repeat(2,1fr)}.checks{grid-template-columns:1fr}.checks div{border-left:0}.bill-list header>strong{font-size: var(--type-small)}.entry summary{align-items:flex-start}}
</style>
