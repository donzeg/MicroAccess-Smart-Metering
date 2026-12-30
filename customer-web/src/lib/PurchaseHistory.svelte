<script lang="ts">
  import { ArrowLeft, ArrowRight, Download } from '@lucide/svelte';
  import { historyStatuses, meterLabel, naira, purchaseStates, timestamp,
    type AssignedMeter, type PurchaseFilters, type PurchaseHistory } from './portal.js';

  let { filters, history, meters }: { filters: PurchaseFilters; history: PurchaseHistory | null; meters: AssignedMeter[] } = $props();

  function historyLink(page: number) {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    params.set('tab', 'history');
    if (page > 1) params.set('page', String(page));
    return '/?' + params;
  }
</script>

<form method="GET" action="/" class="filters">
  <input type="hidden" name="tab" value="history" />
  <label class="reference">Purchase reference
    <input type="search" name="reference" value={filters.reference} maxlength="120" placeholder="Search by reference" />
  </label>
  <div class="control">
    <label for="history-meter">Meter</label>
    <select id="history-meter" name="meter" value={filters.meter}>
      <option value="">All meters</option>
      {#each meters as meter (meter.digitalNumber)}
        <option value={meter.digitalNumber}>{meterLabel(meters, meter.digitalNumber)}</option>
      {/each}
    </select>
  </div>
  <div class="control">
    <label for="history-status">Status</label>
    <select id="history-status" name="status" value={filters.status}>
      <option value="">All statuses</option>
      {#each Object.entries(historyStatuses) as [value, label] (value)}<option {value}>{label}</option>{/each}
    </select>
  </div>
  <label>From <input type="date" name="from" value={filters.from} /></label>
  <label>To <input type="date" name="to" value={filters.to} /></label>
  <div class="actions">
    <button type="submit">Apply filters</button>
    {#if Object.values(filters).some(Boolean)}<a href="/?tab=history">Clear filters</a>{/if}
  </div>
</form>

{#if history}
  <div class="history-list">
    {#each history.orders as order (order.id)}
      {@const id = encodeURIComponent(order.id)}
      <article>
        <div class="summary">
          <div>
            <h2>{naira(order.amountKobo)} <span class:credited={order.state === 'credited'}>{purchaseStates[order.state]}</span></h2>
            <p>Meter {meterLabel(meters, order.digitalNumber)} · {timestamp(order.createdAt)}</p>
            <p class="reference-text">{order.reference}</p>
          </div>
          <a class="details" href={'/?order=' + id}>View purchase <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
        <div class="actions purchase-links">
          {#if order.state === 'credited'}
            <a href={'/download/orders/' + id + '/receipt'}><Download size={17} aria-hidden="true" /> Download receipt</a>
          {/if}
          <a href={'/?tab=support&purchase=' + id}>Get help with this purchase</a>
        </div>
      </article>
    {:else}
      <p class="empty">{Object.values(filters).some(Boolean) ? 'No purchases match these filters.' : 'No purchases on this page.'}</p>
    {/each}
  </div>
  {#if history.page > 1 || history.hasMore}
    <nav class="pagination" aria-label="Purchase history pages">
      {#if history.page > 1}<a href={historyLink(history.page - 1)}><ArrowLeft size={16} aria-hidden="true" /> Previous</a>{/if}
      <span>Page {history.page}</span>
      {#if history.hasMore}<a href={historyLink(history.page + 1)}>Next <ArrowRight size={16} aria-hidden="true" /></a>{/if}
    </nav>
  {/if}
{/if}

<style>
  .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); align-items: end; gap: .75rem; padding: 1rem; border: 1px solid var(--line); background: white; border-radius: .9rem; margin-bottom: 1rem; }
  .reference { grid-column: span 2; }
  label, .control { min-width: 0; display: grid; gap: .3rem; color: var(--navy); font-weight: 650; }
  input, select { min-width: 0; width: 100%; min-height: 2.65rem; border: 1px solid #a9bfd9; color: var(--navy); background: var(--soft); border-radius: .55rem; padding: .55rem; font: inherit; font-weight: 400; }
  button { padding: .55rem .8rem; min-height: 2.65rem; border: 0; border-radius: .55rem; color: #fff; background: var(--action); font-weight: 650; cursor: pointer; }
  .history-list { display: grid; gap: .7rem; }
  article, .empty { background: white; border: 1px solid var(--line); border-radius: .8rem; padding: 1rem; overflow-wrap: anywhere; }
  h2, p { margin: 0; }
  h2 { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .65rem; color: var(--navy); font-size: 1.15rem; }
  h2 span { background: #e6f0ff; padding: .24rem .53rem; font-size: var(--type-small); border-radius: .4rem; }
  h2 span.credited { background: var(--light-green); color: var(--green); }
  p { color: var(--muted); }
  .summary, .actions, .pagination { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem 1rem; }
  .summary { justify-content: space-between; }
  .summary p { margin-top: .32rem; }
  .reference-text { font-size: var(--type-body); }
  .purchase-links { margin-top: .65rem; padding-top: .6rem; border-top: 1px solid var(--line); }
  a { display: inline-flex; align-items: center; gap: .3rem; }
  .details { font-weight: 680; }
  .pagination { margin-top: 1rem; justify-content: center; }
  @media (max-width: 405px) { .reference { grid-column: 1 / -1; } }
</style>
