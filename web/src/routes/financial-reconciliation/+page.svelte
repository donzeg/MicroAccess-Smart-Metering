<script lang="ts">
  import AppShell from '#lib/components/AppShell.svelte';
  import PageHeader from '#lib/components/PageHeader.svelte';
  import { currency, documentLink, period } from '#lib/financial.js';
  import { page } from '$app/state';
  import { enhance } from '$app/forms';
  import { Download,ArrowRight,Landmark,ReceiptText } from '@lucide/svelte';

  let {data,form}=$props();
  let report=$derived(data.report);
  let selected=$derived(page.url.searchParams.get('bill'));
  let saving=$state(false);
  let openBills=$derived(report?.bills.filter(b=>b.total>b.paid+b.pending) ?? []);
  let pending=$derived(report?.payments.filter(p=>!p.reviewer) ?? []);
  let unmatched=$derived(report?.credits.filter(c=>c.kind==='Unmatched') ?? []);
  let outstanding=$derived(report?.outstandingOrders.filter(o=>o.date>=data.from) ?? []);
  const link=(quarter:boolean)=>'?'+new URLSearchParams(period(data.to,quarter));
  const send=()=>{
    saving=true;
    return async ({update}:{update:()=>Promise<void>})=>{saving=false;await update();};
  };
  const date=(day:string)=>new Date(day+'T00:00:00Z').toLocaleDateString('en-GB',{dateStyle:'medium',timeZone:'UTC'});
</script>

<svelte:head><title>Financial reconciliation | MicroAccess Smart Metering</title></svelte:head>

