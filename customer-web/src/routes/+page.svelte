<script lang="ts">
  import { invalidate } from '$app/navigation';
  import { ArrowRight, Banknote, Check, Gauge, Mail, Zap } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import PdfActions from '../lib/PdfActions.svelte';
  import CustomerWorkspace from '../lib/CustomerWorkspace.svelte';
  import { meterLabel, naira, purchaseStates, units } from '../lib/portal.js';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  let amount = $state<number | undefined>();
  const tabs = [
    { key: 'meters', label: 'Meters' }, { key: 'purchase', label: 'Buy credit' }, { key: 'reports', label: 'Reports & receipts' },
    { key: 'settings', label: 'User settings' }, { key: 'support', label: 'Support' }
  ];
  const tabTitles: Record<string, string> = {
    meters: 'Your meters', purchase: 'Buy electricity credit', reports: 'Reports & receipts',
    settings: 'User settings', support: 'Support'
  };
  let title = $derived(data.account ? tabTitles[data.tab] : 'Buy electricity credit');
  const presets = [5000, 7000, 10000];

  onMount(() => {
    const timer = setInterval(() => {
      const state = data.order?.state;
      if (document.visibilityState === 'visible' && state &&
        (state === 'awaiting_payment' || state === 'payment_reported' || state === 'payment_review' || state === 'paid' || state === 'posting' || state === 'credit_review')) {
        void invalidate('msm:customer-order');
      }
    }, 6_000);
    return () => clearInterval(timer);
  });
</script>

