<script lang="ts">
  import { invalidate } from '$app/navigation';
  import { ArrowRight, Banknote, Bell, Check, Gauge } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import logo from '../../../web/static/brand/microaccess-login-logo.webp';
  import PortalSignIn from '../lib/PortalSignIn.svelte';
  import MeterOverview from '../lib/MeterOverview.svelte';
  import PurchaseAmount from '../lib/PurchaseAmount.svelte';
  import PurchaseHistory from '../lib/PurchaseHistory.svelte';
  import CustomerInbox from '../lib/CustomerInbox.svelte';
  import PdfActions from '../lib/PdfActions.svelte';
  import CustomerWorkspace from '../lib/CustomerWorkspace.svelte';
  import { meterLabel, naira, pendingPurchase, purchaseStates, timestamp, units } from '../lib/portal.js';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  const tabs = [
    { key: 'meters', label: 'Your meters' }, { key: 'purchase', label: 'Buy credit' }, { key: 'history', label: 'Purchase history' },
    { key: 'reports', label: 'Reports & receipts' }, { key: 'settings', label: 'Settings' }, { key: 'support', label: 'Messages' }
  ];
  const tabTitles: Record<string, string> = {
    meters: 'Your meters', purchase: 'Buy electricity credit', reports: 'Reports & receipts',
    history: 'Purchase history', notifications: 'Notifications', settings: 'Settings', support: 'Messages'
  };
  let title = $derived(data.order ? 'Track your purchase' : data.account ? tabTitles[data.tab] : 'Buy electricity credit');

  onMount(() => {
    const orderTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && data.order && pendingPurchase(data.order)) {
        void invalidate('msm:customer-order');
      }
    }, 6_000);
    const inboxTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && data.account) {
        void invalidate('msm:customer-inbox');
        if (data.tab === 'notifications') void invalidate('msm:customer-notices');
      }
    }, 30_000);
    return () => {
      clearInterval(orderTimer);
      clearInterval(inboxTimer);
    };
  });
</script>

<svelte:head>
  <title>{title} | {data.branding.name}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<a class="skip" href="#main-content">Skip to content</a>
