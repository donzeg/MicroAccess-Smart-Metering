<script lang="ts">
  import { formatDateTime, formatNaira } from '#lib/format.js';
  import { portalAlertHref, type PortalAlert, type PortalFinance, type PortalWorkspace, type PortalCase, type PortalMessage } from '#lib/portalOperations.js';

  let { view,workspace,finance,alerts,thread }: {
    view: string; workspace: PortalWorkspace; finance: PortalFinance | null; alerts: PortalAlert[];
    thread: { case: PortalCase; messages: PortalMessage[] } | null;
  } = $props();
  const caseStatus: Record<string,string> = { open: 'Open', waiting_customer: 'Waiting for customer', resolved: 'Resolved' };
  const noticeKinds = { maintenance: 'Maintenance', outage: 'Confirmed outage', restored: 'Service restored', tariff: 'Tariff change' };
</script>

{#if view === 'finance' && finance}
  <section class="panel">
    <h2>Bank reconciliation</h2>
    <form method="GET" class="row">
      <input type="hidden" name="view" value="finance" />
      <label>Banking day (WAT)<input type="date" name="date" value={finance.date} required /></label>
      <button type="submit">View day</button>
    </form>
    <form method="POST" action={'?/operation&view=finance&date=' + finance.date} enctype="multipart/form-data" class="row">
      <input type="hidden" name="operation" value="finance/import" />
      <label>Collection account deposits (CSV)<input type="file" name="file" accept=".csv,text/csv" required /></label>
      <button type="submit">Import bank deposits</button>
    </form>
    <p>Use deposit rows only. Include Date (YYYY-MM-DD), Reference, Amount (NGN) and Sender. MSM compares deposits with reported transfers and shows the confirmed SteamaCo transaction when available.</p>
    {#if finance.deposits.length}
      <div class="table"><table><thead><tr><th>Bank deposit</th><th>Amount</th><th>Sender</th><th>Match</th><th>SteamaCo transaction</th></tr></thead>
        <tbody>{#each finance.deposits as entry (entry.id)}
          <tr><td>{entry.reference}<small>{entry.bank_name} ending {entry.account_ending}</small></td>
            <td>{formatNaira(entry.amount_kobo / 100)}</td><td>{entry.payer}</td><td>{entry.result}
              {#if entry.order_id}<small><a href={'/prepaid-purchases?id=' + entry.order_id}>{entry.order_reference}</a></small>{/if}
            </td><td>{entry.provider_transaction_id ?? '—'}</td></tr>
        {/each}</tbody></table></div>
    {:else}<p>No deposits imported for this banking day.</p>{/if}
  </section>
  <section class="panel">
    <h2>Orders without a matching bank deposit</h2>
    {#each finance.unmatchedOrders as order (order.id)}
      <div class="split"><a href={'/prepaid-purchases?id=' + order.id}>{order.reference}</a><span>{formatNaira(order.amount_kobo / 100)} · {order.status.replaceAll('_',' ')}</span></div>
    {:else}<p>No unmatched orders for this banking day.</p>{/each}
  </section>
  <section class="panel">
    <h2>Daily close</h2>
    {#if finance.close}
      <p>Recorded by {finance.close.actor} on {formatDateTime(finance.close.closed_at)} WAT.</p>
      <p>{finance.close.note}</p>
      <p>The saved close records {finance.close.snapshot.deposits.length} deposits and {finance.close.snapshot.unmatchedOrders.length} orders without a matching deposit.</p>
    {:else if finance.deposits.length}
      <form method="POST" action={'?/operation&view=finance&date=' + finance.date} class="stack">
        <input type="hidden" name="operation" value="finance/close" /><input type="hidden" name="date" value={finance.date} />
        <label>Closing note and any unresolved differences<textarea name="note" rows="3" minlength="3" maxlength="2000" required></textarea></label>
        <button type="submit">Record daily close</button>
      </form>
    {:else}<p>Import a bank statement to record the reconciliation for this day.</p>{/if}
  </section>
{:else if view === 'support'}
  <section class="panel">
    <h2>Customer support cases</h2>
    {#each workspace.cases as item (item.id)}
      <div class="split"><a href={'?view=support&case=' + item.id}>{item.subject}</a>
        <span>{item.email} · {item.digital_number} · {caseStatus[item.status]}</span></div>
    {:else}<p>No cases to review.</p>{/each}
  </section>
  {#if thread}
    <section class="panel">
      <h2>{thread.case.subject}</h2>
      <p>{thread.case.email} · Meter {thread.case.digital_number}</p>
      {#if thread.case.order_id && workspace.access.finance}<a href={'/prepaid-purchases?id=' + thread.case.order_id}>{thread.case.order_reference}</a>
      {:else if thread.case.order_reference}<p>{thread.case.order_reference}</p>{/if}
      {#each thread.messages as item (item.id)}
        <article><strong>{item.from_staff ? 'MicroAccess' : 'Customer'}</strong><small>{formatDateTime(item.created_at)} WAT</small>
          <p>{item.message}</p>
          {#if item.file_type}<a href={'/prepaid-purchases/file/' + thread.case.id + '/' + item.id}>Download attachment</a>{/if}</article>
      {/each}
      <form method="POST" action={'?/operation&view=support&case=' + thread.case.id} class="stack">
        <input type="hidden" name="operation" value="cases/reply" /><input type="hidden" name="id" value={thread.case.id} />
        <label>Reply<textarea name="message" rows="4" minlength="3" maxlength="2000" required></textarea></label>
        <label>Case status<select name="status" value={thread.case.status}>
          {#each Object.entries(caseStatus) as [key,label] (key)}<option value={key}>{label}</option>{/each}
        </select></label>
        <button type="submit">Send reply</button>
      </form>
    </section>
  {/if}
{:else if view === 'notices'}
  <section class="panel">
    <h2>Publish a customer notice</h2>
    <form method="POST" action="?/operation&view=notices" class="stack">
      <input type="hidden" name="operation" value="notices" />
      <label>Notice type<select name="kind">
        {#each Object.entries(noticeKinds) as [key,label] (key)}<option value={key}>{label}</option>{/each}
      </select></label>
      <label>Site<select name="site"><option value="">All sites or single meter</option>
        {#each workspace.sites as site (site)}<option value={site}>{site}</option>{/each}
      </select></label>
      <label>Issued meter number (optional)<input name="digitalNumber" maxlength="32" placeholder="Use for a notice to one meter" /></label>
      <label>Effective date and time (WAT)<input type="datetime-local" name="effectiveAt" required /></label>
      <label>Title<input name="title" minlength="3" maxlength="120" required /></label>
      <label>Message<textarea name="message" rows="4" minlength="3" maxlength="2000" required></textarea></label>
      <button type="submit">Publish notice</button>
    </form>
  </section>
  <section class="panel">
    <h2>Published notices</h2>
    {#each workspace.notices as item (item.id)}
      <div class="split"><strong>{item.title}</strong>
        <span>{item.digital_number ?? item.site_name ?? 'All active meters'} · {formatDateTime(item.effective_at)} WAT · {item.published_by}</span></div>
    {:else}<p>No customer notices have been published.</p>{/each}
  </section>
{:else if view === 'refunds'}
  <section class="panel">
    <h2>Refund and reversal register</h2>
    <p>Open a case from a paid order. Record the outgoing bank transfer and the SteamaCo reversal as separate entries.</p>
    {#each workspace.refunds as item (item.order_id)}
      <details><summary>{item.reference} · {formatNaira(item.amount_kobo / 100)}</summary>
        <p>{item.reason} · Opened by {item.opened_by}</p>
        <p>Bank refund approval · {item.bank_approval ?? 'Unrequested'} · Meter reversal approval · {item.meter_approval ?? 'Unrequested'}</p>
        {#if workspace.access.review}
          {#each [{kind:'bank',state:item.bank_approval,label:'Request bank refund',available:!item.bank_returned_at},
            {kind:'meter',state:item.meter_approval,label:'Request meter reversal',available:!!item.provider_transaction_id && !item.reversed_at}] as option}
            {#if option.available && !['approved','pending'].includes(option.state ?? '')}
              <form method="POST" action="?/operation&view=refunds" class="row">
                <input type="hidden" name="operation" value="refunds/open" /><input type="hidden" name="kind" value={option.kind} /><input type="hidden" name="id" value={item.order_id} />
                <label>Reason<input name="reason" minlength="3" maxlength="2000" required /></label>
                <button type="submit">{option.label}</button>
              </form>
            {/if}
          {/each}
        {/if}
        {#if item.bank_reference}<p>Bank refund {item.bank_reference} recorded {item.bank_returned_at ? formatDateTime(item.bank_returned_at) + ' WAT' : ''}.</p>
        {:else if workspace.access.review && item.bank_approval==='approved' && (item.status==='refund_hold' || item.reversed_at)}
          <form method="POST" action="?/operation&view=refunds" class="row">
            <input type="hidden" name="operation" value="refunds/record" /><input type="hidden" name="kind" value="bank" /><input type="hidden" name="id" value={item.order_id} />
            <label>Outgoing bank reference<input name="reference" maxlength="120" required /></label>
            <label>Amount returned (₦)<input type="number" name="amount" min=".01" step=".01" required /></label>
            <label class="check"><input type="checkbox" name="verified" required />I verified the refund in the bank statement.</label>
            <button type="submit">Record bank refund</button>
          </form>
        {/if}
        {#if item.reversal_id}<p>SteamaCo reversal {item.reversal_id} confirmed.</p>
        {:else if workspace.access.review && item.provider_transaction_id && item.meter_approval==='approved'}
          <form method="POST" action="?/operation&view=refunds" class="row">
            <input type="hidden" name="operation" value="refunds/record" /><input type="hidden" name="kind" value="meter" /><input type="hidden" name="id" value={item.order_id} />
            <label>SteamaCo reversal transaction ID<input name="reference" inputmode="numeric" pattern={'[0-9]+'} required /></label>
            <label class="check"><input type="checkbox" name="verified" required />Check this reversal against the original credit.</label>
            <button type="submit">Verify reversal</button>
          </form>
        {/if}
      </details>
    {:else}<p>No refund or reversal cases.</p>{/each}
  </section>
{:else if view === 'alerts'}
  <section class="panel">
    <h2>Customer operations alerts</h2>
    {#each alerts as item, index (index)}
      <div class="split"><strong>{item.reason}</strong>
        {#if item.kind === 'delivery' || (item.kind === 'meter' && !workspace.access.buildings)}<span>{item.label}</span>
        {:else}<a href={portalAlertHref(item)}>{item.label}</a>{/if}
      </div>
    {:else}<p>No customer operations alerts need attention.</p>{/each}
  </section>
{/if}

<style>
  .panel { display: grid; gap: .75rem; padding: 1rem; margin-bottom: .8rem; border: 1px solid var(--line); border-radius: .9rem; background: var(--surface); }
  .table { overflow: auto; } table { width: 100%; min-width: 38rem; border-collapse: collapse; }
  th,td { text-align: left; padding: .55rem; border-bottom: 1px solid var(--line-soft); overflow-wrap: anywhere; }
  h2,p { margin: 0; } h2 { color: var(--navy); font-size: 1.05rem; }
  p,small,label,span { color: var(--text-muted); font-size: .84rem; } small { display: block; }
  p { white-space: pre-wrap; overflow-wrap: anywhere; } article,details,.split { border-top: 1px solid var(--line-soft); padding: .55rem 0; }
  summary { cursor: pointer; font-weight: 700; margin-bottom: .45rem; }
  .split,.row { display: flex; flex-wrap: wrap; gap: .65rem; align-items: end; } .split { justify-content: space-between; align-items: center; }
  .stack,label { display: grid; gap: .3rem; } .stack { gap: .65rem; }
  .check { display: flex; align-items: center; gap: .45rem; }
  input:not([type=checkbox]),select,textarea,button { color: var(--text); background: var(--surface-soft); border: 1px solid var(--line); padding: .45rem .6rem; border-radius: .55rem; min-height: 2.55rem; font: inherit; }
  button { width: fit-content; color: white; background: var(--action); font-weight: 700; cursor: pointer; }
</style>