<svelte:head>
  <title>{title} | {data.branding.name}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<header>
  <div class="bar">
    <a class="brand" href="/">
      {#if data.branding.customLogo}<img src="/branding-logo" alt="" />{:else}<Zap size={26} aria-hidden="true" />{/if}
      <span><strong>{data.branding.name}</strong><small>Smart Metering</small></span>
    </a>
    {#if data.account}
      <form method="POST" action="?/signOut"><button type="submit" class="sign-out">Sign out</button></form>
    {/if}
  </div>
</header>

<main class:welcome={!data.account}>
  <div class="heading">
    <h1>{title}</h1>
    {#if data.account}
      <p>Signed in as {data.account.email}</p>
    {:else}
      <p>Top up a registered meter by bank transfer and track your purchase here.</p>
    {/if}
  </div>

  {#if data.account}
    <nav aria-label="Customer account">
      {#each tabs as tab (tab.key)}
        <a href={'/?tab=' + tab.key + (tab.key === 'reports' && data.selected ? '&meter=' + encodeURIComponent(data.selected) : '')} aria-current={data.tab === tab.key ? 'page' : undefined}>{tab.label}</a>
      {/each}
    </nav>
  {/if}
  {#if form?.saved}<p class="notice success" role="status">{form.saved}</p>{/if}
  {#if form?.message || data.error}
    <p class="notice error" role="alert">{form?.message ?? data.error}</p>
  {/if}

  {#if !data.account}
    <section class="card auth">
      <div class="icon"><Mail size={23} aria-hidden="true" /></div>
      {#if form?.codeSent}
        <h2>Check your email</h2>
        <p>If the details match our records, a verification code has been sent to <strong>{form.email}</strong>. The code is valid for 10 minutes.</p>
        <form method="POST" action={data.registration ? '?/verify&register=1' : '?/verify'} class="form">
          <input type="hidden" name="email" value={form.email} />
          <input type="hidden" name="digitalNumber" value={form.digitalNumber} />
          <label for="code">Verification code</label>
          <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern={'[0-9]{6}'} maxlength="6" required />
          <button class="primary" type="submit">Verify email <ArrowRight size={17} aria-hidden="true" /></button>
        </form>
        <form method="POST" action={data.registration ? '?/requestCode&register=1' : '?/requestCode'}>
          <input type="hidden" name="email" value={form.email} />
          <input type="hidden" name="digitalNumber" value={form.digitalNumber} />
          <button type="submit" class="text-action">Send another code</button>
        </form>
      {:else}
        <h2>{data.registration ? 'Register your meter' : 'Sign in with email'}</h2>
        {#if !data.availability.emailEnabled}
          <p class="notice" role="status">Email verification is currently unavailable.</p>
        {/if}
        <form method="POST" action={data.registration ? '?/requestCode&register=1' : '?/requestCode'} class="form">
          {#if data.registration}
            <label for="digital-number">Issued meter number</label>
            <input id="digital-number" name="digitalNumber" maxlength="32" placeholder="Enter the full number issued to you" value={form?.digitalNumber ?? ''} required />
          {/if}
          <label for="email">Registered email address</label>
          <input id="email" type="email" autocomplete="email" name="email" value={form?.email ?? ''} maxlength="254" placeholder="you@example.com" required />
          <button type="submit" class="primary" disabled={!data.availability.emailEnabled}>Send verification code <ArrowRight size={17} aria-hidden="true" /></button>
        </form>
      {/if}
      {#if data.registration}
        <a href="/">Already registered? Sign in</a>
      {:else}
        <a href="/?register=1">Have an issued meter number? Register your meter</a>
      {/if}
    </section>
  {:else if data.order}
    {@const order = data.order}
    <div class="columns">
      <section class="card receipt">
        <a href={'/?tab=meters&meter=' + encodeURIComponent(order.digitalNumber)}>Back to your meters</a>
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
          {#if order.paidAt}<div><dt>Payment received</dt><dd>{naira(order.amountKobo)}</dd></div>{/if}
          {#if order.creditedAt}
            <div><dt>Credit applied</dt><dd>{naira(order.amountKobo)}</dd></div>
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
  {:else if data.tab !== 'purchase'}
    <CustomerWorkspace tab={data.tab} report={data.report} receipts={data.receipts} meters={data.account.meters} selected={data.selected} activity={data.activity}
      inbox={data.inbox} cases={data.cases} thread={data.thread} supportOrder={data.supportOrder}
      from={data.from} to={data.to} group={data.group} addMeterInput={form?.meterNumber} />
  {:else}
    <div class="columns">
      <div class="purchase-stack">
        <section class="card">
          <h2>Your meters</h2>
          <ul class="meters">
            {#each data.account.meters.filter((item) => item.active !== false) as meter (meter.digitalNumber)}
              <li>
                <a href={'/?tab=purchase&meter=' + encodeURIComponent(meter.digitalNumber)} aria-current={data.meter?.digitalNumber === meter.digitalNumber ? 'true' : undefined}>
                  <Gauge size={21} aria-hidden="true" /><span><strong>{meterLabel(data.account.meters, meter.digitalNumber)}</strong></span>
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              </li>
            {/each}
          </ul>
          {#if !data.account.purchasesAvailable}
            <p>Credit purchases are temporarily unavailable.</p>
          {:else if data.meter}
            {#key data.meter.digitalNumber}
              <form method="POST" action={'?/purchase&tab=purchase&meter=' + encodeURIComponent(data.meter.digitalNumber)} class="form">
                <input type="hidden" name="id" value={data.requestId} />
                <input type="hidden" name="digitalNumber" value={data.meter.digitalNumber} />
                <input type="hidden" name="tariffKobo" value={data.meter.tariffKobo} />
                <label for="amount">Amount to spend (₦)</label>
                <input id="amount" name="amount" type="number" min="0.01" max="21474836.47" step="0.01" inputmode="decimal" placeholder="Enter amount" required bind:value={amount} />
                <div class="presets">
                  {#each presets as preset (preset)}
                    <button type="button" aria-pressed={amount === preset} onclick={() => amount = preset}>{naira(preset * 100).replace(/\.00$/, '')}</button>
                  {/each}
                </div>
                <button class="primary" type="submit"><Banknote size={18} aria-hidden="true" />{data.account.paymentMethod === 'paystack' ? 'Review bank transfer' : 'Send purchase'}</button>
              </form>
            {/key}
          {:else}
            <p>Select a meter to view its tariff and enter an amount.</p>
          {/if}
        </section>
        <section class="card">
          <h2>Purchase history</h2>
          {#if data.account.orders.length}
            <ul class="orders">
              {#each data.account.orders as order (order.id)}
                <li>
                  <a href={'/?order=' + order.id}><span><strong>{meterLabel(data.account.meters, order.digitalNumber)}</strong><small>{purchaseStates[order.state]}</small></span><strong>{naira(order.amountKobo)}</strong></a>
                  {#if order.state === 'credited'}
                    <a class="receipt-download" href={'/download/orders/' + order.id + '/receipt'}>Download receipt PDF</a>
                  {/if}
                </li>
              {/each}
            </ul>
          {:else}
            <p>Your purchases will appear here.</p>
          {/if}
        </section>
      </div>
      {#if data.meter}
        <section class="card">
          <h2>Electricity estimate</h2>
          <strong class="amount" aria-live="polite">{amount && amount > 0 ? units(Math.round(amount * 100), data.meter.tariffKobo) + ' kWh' : '—'}</strong>
          <dl>
            <div><dt>Energy price</dt><dd>{naira(data.meter.tariffKobo)}/kWh</dd></div>
            <div><dt>Amount</dt><dd>{amount && amount > 0 ? naira(Math.round(amount * 100)) : '—'}</dd></div>
          </dl>
        </section>
      {/if}
    </div>
  {/if}
</main>

<style>
  header { background: var(--navy); color: white; }
  .bar { max-width: 64rem; margin: auto; padding: 1.15rem 1.25rem; display: flex; justify-content: space-between; gap: 1rem; align-items: center; }
  .brand { display: inline-flex; gap: .65rem; color: white; align-items: center; text-decoration: none; }
  .brand img { width: 3.8rem; max-height: 2.4rem; object-fit: contain; background: #fff; border-radius: .25rem; padding: .15rem; }
  .brand strong { display: block; }
  .brand small { color: #b7d0f1; }
  .sign-out { background: transparent; border: 1px solid #718eae; color: white; border-radius: .6rem; padding: .5rem .8rem; cursor: pointer; }
  main { max-width: 64rem; margin: auto; padding: 2.4rem 1.25rem; }
  .welcome { max-width: 36rem; }
  nav { display: flex; flex-wrap: wrap; gap: .35rem; margin-bottom: 1rem; }
  nav a { border: 1px solid var(--line); border-radius: .55rem; padding: .5rem .65rem; background: white; text-decoration: none; }
  nav a[aria-current] { background: #e6f0ff; border-color: var(--action); font-weight: 720; }
  .heading { margin-bottom: 1.4rem; }
  h1, h2, p { margin: 0; }
  h1 { color: var(--navy); font-size: clamp(1.9rem, 5vw, 2.8rem); letter-spacing: -.045em; }
  h2 { color: var(--navy); font-size: 1.17rem; }
  p, small, dt { color: var(--muted); }
  .heading p { margin-top: .35rem; }
  .card { min-width: 0; background: white; border: 1px solid var(--line); border-radius: 1rem; padding: 1.15rem; display: grid; gap: .9rem; box-shadow: 0 8px 20px #001d460c; }
  .card-heading { display: flex; align-items: center; justify-content: space-between; gap: .65rem; flex-wrap: wrap; }
  .columns { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: start; gap: 1rem; }
  .auth { padding: clamp(1.1rem, 4vw, 1.75rem); }
  .icon { display: grid; place-items: center; width: 2.85rem; height: 2.85rem; border-radius: .7rem; background: #e6f0ff; color: var(--blue); }
  .form { display: grid; gap: .55rem; }
  label { color: var(--navy); font-weight: 660; }
  input:not([type=hidden]) { width: 100%; min-height: 2.8rem; background: var(--soft); border: 1px solid var(--line); border-radius: .6rem; padding: .55rem .65rem; margin-bottom: .25rem; color: var(--navy); }
  button, .primary { min-height: 2.7rem; }
  .primary { display: inline-flex; justify-content: center; align-items: center; gap: .55rem; color: white; background: var(--action); border: 1px solid var(--action); border-radius: .65rem; padding: .55rem .8rem; font-weight: 680; text-decoration: none; cursor: pointer; }
  .primary:disabled { cursor: default; opacity: .55; }
  .text-action { border: 0; background: none; padding: 0; color: var(--blue); text-decoration: underline; cursor: pointer; }
  .presets { display: flex; gap: .45rem; flex-wrap: wrap; margin-bottom: .25rem; }
  .presets button { background: white; color: var(--navy); border: 1px solid var(--line); border-radius: .6rem; padding: .3rem .65rem; cursor: pointer; }
  .presets button[aria-pressed=true] { color: var(--blue); border-color: var(--action); background: #e6f0ff; }
  .notice { display: flex; align-items: center; gap: .4rem; padding: .7rem .8rem; border-radius: .6rem; background: #e6f0ff; color: var(--navy); }
  .notice.error { margin-bottom: 1rem; color: #912637; background: #fdf0f1; }
  .notice.success { color: var(--green); background: var(--light-green); }
  .amount { color: var(--navy); font-size: 1.8rem; }
  dl { margin: 0; }
  dl div { display: flex; justify-content: space-between; gap: .4rem .65rem; flex-wrap: wrap; padding: .5rem 0; border-bottom: 1px solid var(--line); }
  dd { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
  ul { list-style: none; margin: 0; padding: 0; }
  .meters li + li, .orders li + li { margin-top: .45rem; }
  .meters a, .orders a:not(.receipt-download) { display: flex; align-items: center; gap: .6rem; text-decoration: none; color: var(--navy); background: var(--soft); border: 1px solid var(--line); padding: .65rem; border-radius: .6rem; }
  .meters a[aria-current] { border-color: var(--action); background: #e6f0ff; }
  .meters a span, .orders a span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .orders a.receipt-download { display: inline-block; margin: .35rem .65rem 0; font-size: .88rem; }
  .orders a > strong { white-space: nowrap; }
  .purchase-stack { display: grid; min-width: 0; gap: 1rem; }
  .orders small { display: block; }
  @media (max-width: 650px) { .columns { grid-template-columns: minmax(0, 1fr); } }
</style>
