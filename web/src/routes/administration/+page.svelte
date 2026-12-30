<script lang="ts">
  import { ArrowRight, Landmark, Mail, Plus, Radar } from '@lucide/svelte';
  import ApplicationSettings from '#lib/components/ApplicationSettings.svelte';
  import PageHeader from '#lib/components/PageHeader.svelte';
  import AuditHistory from '#lib/components/AuditHistory.svelte';
  import UsersAndRoles from '#lib/components/UsersAndRoles.svelte';
  import SitesAndFloors from '#lib/components/SitesAndFloors.svelte';
  import AppShell from '#lib/components/AppShell.svelte';
  import { adminViews,changeLabels,purchaseAccess,type EmailActivity } from '#lib/administration.js';
  import type { PageProps } from './$types';
  let { data,form }:PageProps=$props();
  let users = $state<UsersAndRoles>();
  let sites = $state<SitesAndFloors>();
  const money = (value:unknown) => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(Number(value)/100);
  const date = (value:string|null) => value ? new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',
    timeZone:'Africa/Lagos'}).format(new Date(value))+' WAT' : '—';
  const paymentStatus = (configured:boolean, enabled:boolean, unavailable:string) =>
    !configured ? unavailable : enabled ? 'Configured' : 'Disabled in payment rules';
  const readable=(value:string)=>value.replaceAll('_',' ').replaceAll('.',' · ');
</script>

<svelte:head><title>Administration | MicroAccess Smart Metering</title></svelte:head>

