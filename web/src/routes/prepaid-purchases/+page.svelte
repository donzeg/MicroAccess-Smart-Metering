<script lang="ts">
  import AppShell from '#lib/components/AppShell.svelte';
  import CollectionsLedger from '#lib/components/CollectionsLedger.svelte';
  import PageHeader from '#lib/components/PageHeader.svelte';
  import PortalOperations from '#lib/components/PortalOperations.svelte';
  import StatusPill from '#lib/components/StatusPill.svelte';
  import { collectionsQuery } from '#lib/collections.js';
  import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  const labels: Record<string,string> = { purchases: 'Purchase register', collections: 'Collections ledger', review: 'Payment review', finance: 'Bank reconciliation',
    meters: 'Meter assignments', staff: 'Staff access', audit: 'Audit history',
    alerts: 'Alerts', refunds: 'Refunds and reversals' };
  const actionFor = (action: string) => '?/' + action + '&view=' + data.view + (data.focused ? '&id=' + data.focused : '');
  const states = {
    awaiting_payment: { label: 'Awaiting payment', tone: 'info' },
    payment_reported: { label: 'Awaiting confirmation', tone: 'warning' },
    payment_closed: { label: 'Payment closed', tone: 'info' },
    payment_review: { label: 'Payment needs review', tone: 'warning' },
    paid: { label: 'Payment confirmed · Credit pending', tone: 'warning' },
    posting: { label: 'Credit pending', tone: 'warning' },
    credit_review: { label: 'Credit under review', tone: 'warning' },
    credited: { label: 'Credit confirmed', tone: 'success' },
    refund_hold: { label: 'Refund under review', tone: 'warning' }
  } as const;
  const reasons: Record<string, string> = {
    payment_details_mismatch: 'The verified payment details differ from the order.',
    ledger_details_mismatch: 'The provider ledger entry needs reconciliation.',
    awaiting_provider_ledger: 'The provider has yet to confirm the credit in its ledger.'
  };
  let visible = $derived(data.register?.purchases ?? []);
</script>

<svelte:head><title>Prepaid purchases | MicroAccess Smart Metering</title></svelte:head>

