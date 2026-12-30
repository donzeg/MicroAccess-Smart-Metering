<script lang="ts">
  import UsageChart from './UsageChart.svelte';
  import type { UsageWindow } from './usage.js';
  import { ArrowRight, Gauge, Megaphone, ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { awaitingCustomer, meterLabel, naira, purchaseStates, timestamp, type Activity, type AssignedMeter, type MeterOverview } from './portal.js';

  let { meters, overview, activity, usageMeter, window, selected }: {
    meters: AssignedMeter[];
    overview: MeterOverview[] | null;
    activity: Activity | null;
    usageMeter: string | null;
    window: UsageWindow;
    selected: string | null;
  } = $props();
  let summaries = $derived(new Map(overview?.map(meter => [meter.digitalNumber, meter])));
  let announcementIndex = $state<Record<string, number>>({});
  const energy = (value: number | null) => value === null ? 'Unavailable' :
    new Intl.NumberFormat('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + ' kWh';
  const money = (value: number | null) => value === null ? 'Unavailable' : naira(Math.round(value * 100));
  const rate = (value: number | null) => value === null ? null : naira(Math.round(value * 100));
</script>

<div class="meter-cards">
  {#each meters as meter (meter.digitalNumber)}
    {@const number = encodeURIComponent(meter.digitalNumber)}
    {@const summary = summaries.get(meter.digitalNumber)}
    {@const balance = summary?.balance ?? null}
    <article class="meter-card">
      <div class="meter-heading">
        <div class="meter-icon"><Gauge size={21} aria-hidden="true" /></div>
        <div class="meter-title"><h2>{meter.customerName || 'Electricity meter'}</h2><p>Meter {meterLabel(meters, meter.digitalNumber)}{meter.active ? '' : ' · Assignment ended'}</p></div>
      </div>

      {#if meter.active}
        {#if usageMeter === meter.digitalNumber}
          <UsageChart {activity} {window} number={meter.digitalNumber} showDetails={selected === meter.digitalNumber} />
        {:else}
          <a href={'/?tab=meters&usageMeter=' + number + '#usage'}>Show usage chart</a>
        {/if}
        <section class="energy-card" aria-label="Available energy and account balance">
          <p class="energy-label">Available energy</p>
          <strong class="energy-value">{energy(balance?.units ?? null)}</strong>
          {#if balance?.unitsSource === 'provider'}
            <p class="energy-caption">Remaining energy reported by your metering provider</p>
          {:else if balance?.unitsSource === 'derived_from_monetary_balance'}
            <p class="energy-caption">Estimated equivalent of remaining credit</p>
          {:else}
            <p class="energy-caption">Remaining energy is unavailable</p>
          {/if}
          {#if balance?.unitsSource === 'derived_from_monetary_balance' && rate(balance.tariff)}
            <p class="energy-rate">Based on {rate(balance.tariff)} per kWh</p>
          {/if}
          <div class="balance-divider"></div>
          <div class="balance-row"><span>Latest balance</span><strong>{money(balance?.amount ?? null)}</strong></div>
          {#if balance}
            <p class="updated">Updated {timestamp(balance.retrievedAt)}{balance.sourceAvailable ? '' : ' · Last available balance'}</p>
          {:else}
            <p class="updated">Latest balance unavailable</p>
          {/if}
        </section>

        {#if summary?.announcements?.length}
          {@const items = summary.announcements}
          {@const index = Math.min(announcementIndex[number] ?? 0, items.length - 1)}
          {@const post = items[index]}
          <section class="announcements" aria-label="Announcements">
            <div class="announcement-header">
              <span class="announcement-icon"><Megaphone size={19} aria-hidden="true"/></span>
              <strong>Announcements</strong>
              {#if items.length > 1}
                <div class="navigation">
                  <button disabled={!index} aria-label="Newer announcement" onclick={() => announcementIndex[number] = index - 1}><ChevronLeft size={17}/></button>
                  <span>{index + 1} / {items.length}</span>
                  <button disabled={index === items.length - 1} aria-label="Older announcement" onclick={() => announcementIndex[number] = index + 1}><ChevronRight size={17}/></button>
                </div>
              {/if}
            </div>
            <div aria-live="polite">
              <h3>{post.title}</h3>
              <p>{post.message}</p>
              <div class="announcement-footer">
                <small>{timestamp(post.publishedAt)}</small>
                {#if post.caseId}<a href={'/?tab=support&case=' + post.caseId}>Read and reply <ArrowRight size={15}/></a>{/if}
              </div>
            </div>
          </section>
        {/if}
        {#if summary?.openOrder}
          {@const order = summary.openOrder}
          <div class="open-order">
            <div><strong>{naira(order.amountKobo)}</strong><p>{purchaseStates[order.state]}</p></div>
            <a class="primary" href={'/?order=' + encodeURIComponent(order.id)}>
              {awaitingCustomer(order) ? 'Resume top-up' : 'Track payment'} <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        {/if}
      {/if}

      <div class="actions meter-detail">
        <a href={'/?tab=reports&report=usage&meter=' + number + (usageMeter===meter.digitalNumber ? '&'+new URLSearchParams({from:window.from,to:window.to,group:window.group}) : '')}>View usage</a>
        <a href={'/?tab=meters&meter=' + number + '#meter-details'} aria-current={selected === meter.digitalNumber ? 'location' : undefined}>View meter details</a>
      </div>
    </article>
  {:else}
    <p>Your assigned meters will appear here.</p>
  {/each}
</div>
<a class="add" href="/?tab=settings#add-meter">Add another meter</a>

<style>
  .meter-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 1rem; }
  .meter-card { min-width: 0; display: grid; align-content: start; gap: .9rem; border: 1px solid var(--line); background: white; padding: 1.2rem; border-radius: 1rem; }
  h2, p { margin: 0; overflow-wrap: anywhere; }
  h2 { color: var(--navy); font-size: 1.12rem; }
  p { color: var(--muted); font-size: var(--type-body); }
  .meter-heading, .actions { display: flex; flex-wrap: wrap; gap: .65rem; align-items: center; }
  .meter-heading { flex-wrap: nowrap; }
  .meter-title { min-width: 0; }
  .meter-title p { font-size: var(--type-small); }
  .meter-icon { flex: 0 0 auto; display: grid; place-items: center; height: 2.5rem; width: 2.5rem; background: #e6f0ff; color: var(--blue); border-radius: .6rem; }
  .energy-card { min-width: 0; padding: 1.15rem 1.25rem; border-radius: .9rem; color: white; background: linear-gradient(130deg, #0068ff 0%, #0058d6 55%, #001d46 100%); }
  .energy-card p { color: #d9eaff; }
  .energy-label { font-size: var(--type-small); font-weight: 700; letter-spacing: .035em; }
  .energy-value { display: block; margin: .2rem 0; font-size: clamp(2rem, 6vw, 2.75rem); line-height: 1.15; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .energy-caption { font-size: var(--type-small); }
  .energy-rate { margin-top: .2rem; font-size: var(--type-meta); }
  .balance-divider { height: 1px; margin: .85rem 0 .65rem; background: #ffffff45; }
  .balance-row { display: grid; justify-items: end; text-align: right; gap: .2rem; }
  .balance-row span { color: #d9eaff; font-size: var(--type-small); }
  .balance-row strong { font-size: clamp(1.2rem, 4vw, 1.5rem); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .updated { text-align: right; margin-top: .25rem; font-size: var(--type-meta); }
  .announcements { background: #f5f9ff; border:1px solid #d0e2fb; border-radius:.9rem; padding:1rem 1.15rem; min-width:0; }
  .announcement-header,.announcement-footer,.navigation,.announcement-footer a { display:flex; gap:.5rem; align-items:center; flex-wrap:wrap; }
  .announcement-header { color:var(--blue); font-size:var(--type-small); }
  .announcement-icon { display:grid; place-items:center; width:2rem; height:2rem; border-radius:.6rem; background:#dfecff; }
  .navigation { margin-left:auto; font-variant-numeric:tabular-nums; }
  .navigation button { background:white; border:1px solid var(--line); color:var(--blue); border-radius:.5rem; width:2.25rem; height:2.25rem; display:grid; place-items:center; cursor:pointer; }
  .navigation button:disabled { opacity:.45; cursor:default; }
  .announcements h3 { color:var(--navy); margin:.65rem 0 .25rem; font-size:1.08rem; overflow-wrap:anywhere; }
  .announcements p { white-space:pre-wrap; }
  .announcements:has(a) p { display:-webkit-box; -webkit-line-clamp:3; line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
  .announcement-footer { margin-top:.75rem; justify-content:space-between; color:var(--muted); font-size:var(--type-small); }
  .announcement-footer a { font-weight:650; text-decoration:none; }
  .open-order { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .7rem; background: var(--soft); border-radius: .6rem; padding: .7rem; }
  .primary { display: inline-flex; align-items: center; gap: .4rem; padding: .55rem .75rem; border-radius: .55rem; background: var(--action); color: white; text-decoration: none; font-weight: 680; }
  .meter-detail { border-top: 1px solid var(--line); padding-top: .7rem; }
  .add { display: inline-block; margin: .9rem 0 1.2rem; }
  @media (max-width: 360px) {
    .meter-card { padding: 1rem; }
    .energy-card { padding: 1rem; }
  }
</style>