{#snippet reason(label='Reason for the change')}
  <label>{label}<input name="reason" minlength="3" maxlength="1000" required /></label>
{/snippet}

{#snippet emailPanel(title:string,configured:boolean,mail:EmailActivity,description:string,staff:boolean)}
  <section class="panel integration">
    <h2><Mail size={19}/> {title}</h2>
    <p>{description}</p>
    <dl>
      <dt>Email service</dt><dd>{configured?'Configured':'Configuration required'}</dd>
      <dt>Queued</dt><dd>{mail.queued}</dd>
      <dt>Delivery failures</dt><dd class:problem={mail.failures>0}>{mail.failures}</dd>
      <dt>Marked delivered</dt><dd>{mail.delivered}</dd>
      <dt>Latest delivered email created</dt>
      <dd>{mail.last_delivery ? date(mail.last_delivery) : 'No delivered emails'}
        {#if mail.last_receipt}<small>{mail.last_receipt}</small>{/if}
      </dd>
    </dl>
    {#if staff}
      <div class="links">
        <a href="/profile?tab=history">My delivery history <ArrowRight size={16}/></a>
        <a href="/profile?tab=subscriptions">My subscriptions <ArrowRight size={16}/></a>
      </div>
    {/if}
  </section>
{/snippet}

<AppShell active="administration" portalOnly={!data.workspace?.access.owner} allowAdministration allowExecutive={data.workspace?.access.executive ?? false} allowPurchases={data.workspace ? purchaseAccess(data.workspace.access) : false}>
  <PageHeader title="Administration">
    {#snippet actions()}
      {#if data.workspace?.view==='users' && data.workspace.manageStaff}
        <button class="create-action" type="button" onclick={()=>users?.createStaff()}><Plus size={17}/>Create staff account</button>
      {:else if data.workspace?.view==='sites' && data.workspace.access.sites===null &&
        (data.workspace.access.owner || data.workspace.access.roles.includes('admin'))}
        <button class="create-action" type="button" onclick={()=>sites?.addSite()}><Plus size={17}/>Add a site</button>
      {/if}
    {/snippet}
  </PageHeader>
  {#if data.message || form?.message}<p class="panel problem" role="alert">{form?.message ?? data.message}</p>{/if}
  {#if form?.saved}<p class="panel" role="status">{form.saved}</p>{/if}
  {#if data.workspace}
    {@const w=data.workspace}
    {@const submit='?/save&view='+w.view+(w.site?'&site='+encodeURIComponent(w.site):'')}
    {@const global=w.access.sites===null}
    {@const admin=w.access.owner || w.access.roles.includes('admin')}
    <nav class="tabs" aria-label="Administration">
      {#each Object.entries(adminViews) as [key,label]}
        {#if w.accessByView[key as keyof typeof adminViews]}<a class:selected={key===w.view} aria-current={key===w.view?'page':undefined}
          href={'/administration?view='+key}>{label}</a>{/if}
      {/each}
    </nav>
    {#if w.view==='users'}
      <UsersAndRoles bind:this={users} workspace={w} {submit} />
    {:else if w.view==='sites'}
      <SitesAndFloors bind:this={sites} workspace={w} {submit} />
    {:else if w.view==='settings'}
      <ApplicationSettings workspace={w} {submit} {reason} />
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
    {:else if w.view==='audit' && w.auditPage}
      <AuditHistory workspace={w} filters={w.auditPage} />
    {:else if w.view==='integrations' && w.integrations}
      {@const info=w.integrations}
      <div class="integration-grid">
        <section class="panel integration">
          <h2><Radar size={19}/> Meter provider</h2>
          <dl>
            <dt>SteamaCo inventory retrieved</dt>
            <dd>{info.meterInventoryAt ? date(info.meterInventoryAt) : 'Unavailable'}</dd>
          </dl>
          {#if w.access.owner && global}
            <a href="/provider-intelligence">Provider intelligence <ArrowRight size={16}/></a>
          {/if}
        </section>
        <section class="panel integration">
          <h2><Landmark size={19}/> Payments</h2>
          <dl>
            <dt>Manual bank transfer</dt>
            <dd>{paymentStatus(info.manualPaymentConfigured,info.manualEnabled,'Configuration required')}</dd>
            <dt>Online payments</dt>
            <dd>{paymentStatus(info.automaticPaymentConfigured,info.gatewayEnabled,'Disabled')}</dd>
          </dl>
          {#if global && (admin || w.access.review)}
            <div class="links">
              <a href="/administration?view=settings&section=payments#payment-rules">Payment rules <ArrowRight size={16}/></a>
              <a href="/administration?view=settings&section=collection#collection-account">Collection account <ArrowRight size={16}/></a>
            </div>
          {/if}
        </section>
        {#if info.mail}
          {@render emailPanel('Customer email',info.emailConfigured,info.mail,
            'Customer notifications, including top-up receipts and support updates.',false)}
        {/if}
        {#if info.staffMail}
          {@render emailPanel('Staff email',info.staffEmailConfigured,info.staffMail,
            info.personalStaffHistory ? 'Your alerts, reports and test emails.' : 'Staff alerts, reports and test emails.',true)}
        {/if}
      </div>
      <p class="email-note">Dates show when the app created the latest email marked as delivered. Counts cover all recorded activity.</p>
      {#if global && admin}
        <a class="sender-link" href="/administration?view=settings&section=sender#email-sender">Email sender settings <ArrowRight size={16}/></a>
      {/if}
    {/if}
  {/if}
</AppShell>

<style>
  h2,p { margin:0; }
  .create-action { display:flex; align-items:center; gap:.45rem; padding:.6rem .85rem; border-radius:.65rem; font-size:var(--type-small); background:var(--action); }
  .create-action:hover { background:var(--action-hover); }
  h2 { font-size:1.1rem; margin-bottom:.65rem; }
  p,small { color:var(--text-muted); }
  .panel p { margin-top:.35rem; }
  .panel { padding:clamp(.8rem,2vw,1.2rem); margin-bottom:.85rem; min-width:0; border:1px solid var(--line); border-radius:.85rem; background:var(--surface); }
  .tabs { display:flex; flex-wrap:wrap; gap:0 1.4rem; margin:0 0 1.1rem; border-bottom:1px solid var(--line); }
  .tabs a { color:var(--text-muted); text-decoration:none; padding:.65rem 0; font-size:var(--type-small); font-weight:600; border-bottom:3px solid transparent; }
  .tabs a:hover,.tabs a.selected { color:var(--blue); }
  .tabs a.selected { border-color:var(--blue); font-weight:700; }
  @media(max-width:650px) { .tabs { gap:0 1rem; } }
  .fields { display:flex; flex-wrap:wrap; align-items:end; gap:.65rem; }
  label { display:grid; gap:.25rem; color:var(--muted); font-size: var(--type-small); }
  input,button { max-width:100%; box-sizing:border-box; font:inherit; border:1px solid var(--line); border-radius:.45rem; padding:.5rem; color:var(--ink); background:var(--surface); }
  input:not([type=hidden]) { min-height:2.2rem; min-width:min(10rem,100%); }
  button { background:var(--blue-accent); color:#fff; border-color:var(--blue-accent); font-weight:700; cursor:pointer; min-height:2.2rem; }
  button.secondary { background:var(--surface); color:var(--ink); border-color:var(--line); }
  details { margin:.5rem 0; border-top:1px solid var(--line); padding:.65rem 0; overflow-wrap:anywhere; }
  details form,details dl { margin-top:.65rem; }
  summary { cursor:pointer; font-weight:650; }
  dl { display:grid; grid-template-columns:minmax(8rem,.3fr) 1fr; gap:.4rem; margin-bottom:.8rem; font-size: var(--type-body); }
  dt { color:var(--muted); }
  dd { margin:0; overflow-wrap:anywhere; }
  .problem { color:var(--danger); }
  .integration-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; }
  .integration { display:flex; flex-direction:column; margin:0; gap:.65rem; }
  .integration h2 { display:flex; align-items:center; gap:.5rem; color:var(--navy); margin-bottom:0; }
  .integration h2 :global(svg) { color:var(--blue); }
  .integration p, .email-note { font-size:var(--type-small); }
  .integration dl { margin:0; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:.6rem 1rem; font-size:var(--type-small); }
  .integration dt { color:var(--text-muted); }
  .integration dd { font-weight:600; }
  .integration dd small { display:block; font-weight:400; }
  .integration a,.sender-link { display:inline-flex; gap:.3rem; align-items:center; color:var(--blue); font-size:var(--type-small); font-weight:600; }
  .integration .links,.integration>a { margin-top:auto; padding-top:.55rem; }
  .links { display:flex; flex-wrap:wrap; gap:.65rem 1.25rem; }
  .email-note { margin:.9rem 0 .45rem; }
  @media(max-width:800px) { .integration-grid { grid-template-columns:1fr; } }
  @media(max-width:440px) { .integration dl { grid-template-columns:1fr; gap:.15rem; } .integration dd { margin-bottom:.6rem; } }
</style>
