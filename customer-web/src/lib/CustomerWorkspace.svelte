<script lang="ts">
  import PdfActions from './PdfActions.svelte';
  import { caseStatus, meterLabel, naira, reportViews, type Activity, type AssignedMeter, type Inbox, type Order,
    type ReceiptList, type ReportView, type SupportCase, type SupportMessage } from './portal.js';

  let { tab, report, receipts, meters, selected, activity, inbox, cases, thread, supportOrder, from, to, group, addMeterInput }: {
    tab: string; report: ReportView; receipts: ReceiptList | null; meters: AssignedMeter[]; selected: string | null; activity: Activity | null; inbox: Inbox | null;
    cases: SupportCase[]; thread: { case: SupportCase; messages: SupportMessage[] } | null;
    supportOrder: Order | null; from: string; to: string; group: string; addMeterInput?: string;
  } = $props();
  const timestamp = (value: string) => new Intl.DateTimeFormat('en-NG',{
    timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short'
  }).format(new Date(value)) + ' WAT';
  const money = (value: number | null) => value === null ? 'Unavailable' : naira(Math.round(value * 100));
  let meter = $derived(meters.find(item => item.digitalNumber === selected));
  let activeMeters = $derived(meters.filter(item => item.active));
  let alertsMeter = $derived(activeMeters.find(item => item.digitalNumber === selected) ?? activeMeters[0]);
  let displayFrom = $derived(from || activity?.range?.from || receipts?.range.from || '');
  let displayTo = $derived(to || activity?.range?.to || receipts?.range.to || '');
  let dates = $derived(new URLSearchParams({ ...(displayFrom ? { from: displayFrom } : {}), ...(displayTo ? { to: displayTo } : {}) }));
  function reportUrl(view: ReportView) {
    const params = new URLSearchParams(dates);
    params.set('tab', 'reports');
    params.set('report', view);
    if (selected) params.set('meter', selected);
    if (group !== 'day') params.set('group', group);
    return '/?' + params.toString();
  }
  let activityPath = $derived(meter ? '/download/meters/' + encodeURIComponent(meter.digitalNumber) + '/activity' : '');
  let usageQuery = $derived(new URLSearchParams({ ...Object.fromEntries(dates), report: 'usage', group }));
  const grouping = { day: 'Daily', week: 'Weekly', month: 'Monthly' };
  const submitSelection = (event: Event & { currentTarget: HTMLSelectElement }) => event.currentTarget.form?.requestSubmit();
</script>