{#snippet correction(kind:string,fields:Record<string,string>,label:string)}
  <details class="correction">
    <summary>{label}</summary>
    <form method="POST" use:enhance={send}>
      <input type="hidden" name="kind" value={kind}/>
      {#each Object.entries(fields) as [name,value]}<input type="hidden" {name} {value}/>{/each}
      <label>Reason<input name="reason" minlength="3" maxlength="500" required/></label>
      <button disabled={saving}>{label}</button>
    </form>
  </details>
{/snippet}

<AppShell active="financial" portalOnly>
  <PageHeader eyebrow="Finance" title="Financial reconciliation" description="Customer receipts and AEDC payments by bank date. Invoice charges follow the billing period end.">
    {#snippet actions()}
      {#if report}<a class="download" href={'/financial-reconciliation/export?'+data.query} data-sveltekit-reload><Download size={17}/> Export CSV</a>{/if}
    {/snippet}
  </PageHeader>
  <form class="panel filters" method="GET">
    <nav aria-label="Reporting period">
      <a href={link(false)}>Month</a><a href={link(true)}>Quarter</a>
    </nav>
    <label>From<input type="date" name="from" value={data.from} max={data.today} required/></label>
    <label>To<input type="date" name="to" value={data.to} max={data.today} required/></label>
    <button>Apply dates</button>
    <a href={'/prepaid-purchases?view=finance&date='+data.to}>Bank reconciliation <ArrowRight size={16}/></a>
  </form>
  {#if form?.message || data.error}<p class="notice warning" role="alert">{form?.message ?? data.error?.message}</p>
  {:else if form?.success}<p class="notice" role="status">{form.success}</p>{/if}
  {#if report}
    {@const totals=report.totals}
    {@const editable=!report.closed}
    <section class="overview" aria-label="Cash movements">
      <article><span>Customer receipts</span><strong>{currency(totals.receipts)}</strong><small>Less {currency(totals.returned)} in refunds</small><a href="#receipts">View receipts</a></article>
      <article><span>Net receipts</span><strong>{currency(totals.net)}</strong><small>After bank refunds</small><a href="#receipts">View refunds</a></article>
      <article><span>AEDC paid</span><strong>{currency(totals.paid)}</strong><small>Confirmed bank debits</small><a href="#payments">View payments</a></article>
      <article class="balance"><span>Balance after AEDC</span><strong>{currency(totals.balance)}</strong><small>Net receipts less AEDC payments</small><a href="#payments">View deductions</a></article>
    </section>
    <div class="panel strip">
      <div><span>Energy billed</span><strong>{totals.units.toLocaleString('en-NG',{maximumFractionDigits:3})} kWh</strong></div>
      <div><span>Current charges</span><strong>{currency(totals.billed)}</strong></div>
      <div><span>Outstanding at {date(data.to)}</span><strong>{currency(totals.outstanding)}</strong></div>
      <a href="#bills">View invoices <ArrowRight size={16}/></a>
    </div>
    <section class="panel">
      <header><h2>Period review</h2>
        {#if report.closed}<span>Closed by {report.closed.actor}</span>
        {:else if report.issues}<span class="warning">{report.issues} items to review</span>
        {:else}<span>Ready for review</span>{/if}
      </header>
      {#if report.closed}
        {#if report.approve}{@render correction('reopen',{period:report.closed.id},'Reopen period')}{/if}
      {:else}
        {#each report.periods as closed}
          <p><a href={'?from='+closed.start+'&to='+closed.end}>Closed period {date(closed.start)} – {date(closed.end)}</a></p>
        {/each}
        {#if report.missing.length}
          <details><summary>{report.missing.length} days without verified statement coverage</summary>
            <p>{report.missing.join(', ')}</p>
            {#if report.record && data.to<data.today && !report.periods.length}
              <form method="POST" use:enhance={send}>
                <input type="hidden" name="kind" value="statement"/>
                <input type="hidden" name="from" value={data.from}/><input type="hidden" name="to" value={data.to}/>
                <label>Statement reference<input name="reference" minlength="3" required/></label>
                <label class="check"><input type="checkbox" required/>I checked every day in this period, including days with no transactions.</label>
                <button disabled={saving}>Verify coverage</button>
              </form>
            {/if}
          </details>
        {/if}
        <p><a href="#unmatched">{unmatched.length+report.debits.length} unmatched bank entries</a> · <a href="#payments">{pending.length} pending AEDC payments</a> · <a href="#unmatched">{outstanding.length} purchases awaiting a deposit</a></p>
        {#if report.approve && !report.issues && !report.periods.length && data.to<data.today}
          <form method="POST" use:enhance={send}>
            <input type="hidden" name="kind" value="close"/><input type="hidden" name="from" value={data.from}/><input type="hidden" name="to" value={data.to}/>
            <button disabled={saving}>Close period</button>
          </form>
        {/if}
      {/if}
    </section>
    <section class="panel" id="bills">
      <header><h2><ReceiptText size={19}/> AEDC invoices</h2>
        {#if page.data.shellUser?.access.owner}<a href="/aedc-bills">Upload invoice</a>{/if}
        {#if report.record && editable && openBills.length}<a href="#payment">Record payment</a>{/if}
      </header>
      <div class="table"><table><thead><tr><th>Bill</th><th>Period</th><th>Usage</th><th>Charge</th><th>Amount due</th><th>Paid</th><th>Status</th></tr></thead>
        <tbody>{#each report.bills.filter(b=>b.in_period || b.outstanding || b.pending) as bill}
          <tr><td>{bill.number}<small>{bill.account}</small>{#if bill.document}<a href={documentLink(bill.document)}>Original</a>{/if}</td>
            <td>{bill.cycle}<small>{bill.start} – {bill.end}</small></td><td>{bill.units.toLocaleString()} kWh</td>
            <td>{currency(bill.charge)}</td><td>{currency(bill.total)}<small>Due {bill.due ?? 'date unavailable'}</small></td>
            <td>{currency(bill.paid)}{#if bill.pending}<small>{currency(bill.pending)} pending</small>{/if}</td>
            <td>{bill.paid>=bill.total?'Paid':bill.paid?'Partly paid':'Unpaid'}{#if bill.outstanding}<small>{currency(bill.outstanding)} outstanding</small>{/if}</td>
          </tr>
        {:else}<tr><td colspan="7">No invoices for this period.</td></tr>{/each}</tbody>
      </table></div>
      <small>Outstanding uses the latest statement per AEDC account, including its carried balance.</small>
    </section>
    {#if editable && report.record && openBills.length}
      <details class="panel" id="payment" open={Boolean(selected)}>
        <summary>Record an AEDC payment</summary>
        <form method="POST" enctype="multipart/form-data" use:enhance={send}>
          <input type="hidden" name="kind" value="payment"/>
          <label>Payment date<input type="date" name="date" min={data.from} max={data.to} value={data.to} required/></label>
          <label>Bank reference<input name="reference" required maxlength="120"/></label>
          <label>Proof of payment<input type="file" name="proof" accept="application/pdf,image/jpeg,image/png" required/></label>
          <fieldset>
            <legend>Allocate the transfer across bills</legend>
            {#each openBills as bill}
              {@const remaining=(bill.total-bill.pending-bill.paid)/100}
              <label>{bill.number} · {bill.cycle} · {currency(remaining*100)} available
                <input name={'bill-'+bill.id} type="number" step="0.01" min="0.01" max={remaining} value={selected===bill.id?remaining:''}/>
              </label>
            {/each}
          </fieldset>
          <button disabled={saving}>Save for confirmation</button>
        </form>
      </details>
    {/if}
    <section class="panel" id="payments">
      <header><h2>AEDC payments</h2></header>
      {#each report.payments.filter(p=>p.date>=data.from || !p.reviewer) as payment}
        {@const match=report.debits.find(d=>d.date===payment.date && d.reference===payment.reference && d.amount===payment.amount)}
        <div class="line">
          <div><strong>{payment.reference} · {currency(payment.amount)}</strong>
            <small>{date(payment.date)} · {payment.allocations.map(a=>a.bill+' '+currency(a.amount)).join(', ')}</small>
            <a href={documentLink(payment.proof)}>Payment proof</a>
          </div>
          <span>{payment.reviewer?'Confirmed by '+payment.reviewer:'Pending bank match'}</span>
          {#if editable && report.approve}
            {#if !payment.reviewer && match}
              <form method="POST" use:enhance={send}>
                <input type="hidden" name="kind" value="confirm"/><input type="hidden" name="debit" value={match.id}/>
                <input type="hidden" name="payment" value={payment.id}/>
                <button disabled={saving}>Confirm debit · {match.beneficiary}</button>
              </form>
            {/if}
            {@render correction('void',{payment:payment.id},'Void payment')}
          {/if}
        </div>
      {:else}<p>No AEDC payments in this period.</p>{/each}
    </section>
    <section class="panel" id="receipts">
      <header><h2><Landmark size={19}/> Customer receipts & refunds</h2></header>
      {#each report.credits.filter(c=>c.kind!=='Unmatched') as credit}
        <div class="line">
          <div><strong>{credit.kind} · {credit.reference}</strong><small>{date(credit.date)} · {credit.orders?.join(', ')}</small></div>
          <strong>{currency(credit.amount)}</strong>
          {#if credit.kind==='Paystack'}
            <small>Fee {currency(credit.fee ?? 0)}</small>
            {#if report.approve && editable}{@render correction('undoPayout',{deposit:credit.id},'Undo match')}{/if}
          {/if}
        </div>
      {/each}
      {#each report.refunds as refund}
        <div class="line"><div>Refund · {refund.reference}<small>{date(refund.date)} · {refund.purchase}</small></div><strong>−{currency(refund.amount)}</strong></div>
      {/each}
      {#if !report.refunds.length && report.credits.length===unmatched.length}<p>No matched receipts or recorded bank refunds.</p>{/if}
    </section>
    <section class="panel" id="unmatched">
      <header><h2>Unmatched bank entries</h2></header>
      {#each unmatched as credit}
        <div class="line">
          <div><strong>{credit.reference} · {currency(credit.amount)}</strong><small>{date(credit.date)} · {credit.payer}</small></div>
          {#if editable && report.approve}
            <details><summary>Match Paystack payout</summary>
              <form method="POST" use:enhance={send}>
                <input type="hidden" name="kind" value="payout"/><input type="hidden" name="deposit" value={credit.id}/>
                <label>Payout fee (₦)<input name="fee" type="number" min="0" step="0.01" value="0" required/></label>
                <fieldset><legend>Paid orders</legend>
                  {#each report.outstandingOrders.filter(o=>o.method==='paystack' && o.date<=credit.date) as order}
                    <label class="check"><input type="checkbox" name="order" value={order.id}/>{order.reference} · {currency(order.amount)}</label>
                  {:else}<p>No eligible orders.</p>{/each}
                </fieldset>
                <button disabled={saving}>Match payout</button>
              </form>
            </details>
            {@render correction('exclude',{bank:credit.id,direction:'credit'},'Exclude unrelated deposit')}
          {/if}
        </div>
      {/each}
      {#each report.debits as debit}
        <div class="line">
          <div><strong>{debit.reference} · {currency(debit.amount)}</strong><small>{date(debit.date)} · {debit.beneficiary}</small></div>
          {#if editable && report.approve}{@render correction('exclude',{bank:debit.id,direction:'debit'},'Exclude unrelated debit')}{/if}
        </div>
      {/each}
      {#if !unmatched.length && !report.debits.length}<p>No unmatched bank entries.</p>{/if}
      <h2>Purchases awaiting a deposit</h2>
      {#each outstanding as order}
        <div class="line"><a href={'/prepaid-purchases?id='+order.id}>{order.reference}</a><span>{date(order.date)} · {order.method==='paystack'?'Paystack':'Transfer'}</span><strong>{currency(order.amount)}</strong></div>
      {:else}<p>No purchases awaiting a deposit in this period.</p>{/each}
      {#each report.excluded as entry}
        <div class="line"><span>Excluded · {entry.reference} · {entry.reason}</span>
          {#if editable && report.approve}{@render correction('restore',{bank:entry.bank_id,direction:entry.direction},'Restore')}{/if}
        </div>
      {/each}
    </section>
    <details class="panel"><summary>Recent changes</summary>
      {#each report.changes as change}
        <div class="line"><span>{change.action.split('.')[1]} · {change.actor}</span><small>{new Date(change.created_at).toLocaleString('en-GB',{timeZone:'Africa/Lagos'})} WAT</small>
          <span>{change.detail.reason ?? change.detail.reference ?? change.target}</span></div>
      {:else}<p>No changes recorded.</p>{/each}
    </details>
  {/if}
</AppShell>

<style>
  .panel,.overview article{background:var(--surface);border:1px solid var(--line);border-radius:.9rem;padding:1rem;margin-bottom:.85rem;min-width:0}
  .overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.8rem}
  .overview strong,.strip strong{display:block;font-size:1.25rem;letter-spacing:-.03em;color:var(--navy);margin:.35rem 0;overflow-wrap:anywhere}
  .balance{background:var(--pale-blue)!important;border-color:var(--blue)!important}
  .balance strong{color:var(--blue)}
  small,span,p{font-size:var(--type-small);color:var(--text-muted)}
  small{display:block;line-height:1.6}
  h2{display:flex;align-items:center;gap:.45rem;font-size:1rem;color:var(--navy);margin:.4rem 0}
  a,summary{color:var(--blue);font-weight:650;font-size:var(--type-small);cursor:pointer}
  a{display:inline-flex;align-items:center;gap:.3rem}
  .download{padding:.7rem 1rem;background:var(--action);color:white;border-radius:.65rem;text-decoration:none}
  .filters,.strip,header,.line,form,nav{display:flex;align-items:center;flex-wrap:wrap;gap:.85rem}
  .filters,form{align-items:end}
  .filters>a,.strip>a{margin-left:auto}
  .strip,header,.line{justify-content:space-between}
  .line{padding:.8rem 0;border-top:1px solid var(--line-soft);overflow-wrap:anywhere}
  .line>div{min-width:0;flex:1 1 14rem}
  .line strong{font-size:var(--type-small)}
  .notice{padding:.7rem 1rem;border-radius:.65rem;background:var(--surface);color:var(--success)}
  .warning{color:var(--warning)}
  label{display:grid;gap:.35rem;color:var(--text-muted);font-size:var(--type-small);font-weight:600}
  input,button{border-radius:.6rem;min-height:2.5rem;box-sizing:border-box;padding:.55rem .75rem;font:inherit;font-size:var(--type-small)}
  input{border:1px solid var(--line);color:var(--text);background:var(--surface-soft);max-width:100%;min-width:0}
  button{background:var(--action);border:0;color:white;font-weight:700;cursor:pointer}
  button:disabled{opacity:.6}
  details form{margin-top:.8rem}
  fieldset{display:flex;gap:.75rem;flex-wrap:wrap;width:100%;min-width:0;border:1px solid var(--line);border-radius:.65rem}
  legend{font-weight:600;font-size:var(--type-small)}
  .check{display:flex;align-items:center;gap:.4rem}
  .table{overflow-x:auto;margin:.7rem 0}
  table{border-collapse:collapse;width:100%;font-size:var(--type-small)}
  th,td{padding:.7rem;text-align:left;white-space:nowrap;border-top:1px solid var(--line-soft)}
  th{color:var(--text-muted);background:var(--surface-soft)}
  .correction summary{color:var(--text-muted)}
  @media(max-width:1150px){.overview{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:570px){.overview{grid-template-columns:1fr}.filters label,.filters input,form label{width:100%}.filters>a,.strip>a{margin:0}.strip{align-items:start;flex-direction:column}.line{align-items:start}.line>div{flex-basis:100%}}
</style>
