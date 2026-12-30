<script lang="ts">
  import { enhance } from '$app/forms';
  import AppShell from '#lib/components/AppShell.svelte';
  import PageHeader from '#lib/components/PageHeader.svelte';
  import PortalOperations from '#lib/components/PortalOperations.svelte';
  import { formatDateTime } from '#lib/format.js';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  const workspace = $derived(data.workspace);
  const thread = $derived(data.thread);
  const filters = ['Open', 'Unassigned', 'Assigned to me', 'Waiting for customer', 'Resolved', 'All'];
  const statuses: Record<string,string> = { open:'Open', waiting_customer:'Waiting for customer', resolved:'Resolved' };
  let filter = $state('Open');
  let search = $state('');
  const cases = $derived((workspace?.cases ?? []).filter(item => {
    if (filter === 'Open') return item.status === 'open';
    if (filter === 'Unassigned') return !item.assigned_to && item.status === 'open';
    if (filter === 'Assigned to me') return item.assigned_to === workspace?.access.actor && item.status !== 'resolved';
    return filter === 'All' || statuses[item.status] === filter;
  }).filter(item => [item.subject,item.email,item.digital_number].some(value => value.toLowerCase().includes(search.trim().toLowerCase()))));
  let audience = $state('meters');
  let selected = $state<string[]>([]);
  let site = $state('');
  let meterSearch = $state('');
  let sending = $state(false);
  let assigning = $state(false);
  let announcement = $state(false);
  const recipients = $derived(workspace?.recipients ?? []);
  const sites = $derived([...new Set(recipients.map(item => item.site_name).filter(Boolean))]);
  const targets = $derived(recipients.filter(item => audience === 'all' ||
    (audience === 'site' ? item.site_name === site : selected.includes(item.digital_number))));
  const visible = $derived(recipients.filter(item => [item.customer_name,item.digital_number,item.site_name ?? '']
    .some(value => value.toLowerCase().includes(meterSearch.trim().toLowerCase()))));
  const eligibleAgents = $derived(workspace?.agents.filter(agent => !agent.sites ||
    (thread?.case.site_name && agent.sites.includes(thread.case.site_name.toLowerCase()))) ?? []);
</script>