{#if tab === 'reports'}
  <nav class="report-tabs" aria-label="Reports and receipts">
    {#each reportViews as view (view.key)}
      <a href={reportUrl(view.key)} aria-current={view.key === report ? 'page' : undefined}>{view.label}</a>
    {/each}
  </nav>
{/if}

{#if tab === 'meters' || tab === 'reports'}
  <section class="panel">
    <h2>{tab === 'meters' ? 'Meter dashboard' : 'Filters'}</h2>
    {#if meters.length}
      <form method="GET" action={tab === 'meters' ? '/' : '/#meter-activity'} class="row">
        <input type="hidden" name="tab" value={tab} />
        {#if tab === 'reports'}<input type="hidden" name="report" value={report} />{/if}
        <div class="control">
          <label for="activity-meter">Meter</label>
          <select id="activity-meter" name="meter" value={selected ?? ''} onchange={tab === 'meters' ? submitSelection : undefined}>
            {#each meters as item (item.digitalNumber)}
              <option value={item.digitalNumber}>{meterLabel(meters, item.digitalNumber)}{item.active ? '' : ' · ended'}</option>
            {/each}
          </select>
        </div>
        {#if tab === 'meters'}
          <noscript><button type="submit">Show meter</button></noscript>
        {:else}
          <label>From<input type="date" name="from" value={displayFrom} /></label>
          <label>To<input type="date" name="to" value={displayTo} /></label>
          {#if report === 'usage'}
            <div class="control">
              <label for="usage-group">Group by</label>
              <select id="usage-group" name="group" value={group}>
                <option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
              </select>
            </div>
          {/if}
          <button type="submit">Apply filters</button>
        {/if}
      </form>
    {:else}
      <p>Your assigned meters will appear here.</p>
    {/if}
  </section>
  {#if activity && meter}
    {#if tab === 'meters'}
      <section class="panel">
        <h2>Metering profile</h2>
        <dl class="profile">
          <div><dt>Account name</dt><dd>{meter.customerName}</dd></div>
          <div><dt>Issued meter number</dt><dd>{meter.digitalNumber}</dd></div>
        </dl>
        {#if meter.occupancyTo}<p>Assignment ended {timestamp(meter.occupancyTo)}.</p>{/if}
        {#if activity.balance}
          {@const balance = activity.balance}
          <dl class="cards">
            <div><dt>Latest balance</dt><dd>{money(balance.amount)}</dd></div>
            <div><dt>{balance.unitsSource === 'provider' ? 'Remaining electricity' : 'Estimated electricity remaining'}</dt>
              <dd>{balance.units === null ? 'Unavailable' : balance.units.toLocaleString('en-NG') + ' kWh'}</dd></div>
            <div><dt>Tariff</dt><dd>{balance.tariff === null ? 'Unavailable' : money(balance.tariff) + '/kWh'}</dd></div>
            <div><dt>Latest top-up in the retrieved ledger</dt><dd>{activity.lastTopUp ? money(activity.lastTopUp.amount) : 'Unavailable'}</dd>
              {#if activity.lastTopUp}<small>{timestamp(activity.lastTopUp.timestamp)}</small>{/if}</div>
          </dl>
          <p>Balance retrieved {timestamp(balance.retrievedAt)}{balance.sourceAvailable === false ? ' · latest available balance' : ''}</p>
        {:else if meter.active}<p>The current balance is unavailable.</p>{/if}
        <p>Latest reading {activity.latestReading ? timestamp(activity.latestReading) : 'unavailable'}.</p>
        <div class="line">
          {#if meter.active}
            <a href={'/?tab=purchase&meter=' + encodeURIComponent(meter.digitalNumber)}>Buy credit for this meter</a>
            <a href={'/?tab=settings&meter=' + encodeURIComponent(meter.digitalNumber) + '#low-balance'}>Manage low-balance alert</a>
          {/if}
          <a href={'/?tab=support&meter=' + encodeURIComponent(meter.digitalNumber)}>Get support for this meter</a>
        </div>
      </section>
    {:else if report === 'usage'}
      <section class="panel" id="meter-activity">
        <div class="panel-heading">
          <h2>Recorded consumption</h2>
          <PdfActions path={activityPath} query={usageQuery} label="usage report" />
        </div>
        <p>{grouping[group as keyof typeof grouping] ?? 'Daily'} · Meter {meterLabel(meters, meter.digitalNumber)} · {displayFrom} to {displayTo}</p>
        <p>Latest reading {activity.latestReading ? timestamp(activity.latestReading) : 'unavailable'}.</p>
        <p>Periods with missing readings may include only part of your usage. Weeks start on Monday.</p>
        {#if activity.usage.length}
          <div class="table"><table><thead><tr><th>Period</th><th>Recorded kWh</th><th>Readings</th><th>Coverage</th></tr></thead>
            <tbody>{#each activity.usage as item (item.period)}
              <tr><td>{item.period}</td><td>{item.kwh ?? '—'}</td><td>{item.readings}</td><td>{item.readings === 0 ? 'No readings' : item.partial ? 'Partial' : 'Recorded'}</td></tr>
            {/each}</tbody></table></div>
        {:else}<p>Meter readings are unavailable for this period.</p>{/if}
      </section>
    {:else}
      <section class="panel" id="meter-activity">
        <div class="panel-heading">
          <h2>Meter statement</h2>
          <PdfActions path={activityPath} query={dates} label="meter statement" />
        </div>
        <p>Meter {meterLabel(meters, meter.digitalNumber)} · {displayFrom} to {displayTo}</p>
        {#if activity.statementStatus === 'last_available'}<p>Showing the most recently available account data.</p>{/if}
        {#if activity.statement.length}
          <div class="table">
            <table>
              <thead><tr><th>Date</th><th>Entry</th><th>Purchase reference</th><th>Amount</th><th>Running balance</th></tr></thead>
              <tbody>
                {#each activity.statement as row, index (index)}
                  <tr><td>{timestamp(row.timestamp)}</td><td>{row.description}</td>
                    <td>{row.purchaseReference ?? '—'}</td><td>{money(row.amount)}</td><td>{money(row.accountBalance)}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else if activity.statementStatus === 'unavailable'}
          <p>Account transactions are temporarily unavailable.</p>
        {:else}
          <p>No available statement entries in this period.</p>
        {/if}
      </section>
    {/if}
  {:else if report === 'receipts' && receipts && meter}
    <section class="panel" id="meter-activity">
      <h2>Purchase receipts</h2>
      <p>Meter {meterLabel(meters, meter.digitalNumber)} · {displayFrom} to {displayTo}</p>
      {#each receipts.orders as order (order.id)}
        <article class="entry">
          <div class="panel-heading">
            <strong>{naira(order.amountKobo)}</strong>
            <small>{timestamp(order.creditedAt ?? order.createdAt)}</small>
          </div>
          <a href={'/?order=' + order.id}>{order.reference}</a>
          <PdfActions path={'/download/orders/' + order.id + '/receipt'} label={'receipt ' + order.reference} />
        </article>
      {:else}
        <p>No completed purchases for this meter and period.</p>
      {/each}
    </section>
  {/if}
{:else if tab === 'settings'}
  <section class="panel" id="add-meter">
    <h2>Add another meter</h2>
    <form method="POST" action="?/addMeter&tab=settings#add-meter" class="row">
      <label>Issued meter number<input name="digitalNumber" maxlength="32" value={addMeterInput ?? ''}
        placeholder="Enter the full number" required /></label>
      <button type="submit">Add meter</button>
    </form>
  </section>
  {#if inbox}
    <section class="panel">
      <h2>Email preferences</h2>
      <p>Purchase and support updates are always sent to your registered email.</p>
      <form method="POST" action="?/preferences&tab=settings" class="stack">
        <label class="check"><input type="checkbox" name="optionalEmail" checked={inbox.preferences.optional_email} />Email me about low balances, reading delays and site notices</label>
        <label class="check"><input type="checkbox" name="monthlySummary" checked={inbox.preferences.monthly_summary} />Send me a monthly usage summary</label>
        <button type="submit">Save email preferences</button>
      </form>
    </section>
  {/if}
  {#if alertsMeter}
    <section class="panel" id="low-balance">
      <h2>Low-balance alert</h2>
      <form method="GET" action="/#low-balance" class="row">
        <input type="hidden" name="tab" value="settings" />
        <div class="control">
          <label for="alert-meter">Meter</label>
          <select id="alert-meter" name="meter" value={alertsMeter.digitalNumber} onchange={submitSelection}>
            {#each activeMeters as item (item.digitalNumber)}
              <option value={item.digitalNumber}>{meterLabel(meters, item.digitalNumber)}</option>
            {/each}
          </select>
        </div>
        <noscript><button type="submit">Show alert settings</button></noscript>
      </form>
      {#key alertsMeter.digitalNumber}
        <form method="POST" action={'?/threshold&tab=settings&meter=' + encodeURIComponent(alertsMeter.digitalNumber) + '#low-balance'} class="row">
          <input type="hidden" name="digitalNumber" value={alertsMeter.digitalNumber} />
          <label>Alert amount (₦)<input name="threshold" type="number" min="1" max="21474836.47" step=".01"
            aria-describedby="threshold-help" value={alertsMeter.lowBalanceKobo == null ? '' : alertsMeter.lowBalanceKobo / 100} /></label>
          <button type="submit">Save threshold</button>
        </form>
      {/key}
      <p id="threshold-help">Leave the amount blank to turn off the alert for this meter.</p>
    </section>
  {/if}
  {#if inbox}
    <section class="panel" id="notifications">
      <h2>Notifications</h2>
      {#each inbox.notices as item (item.id)}
        <article class="entry" class:unread={!item.read_at}>
          <strong>{item.title}</strong><small>{timestamp(item.created_at)}</small><p>{item.message}</p>
          <div class="line">
            {#if item.href}<a href={item.href === '/?tab=notifications' ? '/?tab=settings#notifications' : item.href}>View details</a>{/if}
            {#if !item.read_at}
              <form method="POST" action="?/readNotice&tab=settings#notifications"><input type="hidden" name="id" value={item.id} />
                <button type="submit" class="secondary">Mark as read</button></form>
            {/if}
          </div>
        </article>
      {:else}<p>You have no notifications yet.</p>{/each}
    </section>
  {/if}
{:else if tab === 'support'}
  <section class="panel">
    <h2>Support cases</h2>
    {#each cases as item (item.id)}
      <div class="line"><a href={'/?tab=support&case=' + item.id}>{item.subject}</a><span>{meterLabel(meters, item.digital_number)} · {caseStatus[item.status]}</span></div>
    {:else}<p>You have no support cases yet.</p>{/each}
  </section>
  {#if thread}
    <section class="panel">
      <div class="line"><h2>{thread.case.subject}</h2><span>{caseStatus[thread.case.status]}</span></div>
      {#each thread.messages as entry (entry.id)}
        <article class="entry"><strong>{entry.from_staff ? 'MicroAccess' : 'You'}</strong><small>{timestamp(entry.created_at)}</small>
          <p>{entry.message}</p>
          {#if entry.file_type}<a href={'/download/cases/' + thread.case.id + '/files/' + entry.id}>Download attachment</a>{/if}
        </article>
      {/each}
      {#if thread.case.status !== 'resolved'}
        <form method="POST" enctype="multipart/form-data" action={'?/supportReply&tab=support&case=' + thread.case.id} class="stack">
          <input type="hidden" name="caseId" value={thread.case.id} />
          <label>Reply<textarea name="message" rows="3" minlength="3" maxlength="2000" required></textarea></label>
          <label>Receipt or photo (optional)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg" /></label>
          <button type="submit">Send reply</button>
        </form>
      {/if}
    </section>
  {:else if meters.length}
    <section class="panel">
      <h2>Open a support case</h2>
      <form method="POST" enctype="multipart/form-data" action="?/support&tab=support" class="stack">
        {#if supportOrder}
          <p>Purchase {supportOrder.reference} · Meter {meterLabel(meters, supportOrder.digitalNumber)}</p>
          <input type="hidden" name="orderId" value={supportOrder.id} /><input type="hidden" name="digitalNumber" value={supportOrder.digitalNumber} />
        {:else}
          <label>Meter<select name="digitalNumber" value={selected ?? meters[0].digitalNumber}>
            {#each meters as item (item.digitalNumber)}<option value={item.digitalNumber}>{meterLabel(meters, item.digitalNumber)}</option>{/each}
          </select></label>
        {/if}
        <label>Subject<input name="subject" minlength="3" maxlength="120" required /></label>
        <label>What happened?<textarea name="message" rows="4" minlength="3" maxlength="2000" required></textarea></label>
        <label>Receipt or photo (optional, up to 480 KB)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg" /></label>
        <button type="submit">Open case</button>
      </form>
    </section>
  {/if}
{/if}

<style>
  .panel { padding: 1.2rem; margin-bottom: 1rem; background: white; border: 1px solid var(--line); border-radius: 1rem; display: grid; gap: .85rem; }
  h2,p,dl,dd { margin: 0; }
  h2 { color: var(--navy); font-size: 1.18rem; }
  p,small,dt { color: var(--muted); }
  .row,.line { display: flex; flex-wrap: wrap; align-items: end; gap: .7rem; }
  .line { align-items: center; }
  .stack { display: grid; gap: .65rem; }
  .panel-heading, .report-tabs { display: flex; gap: .65rem; flex-wrap: wrap; align-items: center; }
  .panel-heading { justify-content: space-between; }
  .report-tabs { margin: 0 0 .8rem; }
  .report-tabs a { border-radius: .55rem; padding: .4rem .55rem; text-decoration: none; }
  .report-tabs a[aria-current] { background: var(--soft); box-shadow: inset 0 -2px var(--action); font-weight: 720; }
  .profile { display: flex; flex-wrap: wrap; gap: .6rem 2rem; }
  .profile dd { font-size: 1rem; overflow-wrap: anywhere; }
  .cards { display: grid; gap: .7rem; grid-template-columns: repeat(auto-fit,minmax(10rem,1fr)); }
  .cards div,.entry { padding: .8rem; border: 1px solid var(--line); border-radius: .6rem; }
  dd { color: var(--navy); font-size: 1.15rem; font-weight: 720; }
  .entry { overflow-wrap: anywhere; display: grid; gap: .3rem; }
  .entry p { white-space: pre-wrap; }
  .entry.unread { border-left: 4px solid var(--action); background: var(--soft); }
  label, .control { display: grid; gap: .3rem; font-weight: 620; }
  .check { display: flex; align-items: center; gap: .5rem; }
  input:not([type=checkbox]),select,textarea,button { color: var(--navy); background: var(--soft); border: 1px solid var(--line); padding: .55rem; border-radius: .55rem; min-height: 2.6rem; font: inherit; }
  button { background: var(--action); color: white; cursor: pointer; width: fit-content; }
  button.secondary { color: var(--blue); background: white; }
  .table { overflow: auto; }
  table { width: 100%; min-width: 32rem; border-collapse: collapse; }
  th,td { text-align: left; padding: .55rem; border-bottom: 1px solid var(--line); }
</style>