<header>
  <div class="bar">
    <a class="brand" href="/" aria-label={data.branding.name + ' Smart Metering home'}>
      {#if data.branding.customLogo || data.branding.name === 'MicroAccess'}
      <img src={data.branding.customLogo ? '/branding-logo' : logo} alt="" width="178" height="55"
        onerror={(event) => { if (data.branding.name === 'MicroAccess' && event.currentTarget.getAttribute('src') !== logo) event.currentTarget.setAttribute('src', logo); }} />
      {/if}
      <span>{data.branding.name === 'MicroAccess' ? '' : data.branding.name + ' · '}Smart Metering</span>
    </a>
    {#if data.account}
      <div class="header-actions">
        <a class="bell" href="/?tab=notifications" aria-current={data.tab === 'notifications' ? 'page' : undefined}
          aria-label={(data.unread ?? 0) > 0 ? 'Notifications, ' + data.unread + ' unread' : 'Notifications'}>
          <Bell size={20} aria-hidden="true" />
          {#if (data.unread ?? 0) > 0}<span class="badge">{data.unread! > 99 ? '99+' : data.unread}</span>{/if}
        </a>
        <form method="POST" action="?/signOut"><button type="submit" class="sign-out">Sign out</button></form>
      </div>
    {:else}
      <a class="header-help" href="#help">Get help</a>
    {/if}
  </div>
</header>

<main id="main-content" class:welcome={!data.account}>
  {#if data.account}
    <nav class="account-nav" aria-label="Customer account">
      {#each tabs as tab (tab.key)}
        <a href={'/?tab=' + tab.key + (tab.key === 'reports' && data.selected ? '&meter=' + encodeURIComponent(data.selected) : '')} aria-current={data.tab === tab.key ? 'page' : undefined}>{tab.label}</a>
      {/each}
    </nav>
    <div class="heading"><h1>{title}</h1></div>
  {/if}
  {#if form?.saved}<p class="notice success" role="status">{form.saved}</p>{/if}
  {#if data.error || (data.account && form?.message)}
    <p class="notice error" role="alert">{form?.message ?? data.error}</p>
  {/if}

  {#if !data.account}
    <PortalSignIn registration={data.registration} emailEnabled={data.availability.emailEnabled}
      supportEmail={data.supportEmail} returnTo={data.returnTo} form={form ?? null} />
  {:else if data.order}
    {@const order = data.order}
    <div class="columns">
      <section class="card receipt">
        <a href="/?tab=history">Back to purchase history</a>
        <div class:success={order.state === 'credited'} class="notice" aria-live="polite">
          {#if order.state === 'credited'}<Check size={18} aria-hidden="true" />{/if}
          {purchaseStates[order.state]}
        </div>
        <h2>{order.state === 'credited' ? 'Purchase receipt' : 'Payment details'}</h2>
        <dl>
          <div><dt>Account</dt><dd>{order.customerName}</dd></div>
          <div><dt>Issued meter number</dt><dd>{order.digitalNumber}</dd></div>
          <div><dt>Order reference</dt><dd>{order.reference}</dd></div>
          <div><dt>Purchase amount</dt><dd>{naira(order.amountKobo)}</dd></div>
          {#if order.transferReference}<div><dt>Bank transfer reference</dt><dd>{order.transferReference}</dd></div>{/if}
          {#if order.paymentReportedAt}<div><dt>Transfer reported at</dt><dd>{timestamp(order.paymentReportedAt)}</dd></div>{/if}
          {#if order.paidAt}<div><dt>Payment confirmed at</dt><dd>{timestamp(order.paidAt)}</dd></div>{/if}
          {#if order.creditedAt}
            <div><dt>Credit applied at</dt><dd>{timestamp(order.creditedAt)}</dd></div>
            {#if order.balanceAfter !== null}<div><dt>Balance after top-up</dt><dd>{naira(Number(order.balanceAfter) * 100)}</dd></div>{/if}
          {/if}
        </dl>
        {#if order.instruction}<p class="notice">{order.instruction}</p>{/if}
        {#if order.refund?.bank_returned_at}<p>Bank refund recorded.</p>{/if}
        {#if order.refund?.reversed_at}<p>Meter credit reversal confirmed.</p>{/if}
        <div class="card-heading">
          {#if order.state === 'credited'}
            <PdfActions path={'/download/orders/' + order.id + '/receipt'} label="receipt" />
          {/if}
          <a href={'/?tab=support&purchase=' + order.id}>Get help with this purchase</a>
        </div>
        {#if (order.state === 'awaiting_payment' || order.transferCorrection) && order.method === 'manual_transfer'}
          {#if order.bankAccount}
            <h2>{order.transferCorrection ? 'Correct the transfer details' : 'Send a bank transfer'}</h2>
            <dl>
              <div><dt>Bank</dt><dd>{order.bankAccount.bankName}</dd></div>
              <div><dt>Account name</dt><dd>{order.bankAccount.accountName}</dd></div>
              <div><dt>Account number</dt><dd>{order.bankAccount.accountNumber}</dd></div>
            </dl>
            {#if order.transferCorrection}<p>Use the details from the transfer you already made.</p>
            {:else}<p>Transfer {naira(order.amountKobo)}, then enter the sender’s name and the reference shown on your bank receipt.</p>{/if}
            <form class="form" method="POST" action={'?/reportPayment&order=' + encodeURIComponent(order.id)}>
              <input type="hidden" name="id" value={order.id} />
              <label for="payer-name">Sender’s name</label>
              <input id="payer-name" name="payerName" maxlength="120" required value={form?.payerName ?? ''} />
              <label for="transfer-reference">Bank transfer reference</label>
              <input id="transfer-reference" name="reference" maxlength="120" required value={form?.transferReference ?? ''} />
              <button class="primary" type="submit">{order.transferCorrection ? 'Send corrected details' : 'Payment made'} <ArrowRight size={17} aria-hidden="true" /></button>
            </form>
          {:else}
            <p class="notice" role="status">The order is saved. Check here again once MicroAccess publishes the bank details.</p>
          {/if}
        {:else if order.state === 'awaiting_payment' && order.payUrl}
          <p>Paystack will show the bank transfer details. This page updates after payment is confirmed.</p>
          <a class="primary" href={order.payUrl}>Continue to Paystack <ArrowRight size={17} aria-hidden="true" /></a>
        {:else if order.state === 'payment_reported'}
          <p>MicroAccess is checking your bank transfer. Return here or open the order from Purchase history for updates.</p>
        {:else if order.state === 'paid' || order.state === 'posting' || order.state === 'credit_review'}
          <p>We have received your payment. This order will update when the credit reaches your meter.</p>
        {/if}
      </section>
      <section class="card">
        <h2>{order.state === 'credited' ? 'Energy equivalent' : 'Estimated electricity'}</h2>
        <strong class="amount">{units(order.amountKobo, order.tariffKobo)} kWh</strong>
        <p>At {naira(order.tariffKobo)} per kWh</p>
      </section>
    </div>
  {:else if data.tab === 'history'}
    <PurchaseHistory filters={data.filters} history={data.history} meters={data.account.meters} />
  {:else if data.tab === 'notifications'}
    {#if data.inbox}<CustomerInbox inbox={data.inbox} unread={data.unread} view={data.inboxView} />{/if}
  {:else if data.tab === 'meters'}
    {#if !data.account.purchasesAvailable}<p class="notice inactive">Credit purchases are temporarily unavailable.</p>{/if}
    <MeterOverview meters={data.account.meters} overview={data.overview} activity={data.activity} usageMeter={data.usageMeter} window={data.window}
      selected={data.selected} />
    {#if data.selected}
      <div id="meter-details">
        <CustomerWorkspace tab={data.tab} report={data.report} receipts={data.receipts} meters={data.account.meters} selected={data.selected}
          activity={data.activity} inbox={data.inbox} cases={data.cases} thread={data.thread} supportOrder={data.supportOrder}
          from={data.from} to={data.to} group={data.group} />
      </div>
    {/if}
  {:else if data.tab !== 'purchase'}
    <CustomerWorkspace tab={data.tab} report={data.report} receipts={data.receipts} meters={data.account.meters} selected={data.selected} activity={data.activity}
      inbox={data.inbox} cases={data.cases} thread={data.thread} supportOrder={data.supportOrder}
      from={data.from} to={data.to} group={data.group} addMeterInput={form?.meterNumber} />
  {:else if data.requestedOrder}
    <a href="/?tab=history">Back to purchase history</a>
  {:else}
    <div class="columns">
      <section class="card">
        {#if data.meter && data.account.purchasesAvailable}
          {@const meter = data.meter}
          {@const lastPurchase = data.overview?.find(item => item.digitalNumber === meter.digitalNumber)?.lastPurchase}
          {@const context = '&tab=purchase&meter=' + encodeURIComponent(meter.digitalNumber)}
          {#if form?.reviewAmount && form.reviewId && form.reviewMeter === meter.digitalNumber}
            <h2>Review top-up</h2>
            <dl>
              <div><dt>Meter</dt><dd>{meterLabel(data.account.meters, meter.digitalNumber)}</dd></div>
              <div><dt>Account</dt><dd>{meter.customerName}</dd></div>
              <div><dt>Amount to transfer</dt><dd>{naira(form.reviewAmount)}</dd></div>
              <div><dt>Estimated electricity</dt><dd>{units(form.reviewAmount, meter.tariffKobo)} kWh</dd></div>
              <div><dt>Energy price</dt><dd>{naira(meter.tariffKobo)}/kWh</dd></div>
            </dl>
            <form method="POST" action={'?/purchase' + context} class="form">
              <input type="hidden" name="id" value={form.reviewId} />
              <input type="hidden" name="digitalNumber" value={meter.digitalNumber} />
              <input type="hidden" name="tariffKobo" value={meter.tariffKobo} />
              <input type="hidden" name="amount" value={form.amount} />
              <button class="primary" type="submit"><Banknote size={18} aria-hidden="true" /> Continue to bank transfer</button>
            </form>
            <form method="POST" action={'?/editPurchase' + context}>
              <input type="hidden" name="amount" value={form.amount} />
              <button class="text-action" type="submit">Edit amount</button>
            </form>
          {:else}
            <h2>Top-up amount</h2>
            <p>Meter {meterLabel(data.account.meters, meter.digitalNumber)} · {meter.customerName}</p>
            {#key meter.digitalNumber + ':' + (form?.amount ?? data.repeatAmount ?? '')}
              {#if lastPurchase && !data.repeatAmount}
                <a href={'/?tab=purchase&meter=' + encodeURIComponent(meter.digitalNumber) + '&repeat=' + encodeURIComponent(lastPurchase.id)}>Buy again</a>
              {/if}
              <PurchaseAmount action={'?/reviewPurchase' + context} initialAmount={form?.amount ?? data.repeatAmount}
                tariffKobo={meter.tariffKobo} />
            {/key}
          {/if}
        {:else if !data.account.purchasesAvailable}
          <h2>Credit purchases are temporarily unavailable</h2>
          <a href="/?tab=history">Track an existing purchase</a>
        {:else}
          <h2>Choose a meter</h2>
          <p>Select a meter to view its tariff and enter a top-up amount.</p>
        {/if}
      </section>
      <section class="card">
        <h2>Your meters</h2>
        <ul class="meters">
          {#each data.account.meters.filter(item => item.active) as meter (meter.digitalNumber)}
            <li>
              <a href={'/?tab=purchase&meter=' + encodeURIComponent(meter.digitalNumber)} aria-current={data.selected === meter.digitalNumber ? 'true' : undefined}>
                <Gauge size={21} aria-hidden="true" /><span><strong>{meterLabel(data.account.meters, meter.digitalNumber)}</strong></span>
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </li>
          {:else}
            <li>You have no active meters.</li>
          {/each}
        </ul>
      </section>
    </div>
  {/if}
</main>

<style>
  .skip { position: absolute; top: 0; left: 1rem; z-index: 1; translate: 0 -120%; padding: .6rem; background: white; }
  .skip:focus { translate: 0 0; }
  header { background: white; border-bottom: 1px solid var(--line); }
  .bar { max-width: 73rem; margin: auto; padding: .65rem 1.25rem; display: flex; justify-content: space-between; gap: 1rem; align-items: center; }
  .brand { display: inline-flex; flex-direction: column; align-items: flex-start; gap: .1rem; color: var(--navy); text-decoration: none; min-width: 0; }
  .brand img { display: block; width: clamp(7.25rem, 23vw, 11rem); height: auto; max-height: 3.5rem; object-fit: contain; object-position: left center; }
  .brand span { font-size: var(--type-small); font-weight: 690; padding-inline-start: .25rem; }
  .header-actions { display: flex; align-items: center; gap: .6rem; }
  .header-help, .sign-out, .bell { display: inline-flex; align-items: center; gap: .45rem; background: white; border: 1px solid #a9bfd9; color: var(--navy);
    border-radius: .55rem; padding: .5rem .68rem; text-decoration: none; white-space: nowrap; }
  .sign-out { cursor: pointer; }
  .bell { min-height: 2.7rem; color: var(--blue); }
  .bell[aria-current] { border-color: var(--action); background: #e6f0ff; }
  .badge { min-width: 1.35rem; padding: .08rem .25rem; border-radius: .7rem; text-align: center; font-weight: 720; font-size: var(--type-small); background: var(--blue); color: white; }
  main { flex: 1; width: 100%; max-width: 73rem; margin: 0 auto; padding: 1.4rem 1.25rem 3rem; }
  .welcome { padding-top: clamp(1rem, 4vw, 3.3rem); }
  .account-nav { display: flex; flex-wrap: wrap; gap: .35rem .5rem; padding-bottom: 1rem; border-bottom: 1px solid var(--line); margin-bottom: 1.2rem; }
  .account-nav a { border: 1px solid transparent; border-radius: .55rem; padding: .48rem .63rem; text-decoration: none; }
  .account-nav a[aria-current] { background: #e6f0ff; border-color: var(--action); font-weight: 720; }
  .heading { margin-bottom: 1rem; }
  h1, h2, p { margin: 0; }
  h1 { color: var(--navy); font-size: clamp(1.9rem, 5vw, 2.8rem); letter-spacing: -.045em; }
  h2 { color: var(--navy); font-size: 1.17rem; }
  p, dt { color: var(--muted); }
  .card { min-width: 0; background: white; border: 1px solid var(--line); border-radius: 1rem; padding: 1.15rem; display: grid; gap: .9rem; box-shadow: 0 8px 20px #001d460c; }
  .card-heading { display: flex; align-items: center; justify-content: space-between; gap: .65rem; flex-wrap: wrap; }
  .columns { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: start; gap: 1rem; }
  .form { display: grid; gap: .55rem; }
  label { color: var(--navy); font-weight: 660; }
  input:not([type=hidden]) { width: 100%; min-height: 2.8rem; background: var(--soft); border: 1px solid var(--line); border-radius: .6rem; padding: .55rem .65rem; margin-bottom: .25rem; color: var(--navy); }
  button, .primary { min-height: 2.7rem; }
  .primary { display: inline-flex; justify-content: center; align-items: center; gap: .55rem; color: white; background: var(--action); border: 1px solid var(--action); border-radius: .65rem; padding: .55rem .8rem; font-weight: 680; text-decoration: none; cursor: pointer; }
  .primary:disabled { cursor: default; opacity: .55; }
  .text-action { border: 0; background: none; padding: 0; color: var(--blue); text-decoration: underline; cursor: pointer; }
  .notice { display: flex; align-items: center; gap: .4rem; padding: .7rem .8rem; border-radius: .6rem; background: #e6f0ff; color: var(--navy); }
  .notice.error { margin-bottom: 1rem; color: #912637; background: #fdf0f1; }
  .notice.success { color: var(--green); background: var(--light-green); }
  .amount { color: var(--navy); font-size: 1.8rem; }
  dl { margin: 0; }
  dl div { display: flex; justify-content: space-between; gap: .4rem .65rem; flex-wrap: wrap; padding: .5rem 0; border-bottom: 1px solid var(--line); }
  dd { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
  ul { list-style: none; margin: 0; padding: 0; }
  .meters a { display: flex; align-items: center; gap: .6rem; text-decoration: none; color: var(--navy); background: var(--soft); border: 1px solid var(--line); padding: .65rem; border-radius: .6rem; }
  .meters li + li { margin-top: .45rem; }
  .inactive { margin-bottom: 1rem; }
  .meters a[aria-current] { border-color: var(--action); background: #e6f0ff; }
  .meters a span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  @media (max-width: 650px) { .columns { grid-template-columns: minmax(0, 1fr); } }
</style>
