<script lang="ts">
  import AppShell from '#lib/components/AppShell.svelte';
  import { adminViews,changeLabels,purchaseAccess,roleLabels,summaryLabels,type StaffRole } from '#lib/administration.js';
  import type { PageProps } from './$types';
  let { data,form }:PageProps=$props();
  const money = (value:unknown) => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(Number(value)/100);
  const date = (value:string|null) => value ? new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',
    timeZone:'Africa/Lagos'}).format(new Date(value))+' WAT' : '—';
  const readable=(value:string)=>value.replaceAll('_',' ').replaceAll('.',' · ');
  const roleKeys=Object.keys(roleLabels) as StaffRole[];
  const reasons:Record<StaffRole,string> = { owner:'Approves business settings and assigns privileged roles.',
    admin:'Manages non-privileged staff, customers, sites and branding.',
    payments:'Matches transfers and requests refunds or reversals.',
    approver:'Decides financial requests submitted by another staff member.',
    operator:'Handles meter assignments, move-outs and customer notices.',
    support:'Handles support cases and resets customer sign-in sessions.',
    management:'Views performance and integration summaries.',
    audit:'Views activity history and operational summaries.' };
  const moneyMetrics=['payments','credits','refunds','reversals','receipts_expected','credit_gap','bank_deposits'];
</script>

<svelte:head><title>Administration | MicroAccess Smart Metering</title></svelte:head>