<AppShell active="prepaid" allowAdministration={data.workspace?.access.administrators ?? false} portalOnly={Boolean(data.workspace && !data.workspace.access.owner)}>
  <PageHeader eyebrow="Customer operations" title="Prepaid purchases"
    description="Track customer orders, confirmed payments, and SteamaCo credit." />
  {#if data.workspace}
    <nav class="tabs" aria-label="Customer operations">
      {#each data.views as view (view)}
        <a href={'?view=' + view} aria-current={data.view === view ? 'page' : undefined}>{labels[view]}</a>
      {/each}
    </nav>
  {/if}
  {#if form?.success}<p class="panel" role="status">{form.success}</p>{/if}
  {#if form?.message}<p class="panel error" role="alert">{form.message}</p>{/if}
  {#if data.message}<p class="panel error" role="alert">{data.message}</p>{/if}
  {#if data.view === 'collections'}
    <section class="panel ledger-filter" aria-label="Collections date filter">
      <form method="GET" class="filter">
        <input type="hidden" name="view" value="collections" />
        <label>From (optional)<input type="date" name="from" value={data.range.from ?? ''} max={data.today} /></label>
        <label>To<input type="date" name="to" value={data.range.to} max={data.today} required /></label>
        <button type="submit">Apply dates</button>
      </form>
      <nav aria-label="Collections date shortcuts">
        <a href={'?view=collections&from=' + data.today + '&to=' + data.today}>Today</a>
        <a href="?view=collections">All dates</a>
        {#if data.workspace?.access.owner}
          <a href={'/reports?report=collections_ledger&' + collectionsQuery(data.range) + (data.range.from ? '' : '&from=')}>Reports &amp; exports</a>
        {/if}
      </nav>
    </section>
    {#if data.collections}
      <CollectionsLedger ledger={data.collections}
        pageHref={(page) => '?view=collections&' + collectionsQuery(data.range, String(page))}
        bankHref={data.views.includes('finance') ? '?view=finance&date=' + data.range.to : undefined} />
    {/if}
  {/if}
  {#if data.register && data.view !== 'meters'}
    <section class="panel" aria-labelledby="purchase-register">
      <div class="heading">
        <h2 id="purchase-register">{labels[data.view]}</h2>
        <form method="GET" class="filter">
          <input type="hidden" name="view" value={data.view} />
          <label>Purchase status
          <select name="status" value={data.status ?? ''}>
            <option value="">All statuses</option>
            {#each Object.entries(states) as [key, state] (key)}<option value={key}>{state.label}</option>{/each}
          </select>
          </label><button type="submit">Filter</button>
        </form>
      </div>
      <dl class="totals">
        <div><dt>Payments confirmed today · WAT</dt><dd>{formatNaira(data.register.paidTodayKobo / 100)}</dd></div>
        <div><dt>Credit posted today · WAT</dt><dd>{formatNaira(data.register.creditedTodayKobo / 100)}</dd></div>
        <div><dt>Paid orders awaiting credit</dt><dd>{formatNumber(data.register.waitingForCredit)}</dd></div>
        {#if data.view === 'purchases' && data.collections}
          <div><dt>Confirmed collections · All dates</dt><dd><strong>{formatNaira(data.collections.summary.grossKobo / 100)}</strong> · <a href="?view=collections">View ledger</a></dd></div>
        {/if}
      </dl>
      {#if !visible.length}<p>{data.view === 'review' ? 'No purchases need review.' : 'No purchases match this view.'}</p>{/if}
      {#each visible as order (order.id)}
        <details open={form?.checked === order.id || data.focused === order.id}>
          <summary>
            <span><strong>{order.customerName}</strong><small>{order.digitalNumber} · {formatDateTime(order.createdAt)} WAT</small></span>
            <span class="status"><strong>{formatNaira(order.amountKobo / 100)}</strong><StatusPill {...states[order.state]} /></span>
          </summary>
          <dl>
            <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
            <div><dt>Customer email</dt><dd>{order.email}</dd></div>
            <div><dt>Physical meter</dt><dd>{order.meterNumber}</dd></div>
            <div><dt>Energy equivalent</dt><dd>{formatNumber(order.amountKobo / order.tariffKobo)} kWh</dd></div>
            <div><dt>Payment method</dt><dd>{order.method === 'manual_transfer' ? 'Manual bank transfer' : 'Paystack'}</dd></div>
            {#if order.method === 'manual_transfer'}
              {#if order.transferAccount}<div><dt>Collection account</dt><dd>{order.transferAccount.bankName} · {order.transferAccount.accountName} · {order.transferAccount.accountNumber}</dd></div>{/if}
              {#if order.paymentReportedAt}
                <div><dt>Payment reported</dt><dd>{formatDateTime(order.paymentReportedAt)} WAT</dd></div>
                <div><dt>Sender’s name</dt><dd>{order.payerName}</dd></div>
                <div><dt>Reported bank reference</dt><dd>{order.transferReference}</dd></div>
              {/if}
              {#if order.verifiedBy}<div><dt>Verified by</dt><dd>{order.verifiedBy}</dd></div>{/if}
            {:else}
              <div><dt>Paystack transaction</dt><dd>{order.paystackId ?? '—'}</dd></div>
            {/if}
            <div><dt>Payment confirmed</dt><dd>{order.paidAt ? formatDateTime(order.paidAt) + ' WAT' : '—'}</dd></div>
            <div><dt>SteamaCo transaction</dt><dd>{order.providerTransactionId ?? '—'}</dd></div>
            <div><dt>Credit confirmed</dt><dd>{order.creditedAt ? formatDateTime(order.creditedAt) + ' WAT' : '—'}</dd></div>
            {#if order.balanceAfter !== null}<div><dt>Balance after credit</dt><dd>{formatNaira(Number(order.balanceAfter))}</dd></div>{/if}
            {#if order.reviewReason}<div><dt>Review</dt><dd>{reasons[order.reviewReason] ?? order.reviewReason}</dd></div>{/if}
          </dl>
          {#if data.view === 'review'}
            <p>Waiting since {formatDateTime(order.paymentReportedAt ?? order.paidAt ?? order.createdAt)} WAT.</p>
          {/if}
          {#if order.instruction}<p>Customer instruction · {order.instruction}</p>{/if}
          {#if order.pendingApproval}
            <p>Bank transfer verified. <a href="/administration?view=approvals">Awaiting independent approval</a>.</p>
          {:else if order.state === 'payment_reported' && data.workspace?.access.review}
            <form method="POST" action={actionFor('approve')} class="approval">
              <input type="hidden" name="id" value={order.id} />
              <label>Amount received (₦)<input name="amount" type="number" min="0.01" step="0.01" required /></label>
              <label>Bank statement reference<input name="reference" maxlength="120" required /></label>
              <label class="confirmation"><input name="bankReceiptVerified" type="checkbox" value="yes" required />I verified this transfer on the bank statement.</label>
              <button type="submit">Approve and credit meter</button>
            </form>
          {:else if order.state === 'paid' || order.state === 'credit_review' ||
            (data.register.paymentsEnabled && order.method === 'paystack' && (order.state === 'awaiting_payment' || order.state === 'payment_closed'))}
            <form method="POST" action={actionFor('recheck')}>
              <input type="hidden" name="id" value={order.id} />
              <button type="submit">Check status</button>
            </form>
          {/if}
          {#if data.workspace?.access.review && !order.pendingApproval && order.method === 'manual_transfer' && (order.state === 'payment_reported' || order.state === 'payment_review')}
            <form method="POST" action={actionFor('operation')} class="approval">
              <input type="hidden" name="operation" value="orders/review" /><input type="hidden" name="id" value={order.id} />
              <label>Review decision<select name="decision"><option value="correction">Request corrected details</option><option value="close">Close payment report</option></select></label>
              <label>Reason shown to customer<input name="reason" minlength="3" maxlength="2000" required /></label>
              <button type="submit">Record decision</button>
            </form>
          {/if}
          {#if data.workspace?.access.review && order.paidAt && ['paid','credited','refund_hold'].includes(order.state) && !data.workspace.refunds.some(item => item.order_id === order.id)}
            <form method="POST" action={actionFor('operation')} class="approval">
              <input type="hidden" name="operation" value="refunds/open" /><input type="hidden" name="id" value={order.id} />
              <label>Request type<select name="kind"><option value="bank">Bank refund</option>{#if order.state==='credited'}<option value="meter">Meter credit reversal</option>{/if}</select></label>
              <label>Refund or reversal reason<input name="reason" maxlength="2000" minlength="3" required /></label>
              <button type="submit">Send for approval</button>
            </form>
          {/if}
          {#if form?.checked === order.id && form?.checkMessage && order.state !== 'credited'}<p role="status">{form.checkMessage}</p>{/if}
          {#if form?.checked === order.id && form?.checkError}<p class="error" role="alert">{form.checkError}</p>{/if}
        </details>
      {/each}
    </section>
  {:else if data.register && data.view === 'meters'}
    <section class="panel" aria-labelledby="issued-meters">
      <h2 id="issued-meters">Customer meter assignments</h2>
      {#if !data.register.emailEnabled}<p>Email verification is currently unavailable.</p>{/if}
      <form class="issue" method="POST" action="?/issue&view=meters">
        <label>Issued digital number<input name="digitalNumber" maxlength="32" required /></label>
        <label>Physical meter number<input name="meterNumber" maxlength="32" required /></label>
        <label>Customer email<input name="email" type="email" maxlength="254" required /></label>
        <label>Move-in date (WAT)<input name="moveIn" type="date" /></label>
        <button type="submit">Issue meter number</button>
      </form>
      {#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
      {#if form?.issued}<p role="status">Issued {form.issued}. The customer can register using their assigned email.</p>{/if}
      {#each data.register.meters.filter(item => !data.focusedMeter || item.digitalNumber === data.focusedMeter) as meter (meter.digitalNumber)}
        <div class="assignment"><span><strong>{meter.digitalNumber}</strong> · {meter.customerName}<small>{meter.email} · Physical meter {meter.meterNumber}</small></span>
          <StatusPill label={!meter.active ? 'Assignment ended' : meter.verifiedAt ? 'Email verified' : 'Awaiting registration'} tone={meter.active && meter.verifiedAt ? 'success' : 'info'} />
          <small>Move-in {formatDateTime(meter.occupancyFrom)} WAT{meter.occupancyTo ? ' · Move-out ' + formatDateTime(meter.occupancyTo) + ' WAT' : ''}</small>
          {#if meter.active}
            <form method="POST" action="?/operation&view=meters" class="approval">
              <input type="hidden" name="operation" value="meters/end" /><input type="hidden" name="digitalNumber" value={meter.digitalNumber} />
              <label>Move-out reason<input name="reason" minlength="3" maxlength="2000" required /></label>
              <button type="submit">End assignment now</button>
            </form>
          {/if}
        </div>
      {/each}
    </section>
  {:else if data.workspace && data.view !== 'collections'}
    <PortalOperations view={data.view} workspace={data.workspace} finance={data.finance} alerts={data.alerts} />
  {/if}
</AppShell>

<style>
  .tabs { display: flex; align-items: center; flex-wrap: wrap; gap: .35rem; margin: 0 0 .8rem; }
  .tabs a { border: 1px solid var(--line); border-radius: .55rem; padding: .5rem .65rem; background: var(--surface); color: var(--text); text-decoration: none; }
  .tabs a[aria-current] { border-color: var(--action); color: var(--navy); font-weight: 750; }
  .filter { display: flex; gap: .5rem; align-items: end; flex-wrap: wrap; }
  .ledger-filter, .ledger-filter nav { display: flex; gap: .75rem; align-items: end; flex-wrap: wrap; }
  .ledger-filter nav { padding-block: .6rem; }
  .ledger-filter nav a, .totals a { color: var(--blue); font-weight: 700; }
  .panel { padding: 1rem; margin-bottom: .8rem; border: 1px solid var(--line); border-radius: .9rem; background: var(--surface); box-shadow: var(--shadow-sm); }
  .heading, .status, summary, .assignment { display: flex; justify-content: space-between; gap: .7rem; align-items: center; flex-wrap: wrap; }
  h2 { margin: 0; color: var(--navy); font-size: 1.05rem; }
  p, small, dt, label { color: var(--text-muted); font-size: var(--type-small); }
  small { display: block; }
  details, .assignment { border-top: 1px solid var(--line-soft); padding: .7rem 0; }
  details:first-of-type { margin-top: .6rem; }
  summary { cursor: pointer; color: var(--navy); }
  dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; background: var(--surface-soft); padding: .6rem; border-radius: .6rem; overflow-wrap: anywhere; }
  dd { margin: .1rem 0 0; color: var(--navy); font-size: var(--type-body); }
  .totals { grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); }
  .issue { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(12rem,100%), 1fr)); align-items: end; gap: .65rem; margin: .7rem 0; }
  .approval { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); align-items: end; gap: .65rem; margin: .7rem 0; }
  label { display: grid; gap: .25rem; }
  input, select, button { min-height: 2.75rem; border: 1px solid var(--line); border-radius: .57rem; padding: .45rem .6rem; font: inherit; font-size: var(--type-body); }
  input, select { box-sizing: border-box; background: var(--surface-soft); color: var(--text); width: 100%; }
  .confirmation { display: flex; align-items: center; gap: .4rem; min-height: 2.65rem; }
  .confirmation input { flex: 0 0 auto; width: 1rem; min-height: 1rem; }
  button { color: white; background: var(--action); font-weight: 750; cursor: pointer; }
  .error { color: var(--danger); }
  @media (max-width: 850px) { .issue { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 510px) { .issue, dl { grid-template-columns: minmax(0, 1fr); } }
</style>