<svelte:head><title>Communications | MicroAccess Smart Metering</title></svelte:head>
<AppShell active="communications" portalOnly>
  <PageHeader title="Communications" />
  {#if workspace}
    <nav aria-label="Communications">
      {#if workspace.access.support}<a href="/communications" aria-current={data.view==='inbox'?'page':undefined}>Inbox</a>{/if}
      {#if workspace.access.buildings || workspace.access.executive}
        <a href="?view=compose" aria-current={data.view==='compose'?'page':undefined}>New message</a>
      {/if}
      {#if workspace.access.buildings}<a href="?view=notices" aria-current={data.view==='notices'?'page':undefined}>Service notices</a>{/if}
    </nav>
  {/if}
  {#if form?.success && !form.assignment}<p role="status">{form.success}</p>{/if}
  {#if (form?.message && !form.assignment) || data.error}<p role="alert">{form?.message ?? data.error}</p>{/if}
  {#if workspace?.access.support && !workspace.agents.some(agent => agent.verified)}
    <p class="warning">No support staff have a verified work email for your sites.
      {#if workspace.access.administrators}<a href="/administration?view=users">Manage staff roles</a>{/if}
    </p>
  {/if}
  {#if workspace && data.view==='inbox'}
    <div class="inbox" class:reading={thread}>
      <section class="list">
        <label>Find a conversation<input type="search" placeholder="Subject, meter or email" bind:value={search} /></label>
        <label>Show<select bind:value={filter}>{#each filters as name}<option>{name}</option>{/each}</select></label>
        <div class="items">
          {#each cases as item (item.id)}
            <a href={'?case='+item.id} aria-current={thread?.case.id===item.id?'page':undefined}>
              <strong>{item.subject}</strong>{#if item.announcement}<small>Announcement</small>{/if}
              <small>{item.email} · {item.digital_number}</small>
              <small>{statuses[item.status]} · {item.assigned_to ?? 'Unassigned'}</small>
              <small>{formatDateTime(item.updated_at)} WAT</small>
            </a>
          {:else}<p>No conversations match this view.</p>{/each}
        </div>
      </section>
      {#if thread}
        {@const current = thread.case}
        <section class="thread">
          <a class="back" href="/communications">Back to inbox</a>
          <h2>{current.subject}</h2>
          <small>{current.email} · Meter {current.digital_number} {current.site_name ?? ''} · {statuses[current.status]}</small>
          {#if current.order_id && workspace.access.finance}
            <a href={'/prepaid-purchases?id='+current.order_id}>Purchase {current.order_reference}</a>
          {:else if current.order_reference}<p>Purchase {current.order_reference}</p>{/if}
          {#key current.id}
            <form class="row" method="POST" action={'?/operation&case='+current.id} use:enhance={() => {
              assigning = true;
              return async ({ update }) => {
                try { await update({ reset: false }); }
                finally { assigning = false; }
              };
            }}>
              <input type="hidden" name="operation" value="cases/assign" />
              <input type="hidden" name="id" value={current.id} />
              <label>Assigned to<select name="assignee" disabled={assigning} value={current.assigned_to ?? ''}>
                <option value="">Unassigned</option>
                {#each eligibleAgents as agent}<option value={agent.username}>{agent.username}{agent.verified ? '' : ' · Email unverified'}</option>{/each}
              </select></label>
              <button disabled={assigning}>{assigning ? 'Saving…' : 'Save assignment'}</button>
              {#if form?.assignment && !assigning}
                <p class="assignment-result" role={form.message ? 'alert' : 'status'}>{form.message ?? form.success}</p>
              {/if}
            </form>
            <div class="messages">
              {#each thread.messages as message (message.id)}
                <article class:staff={message.from_staff}>
                  <strong>{message.from_staff ? 'MicroAccess' : 'Customer'}</strong>
                  <small>{formatDateTime(message.created_at)} WAT</small>
                  <p>{message.message}</p>
                  {#if message.file_type}<a href={'/prepaid-purchases/file/'+current.id+'/'+message.id}>Download attachment</a>{/if}
                </article>
              {/each}
            </div>
            <form method="POST" action={'?/operation&case='+current.id} use:enhance>
              <input type="hidden" name="operation" value="cases/reply" />
              <input type="hidden" name="id" value={current.id} />
              <label>Reply<textarea name="message" rows="4" minlength="3" maxlength="2000" required></textarea></label>
              <div class="row">
                <label>Status after sending<select name="status" value={current.status==='resolved' ? 'open' : 'waiting_customer'}>
                  {#each Object.entries(statuses) as [key,label]}<option value={key}>{label}</option>{/each}
                </select></label>
                <button>Send reply</button>
              </div>
            </form>
          {/key}
        </section>
      {:else}<section class="empty"><p>Choose a conversation to read or reply.</p></section>{/if}
    </div>
  {:else if workspace && data.view==='compose'}
    <section class="compose">
      <form method="POST" action="?/operation&view=compose" use:enhance={()=>{
        sending = true;
        return async ({result,update})=>{
          sending = false;
          if (result.type==='success') { selected=[]; site=''; audience='meters'; meterSearch=''; announcement=false; }
          await update();
        };
      }}>
        <input type="hidden" name="operation" value="cases/send"/>
        <input type="hidden" name="requestId" value={data.requestId}/>
        <label class="check"><input type="checkbox" name="announcement" bind:checked={announcement}/>
          Show as an announcement below the customer’s energy balance
        </label>
        <label>Recipients<select bind:value={audience}>
          <option value="meters">Selected meters</option><option value="site">One site</option>
          <option value="all">All customers in my sites</option>
        </select></label>
        {#if audience==='site'}
          <label>Site<select bind:value={site}><option value="">Choose a site</option>
            {#each sites as name}<option value={name}>{name}</option>{/each}
          </select></label>
        {:else if audience==='meters'}
          <label>Find meters<input type="search" placeholder="Customer, meter or site" bind:value={meterSearch}/></label>
          <div class="targets">
            {#each visible as item (item.digital_number)}
              <label class="check"><input type="checkbox" bind:group={selected} value={item.digital_number}/>
                <span>{item.customer_name}<small>{item.digital_number} · {item.site_name ?? 'No site'}</small></span>
              </label>
            {:else}<p>No matching verified meters.</p>{/each}
          </div>
        {/if}
        {#each targets as item}<input type="hidden" name="meters" value={item.digital_number}/>{/each}
        <label>Subject<input name="subject" minlength="3" maxlength="120" required/></label>
        <label>Message<textarea name="message" rows="5" minlength="3" maxlength="2000" required></textarea></label>
        <p>{targets.length} {targets.length===1 ? 'meter account' : 'meter accounts'} selected. Each receives a private conversation.</p>
        <button disabled={sending || !targets.length}>{sending ? 'Sending…' : announcement ? 'Publish announcement' : 'Send message'}</button>
      </form>
    </section>
  {:else if workspace}
    <PortalOperations view="notices" {workspace} finance={null} alerts={[]}/>
  {/if}
</AppShell>

<style>
  nav,.row,.check { display:flex; flex-wrap:wrap; align-items:end; gap:.8rem; }
  nav { border-bottom:1px solid var(--line); margin-bottom:1rem; }
  nav a { padding:.7rem 0; margin-right:1rem; color:var(--steel); text-decoration:none; font-weight:650; }
  nav a[aria-current] { color:var(--action); box-shadow:inset 0 -3px var(--action); }
  .inbox { display:grid; grid-template-columns:minmax(16rem,1fr) minmax(0,2fr); gap:1rem; }
  section,form,label,.items,.messages { display:grid; gap:.7rem; align-content:start; min-width:0; }
  section { background:var(--surface); padding:1.15rem; border:1px solid var(--line); border-radius:1rem; overflow-wrap:anywhere; }
  .compose { max-width:45rem; }
  .assignment-result { align-self:center; color:var(--text-muted); font-size:var(--type-small); }
  .assignment-result[role="alert"] { color:var(--danger); }
  .warning { padding:.85rem 1rem; border:1px solid var(--line); background:var(--surface-soft); border-radius:.75rem; margin-bottom:1rem; }
  .items a strong { font-weight:700; }
  h2,p { margin:0; white-space:pre-wrap; }
  small { display:block; color:var(--text-muted); }
  .items,.targets,.messages { overflow:auto; max-height:55vh; }
  .items { gap:0; }
  .items a,.check { padding:.8rem .5rem; color:var(--text); text-decoration:none; border-bottom:1px solid var(--line); }
  .items a[aria-current],.items a:hover { background:var(--surface-soft); border-left:3px solid var(--action); }
  .check { align-items:center; cursor:pointer; }
  article { background:var(--surface-soft); padding:.9rem; border-radius:1rem; width:fit-content; max-width:90%; }
  article.staff { justify-self:end; border:1px solid var(--line); background:var(--surface); }
  article p { margin-top:.5rem; }
  label { gap:.3rem; font-weight:620; }
  input:not([type=checkbox]),select,textarea,button { min-height:2.65rem; border:1px solid var(--line); color:var(--text); background:var(--surface-soft); border-radius:.55rem; padding:.55rem; font:inherit; min-width:0; }
  button { background:var(--action); color:white; font-weight:650; width:fit-content; cursor:pointer; }
  button:disabled { opacity:.65; cursor:default; }
  .back { display:none; }
  @media(max-width:950px) {
    .inbox { grid-template-columns:minmax(0,1fr); }
    .reading .list,.empty { display:none; }
    .back { display:block; }
  }
</style>