{#snippet reason(label='Reason for the change')}
  <label>{label}<input name="reason" minlength="3" maxlength="1000" required /></label>
{/snippet}

<AppShell active="administration" portalOnly={!data.workspace?.access.owner} allowAdministration allowPurchases={data.workspace ? purchaseAccess(data.workspace.access) : false}>
  <header class="title"><h1>Administration</h1>
    {#if data.workspace}<p>{data.workspace.access.actor} · {data.workspace.access.roles.map(role=>roleLabels[role]).join(', ')}</p>{/if}
  </header>
  {#if data.message || form?.message}<p class="panel problem" role="alert">{form?.message ?? data.message}</p>{/if}
  {#if form?.saved}<p class="panel" role="status">{form.saved}</p>{/if}
  {#if data.workspace}
    {@const w=data.workspace}
    {@const submit='?/save&view='+w.view+(w.site?'&site='+encodeURIComponent(w.site):'')}
    {@const global=w.access.sites===null}
    <nav class="tabs" aria-label="Administration">
      {#each Object.entries(adminViews) as [key,label]}
        {#if w.accessByView[key as keyof typeof adminViews]}<a class:selected={key===w.view} aria-current={key===w.view?'page':undefined}
          href={'/administration?view='+key}>{label}</a>{/if}
      {/each}
    </nav>
    {#if w.view==='overview' && w.summary}
      <form class="panel fields" method="GET">
        <input type="hidden" name="view" value="overview" />
        <label>Site<select name="site" value={w.site}><option value="">All assigned sites</option>
          {#each w.sites as site}<option value={site.key}>{site.display_name}</option>{/each}
        </select></label>
        <label>From (WAT)<input type="date" name="from" value={w.from} required /></label>
        <label>Through (WAT)<input type="date" name="to" value={w.to} required /></label>
        <button>Apply filters</button>
        <a class="action" href={'/administration/report?'+new URLSearchParams({site:w.site,from:w.from,to:w.to})}>Download summary CSV</a>
      </form>
      <section class="metrics" aria-label="Management figures">
        {#each Object.entries(summaryLabels).filter(([key])=>w.summary?.[key as keyof typeof summaryLabels] != null) as [key,label]}
          {@const value=w.summary[key as keyof typeof summaryLabels]}
          <article class="panel"><p>{label}</p><strong>{value == null ? '—' : moneyMetrics.includes(key) ? money(value) : Number(value).toLocaleString('en-NG')}</strong></article>
        {/each}
      </section>
      <section class="panel links">
        <h2>Follow up</h2>
        {#if w.access.finance}<a href="/prepaid-purchases?view=review">Payment review</a><a href="/prepaid-purchases?view=refunds">Refunds and reversals</a>{/if}
        {#if w.access.review && global}<a href="/prepaid-purchases?view=finance">Bank reconciliation</a>{/if}
        {#if w.access.support}<a href="/prepaid-purchases?view=support">Customer support cases</a>{/if}
        {#if w.access.buildings}<a href="/prepaid-purchases?view=meters">Meter assignments and move-outs</a><a href="/prepaid-purchases?view=notices">Customer notices</a>{/if}
        {#if w.accessByView.approvals}<a href="/administration?view=approvals">Approvals</a>{/if}
        {#if w.accessByView.integrations}<a href="/administration?view=integrations">Integration health</a>{/if}
        {#if w.access.owner}<a href="/executive">Executive overview</a>{/if}
      </section>
    {:else if w.view==='users'}
      {#if w.manageStaff}
        {#snippet staffForm(member?: NonNullable<typeof w.staff>[number])}
          <form method="POST" action={submit} class="staff-form">
            <input type="hidden" name="type" value="staff" />
            {#if member}<input type="hidden" name="username" value={member.username} />
            {:else}<label>Username<input name="username" required minlength="3" maxlength="64" autocomplete="off" /></label>{/if}
            <label>{member ? 'New password (optional)' : 'Initial password'}<input name="password" type="password" minlength="14" maxlength="128" required={!member} autocomplete="new-password" /></label>
            <fieldset><legend>Roles</legend>
              {#each roleKeys as role}
                {#if w.access.owner || !['owner','admin','payments','approver'].includes(role)}
                  <label class="check"><input type="checkbox" name="roles" value={role} checked={member?.permissions.includes(role) ?? false} />{roleLabels[role]}</label>
                {/if}
              {/each}
            </fieldset>
            <fieldset><legend>Site access</legend>
              {#if global}<label class="check"><input type="checkbox" name="allSites" checked={member?.sites===null} />All sites</label>{/if}
              {#each w.sites as site}
                <label class="check"><input type="checkbox" name="sites" value={site.key} checked={member?.sites?.includes(site.key) ?? false} />{site.display_name}</label>
              {:else}<p>Add a site in Sites & floors to grant site-specific access.</p>{/each}
            </fieldset>
            <label class="check"><input name="active" type="checkbox" checked={member?.active ?? true} />Account active</label>
            <button>{member ? 'Save staff access' : 'Create staff account'}</button>
          </form>
        {/snippet}
        <section class="panel">
          <h2>Staff accounts</h2>
          {#if w.ownerName}<p>{w.ownerName} · Owner · Current recovery account</p>{/if}
          <details><summary>Create a named staff account</summary>{@render staffForm()}</details>
          {#each w.staff ?? [] as member (member.username)}
            <details>
              <summary>{member.username} · {member.permissions.map(role=>roleLabels[role]).join(', ')} · {member.active?'Active':'Suspended'}</summary>
              {#if member.username===w.access.actor}<p>Another authorized administrator can update your access.</p>
              {:else}{@render staffForm(member)}{/if}
            </details>
          {/each}
          <details><summary>Role permissions</summary><dl>
            {#each roleKeys as role}<dt>{roleLabels[role]}</dt><dd>{reasons[role]}</dd>{/each}
          </dl></details>
        </section>
      {/if}
      <section class="panel">
        <h2>Customer access</h2>
        {#each w.customers ?? [] as customer}
          <details><summary>{customer.email} · {customer.site_name ?? 'Unassigned site'} · {customer.suspended?'Suspended':customer.registered?'Registered':'Invited'}</summary>
            <p>{customer.meters} active meter assignments</p>
            <form method="POST" action={submit} class="fields">
              <input type="hidden" name="type" value="customer-access" /><input type="hidden" name="email" value={customer.email} />
              <label>Account action<select name="accessAction"><option value="revoke">Sign out all sessions</option>
                {#if w.manageStaff}{#if customer.suspended}<option value="restore">Restore access</option>
                  {:else}<option value="suspend">Suspend sign-in</option>{/if}{/if}
              </select></label>
              {@render reason('Reason for the access change')}<button>Save customer access</button>
            </form>
          </details>
        {:else}<p>No customer accounts are visible in your assigned sites.</p>{/each}
      </section>
    {:else if w.view==='sites'}
      <section class="panel">
        <h2>Sites & floors</h2>
        {#if w.manageStaff || w.access.roles.includes('admin') || w.access.owner}
          {#if global}<details><summary>Add a site</summary>
            <form method="POST" action={submit} class="fields">
              <input type="hidden" name="type" value="sites" />
              <label>Site name in the meter inventory<input name="site" required maxlength="200" /></label>
              <label>Display name<input name="displayName" required maxlength="200" /></label>
              <label>Floor labels (one per line)<textarea name="floors" rows="3"></textarea></label>
              <button>Save site</button>
            </form>
          </details>{/if}
        {/if}
        {#each w.sites as site (site.key)}
          <details><summary>{site.display_name}{site.floors.length ? ' · '+site.floors.length+' floors' : ''}</summary>
            {#if w.access.roles.includes('admin') || w.access.owner}
              <form method="POST" action={submit} class="fields">
                <input type="hidden" name="type" value="sites" /><input type="hidden" name="site" value={site.site_name} />
                <label>Display name<input name="displayName" value={site.display_name} maxlength="200" required /></label>
                <label>Floor labels (one per line)<textarea name="floors" rows="3" value={site.floors.join('\n')}></textarea></label>
                <button>Save site</button>
              </form>
            {:else if site.floors.length}<p>{site.floors.join(' · ')}</p>{/if}
            <ul class="inventory">
              {#each (w.meters ?? []).filter(meter=>meter.siteName.toLowerCase()===site.key) as meter}
                <li>{meter.meterNumber} · {readable(meter.connectivity)} · {date(meter.lastReadingAt)}</li>
              {:else}<li>No meters returned by the inventory for this site.</li>{/each}
            </ul>
          </details>
        {/each}
        {#if w.inventoryAt}<small>Inventory retrieved {date(w.inventoryAt)}</small>{/if}
      </section>
    {:else if w.view==='settings'}
      {@const admin=w.access.owner || w.access.roles.includes('admin')}
      <section class="panel">
        <h2>Application settings</h2>
        {#if global && admin && w.brand}<details><summary>Customer branding</summary>
          <form method="POST" action={submit} enctype="multipart/form-data" class="fields">
            <input type="hidden" name="type" value="branding" />
            <label>Company name<input name="name" value={w.brand.name} minlength="3" maxlength="72" required /></label>
            <label>Business address<textarea name="address" value={w.brand.address} rows="4" minlength="8" maxlength="220" required></textarea></label>
            <label>New PNG logo<input name="logo" type="file" accept="image/png" /><small>Up to 175 KB and 1600 × 800 pixels</small></label>
            {@render reason()}<button>Save branding</button>
          </form>
        </details>{/if}
        {#if global && (admin || w.access.review) && w.policy}
          <details><summary>Manual payments and purchase limits</summary>
            <form method="POST" action={submit} class="fields">
              <input type="hidden" name="type" value="policy" />
              <label>Minimum purchase (₦)<input name="minimum" value={w.policy.minimumKobo/100} type="number" step=".01" min=".01" required /></label>
              <label>Maximum purchase (₦)<input name="maximum" value={w.policy.maximumKobo/100} type="number" step=".01" min=".01" required /></label>
              <label>Second approval above (₦)<input name="secondApproval" value={w.policy.secondApprovalKobo/100} type="number" step=".01" min=".01" required /></label>
              <label class="check"><input type="checkbox" name="manualEnabled" checked={w.policy.manualEnabled} />Allow manual transfers</label>
              <label class="check"><input type="checkbox" name="gatewayEnabled" checked={w.policy.gatewayEnabled} />Allow configured online gateway</label>
              {@render reason()}<button>Submit payment rules</button>
            </form>
          </details>
          <details><summary>Collection account</summary>
            {#if w.collection}<p>{w.collection.bankName} · {w.collection.accountName} · {w.collection.accountNumber}</p>{/if}
            <form method="POST" action={submit} class="fields">
              <input type="hidden" name="type" value="collection" />
              <label>Bank<input name="bankName" maxlength="200" required /></label>
              <label>Account name<input name="accountName" maxlength="200" required /></label>
              <label>Account number<input name="accountNumber" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" required /></label>
              {@render reason()}<button>Submit collection account</button>
            </form>
          </details>
        {/if}
        {#if global && admin}<details><summary>Customer email sender</summary>
          {#if w.sender?.from}<p>Current sender · {w.sender.from}</p>{/if}
          <form method="POST" action={submit} class="fields">
            <input type="hidden" name="type" value="sender" />
            <label>New sender address<input name="from" type="email" maxlength="254" required /></label>
            {@render reason()}<button>Submit verified sender</button>
          </form>
        </details>{/if}
        <details><summary>Site tariff</summary>
          <p>Enter the tariff agreed for the site and its effective date. At that date, purchases require the live rate to match the approved tariff.</p>
          <form method="POST" action={submit} class="fields">
            <input type="hidden" name="type" value="tariff" />
            <label>Site<select name="site" required><option value="">Select a site</option>{#each w.sites as site}
              <option value={site.site_name}>{site.display_name}</option>{/each}</select></label>
            <label>Rate (₦/kWh)<input name="tariff" type="number" step=".01" min=".01" required /></label>
            <label>Effective date and time (WAT)<input name="effectiveAt" type="datetime-local" required /></label>
            {@render reason()}<button>Submit tariff</button>
          </form>
        </details>
      </section>
      <section class="panel">
        <h2>Settings history</h2>
        {#each w.history ?? [] as item (item.id)}
          <details><summary>{changeLabels[item.name]} · {item.site_key || 'All sites'} · {date(item.effective_at)}</summary>
            <p>Approved or saved by {item.changed_by}</p>
            <dl>{#each Object.entries(item.value) as [key,value]}<dt>{readable(key)}</dt><dd>{String(value ?? '—')}</dd>{/each}</dl>
          </details>
        {:else}<p>Default settings are in effect. Saved changes will appear here.</p>{/each}
      </section>
    {:else if w.view==='approvals'}
      <section class="panel">
        <h2>Approvals</h2>
        {#each w.changes ?? [] as change (change.id)}
          <details open={change.state==='pending'}>
            <summary>{changeLabels[change.kind]} · {change.site_name || 'All sites'} · {readable(change.state)}</summary>
            <p>{change.reason}</p>
            <p>Submitted by {change.requested_by} · {date(change.requested_at)}</p>
            {#if ['transfer','bank_refund','meter_reversal'].includes(change.kind)}
              <p><a href={'/prepaid-purchases?id='+encodeURIComponent(change.target)}>Open purchase</a> · {money(change.payload.amountKobo)}</p>
            {/if}
            <dl>{#each Object.entries(change.payload).filter(([key])=>key!=='amountKobo') as [key,value]}
              <dt>{key.replace(/[A-Z]/g,letter=>' '+letter.toLowerCase())}</dt><dd>{String(value)}</dd>
            {/each}</dl>
            {#if change.canDecide}
              <form method="POST" action={submit} class="fields">
                <input type="hidden" name="type" value="decide" /><input type="hidden" name="id" value={change.id} />
                <label>Decision note<input name="note" minlength="3" maxlength="1000" required /></label>
                <button name="decision" value="approved">Approve</button><button class="secondary" name="decision" value="rejected">Reject</button>
              </form>
            {:else if change.decided_by}<p>Decided by {change.decided_by} · {date(change.decided_at)} · {change.decision_note}</p>
            {:else if change.state==='pending'}<p>Awaiting a decision from another authorized staff member.</p>{/if}
          </details>
        {:else}<p>There are no requests in your approval queue.</p>{/each}
      </section>
    {:else if w.view==='audit'}
      <section class="panel">
        <h2>Audit history</h2>
        {#each w.audit ?? [] as entry (entry.id)}
          <details><summary>{readable(entry.action)} · {entry.actor} · {date(entry.created_at)}</summary>
            <p>{entry.target}{entry.site_name ? ' · '+entry.site_name : ''}</p>
            <pre>{JSON.stringify(entry.detail,null,2)}</pre>
          </details>
        {:else}<p>No staff actions recorded in your assigned sites.</p>{/each}
      </section>
    {:else if w.view==='integrations' && w.integrations}
      {@const info=w.integrations}
      <section class="panel">
        <h2>Integrations</h2>
        <dl>
          <dt>Meter provider inventory</dt><dd>{info.meterInventoryAt ? date(info.meterInventoryAt) : 'Unavailable'}</dd>
          <dt>Manual bank transfer</dt><dd>{info.manualPaymentConfigured?'Configured':'Configuration required'}</dd>
          <dt>Online payments</dt><dd>{info.automaticPaymentConfigured?'Configured':'Disabled'}</dd>
          <dt>Customer email</dt><dd>{info.emailConfigured?'Configured':'Configuration required'}</dd>
          <dt>Queued emails</dt><dd>{info.mail.queued}</dd>
          <dt>Delivery failures</dt><dd>{info.mail.failures}</dd>
          <dt>Last delivered notification recorded</dt><dd>{date(info.mail.last_delivery)}</dd>
        </dl>
      </section>
    {/if}
  {/if}
</AppShell>

<style>
  h1,h2,p { margin:0; }
  h1 { font-size:clamp(1.8rem,3.5vw,2.8rem); letter-spacing:-.04em; }
  h2 { font-size:1.1rem; margin-bottom:.65rem; }
  .title { margin-bottom:1rem; }
  p,small { color:var(--muted); }
  .title p,.panel p { margin-top:.35rem; }
  .panel { padding:clamp(.8rem,2vw,1.2rem); margin-bottom:.85rem; min-width:0; border:1px solid var(--line); border-radius:.85rem; background:var(--surface); }
  .tabs,.links { display:flex; flex-wrap:wrap; gap:.5rem; }
  .links h2 { flex:1 0 100%; }
  .links a { margin-right:1rem; }
  .tabs { margin:0 0 .85rem; }
  .tabs a,.action { text-decoration:none; border:1px solid var(--line); border-radius:.5rem; padding:.5rem .7rem; background:var(--surface); }
  .tabs a.selected { border-color:var(--blue-accent); font-weight:700; }
  .metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr)); gap:.7rem; }
  .metrics p { font-size:.83rem; margin-bottom:.35rem; }
  .metrics strong { font-size:1.3rem; }
  .fields { display:flex; flex-wrap:wrap; align-items:end; gap:.65rem; }
  .staff-form { display:grid; gap:.65rem; grid-template-columns:repeat(auto-fit,minmax(15rem,1fr)); align-items:start; }
  .staff-form button { justify-self:start; }
  label { display:grid; gap:.25rem; color:var(--muted); font-size:.8rem; }
  .check { display:flex; align-items:center; gap:.4rem; min-height:2rem; }
  fieldset { border:1px solid var(--line); border-radius:.5rem; margin:0; padding:.5rem; }
  input,textarea,select,button { max-width:100%; box-sizing:border-box; font:inherit; border:1px solid var(--line); border-radius:.45rem; padding:.5rem; color:var(--ink); background:var(--surface); }
  input:not([type=checkbox]):not([type=hidden]),select,textarea { min-height:2.2rem; min-width:min(10rem,100%); }
  button { background:var(--blue-accent); color:#fff; border-color:var(--blue-accent); font-weight:700; cursor:pointer; min-height:2.2rem; }
  button.secondary { background:var(--surface); color:var(--ink); border-color:var(--line); }
  details { margin:.5rem 0; border-top:1px solid var(--line); padding:.65rem 0; overflow-wrap:anywhere; }
  details form,details dl { margin-top:.65rem; }
  summary { cursor:pointer; font-weight:650; }
  dl { display:grid; grid-template-columns:minmax(8rem,.3fr) 1fr; gap:.4rem; margin-bottom:.8rem; font-size:.85rem; }
  dt { color:var(--muted); }
  dd { margin:0; overflow-wrap:anywhere; }
  pre { font-size:.76rem; white-space:pre-wrap; overflow-wrap:anywhere; }
  .inventory { max-height:18rem; overflow:auto; padding-left:1.2rem; }
  .problem { color:#a22238; }
</style>
