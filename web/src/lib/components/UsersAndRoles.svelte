<script lang="ts">
  import { page } from '$app/state';
  import { Bell, ShieldCheck, UserRound, Users } from '@lucide/svelte';
  import { roleLabels, type AdminWorkspace, type StaffRole } from '../administration.js';
  import AdminSections from './AdminSections.svelte';
  import AdminEditor from './AdminEditor.svelte';
  import GroupNotifications from './GroupNotifications.svelte';
  import './adminDirectory.css';

  let { workspace: w, submit }: {workspace:AdminWorkspace;submit:string} = $props();
  type Staff = NonNullable<AdminWorkspace['staff']>[number];
  type Customer = NonNullable<AdminWorkspace['customers']>[number];
  const roleKeys = Object.keys(roleLabels) as StaffRole[];
  const reasons:Record<StaffRole,string> = {
    owner:'Approves business settings and assigns privileged roles.',
    admin:'Manages non-privileged staff, customers, sites and branding.',
    payments:'Matches transfers and requests refunds or reversals.',
    approver:'Decides financial requests submitted by another staff member.',
    operator:'Handles meter assignments, move-outs and customer notices.',
    support:'Handles customer messages, receives email alerts for assigned sites and resets customer sign-in sessions.',
    management:'Views the Executive Overview and collections reports.',
    revenue_reports:'Reads all-site Revenue & Cost and receives the report by email.',
    audit:'Views activity history and operational summaries.'
  };
  const sections = $derived([
    ...(w.manageStaff ? [
      {key:'staff',label:'Staff accounts',icon:Users},
      {key:'roles',label:'Role permissions',icon:ShieldCheck},
      {key:'notifications',label:'Group notifications',icon:Bell}
    ] : []),
    {key:'customers',label:'Customer access',icon:UserRound}
  ]);
  const active = $derived(sections.find(item=>item.key===page.url.searchParams.get('section'))?.key ?? sections[0].key);
  const base = $derived('/administration?view=users' + (w.site ? '&site='+encodeURIComponent(w.site) : ''));
  const action = $derived(submit + '&section=' + active);
  const siteNames = $derived(new Map(w.sites.map(site=>[site.key,site.display_name])));
  const siteLabel = (key:string) => siteNames.get(key.toLowerCase()) ?? key;
  const roles = (member:Staff) => member.permissions.map(role=>roleLabels[role]).join(', ');
  const scope = (member:Staff) => member.sites?.map(siteLabel).join(', ') ?? 'All sites';
  let staffSearch = $state('');
  let customerSearch = $state('');
  const staff = $derived((w.staff ?? []).filter(member=>
    [member.username,member.workEmail,member.pendingEmail,roles(member),scope(member)].some(value=>
      value?.toLowerCase().includes(staffSearch.trim().toLowerCase()))));
  const customers = $derived((w.customers ?? []).filter(customer=>
    (customer.email+' '+siteLabel(customer.site_name ?? '')).toLowerCase().includes(customerSearch.trim().toLowerCase())));
  const recovery = $derived(w.ownerName && (w.ownerName+' owner all sites').toLowerCase().includes(staffSearch.trim().toLowerCase()));

  let staffEditor = $state<AdminEditor>();
  let customerEditor = $state<AdminEditor>();
  let member = $state<Staff>();
  let customer = $state<Customer>();
  let allSites = $state(false);

  function editStaff(account?:Staff) {
    member = account;
    allSites = account?.sites === null;
    staffEditor?.show();
  }
  export function createStaff() {
    editStaff();
  }
  function editCustomer(account:Customer) {
    customer = account;
    customerEditor?.show();
  }
</script>

<div class="directory">
  <AdminSections label="Users and roles" {sections} {active} {base} />
  {#if w.manageStaff}
    <section class="panel staff" hidden={active!=='staff'}>
      <div class="toolbar">
        <h2>Staff accounts</h2>
        <div class="filters">
          <input type="search" aria-label="Search staff" placeholder="Search staff or roles" bind:value={staffSearch} />
        </div>
      </div>
      <div class="row headings" aria-hidden="true">
        <span>Account</span><span>Roles</span><span>Site access</span><span>Status</span><span></span>
      </div>
      {#if recovery}
        <div class="row">
          <div><strong>{w.ownerName}</strong><small>Current recovery account</small></div>
          <span data-field="Roles">Owner</span>
          <span data-field="Site access">All sites</span>
          <span class="state positive">Active</span>
        </div>
      {/if}
      {#each staff as account (account.username)}
        <div class="row">
          <div>
            <strong>{account.username}</strong>
            {#if account.workEmail}<small>{account.workEmail} · Verified</small>{/if}
            {#if account.pendingEmail}<small>{account.pendingEmail} · Pending verification</small>{/if}
          </div>
          <span data-field="Roles">{roles(account)}</span>
          <span data-field="Site access">{scope(account)}</span>
          <span class="state" class:positive={account.active} class:negative={!account.active}>{account.active ? 'Active' : 'Suspended'}</span>
          {#if account.username===w.access.actor}
            <small>Another administrator can update your access.</small>
          {:else}
            <button aria-label={'Edit '+account.username} onclick={()=>editStaff(account)}>Edit</button>
          {/if}
        </div>
      {:else}
        {#if !recovery}<p class="empty">{staffSearch ? 'No matching staff accounts.' : 'No staff accounts yet.'}</p>{/if}
      {/each}
    </section>

    <section class="panel permissions" hidden={active!=='roles'}>
      <div class="toolbar"><h2>Role permissions</h2></div>
      {#each roleKeys as role}
        <div class="row"><strong>{roleLabels[role]}</strong><span>{reasons[role]}</span></div>
      {/each}
    </section>
    <div hidden={active!=='notifications'}>
      <GroupNotifications workspace={w} {action} />
    </div>
  {/if}

  <section class="panel customers" hidden={active!=='customers'}>
    <div class="toolbar">
      <h2>Customer access</h2>
      <div class="filters">
        <input type="search" aria-label="Search customer access" placeholder="Search email or site" bind:value={customerSearch} />
      </div>
    </div>
    <div class="row headings" aria-hidden="true">
      <span>Email</span><span>Site</span><span>Active meters</span><span>Status</span><span></span>
    </div>
    {#each customers as account}
      <div class="row">
        <strong>{account.email}</strong>
        <span data-field="Site">{account.site_name ? siteLabel(account.site_name) : 'Unassigned site'}</span>
        <span data-field="Active meters">{account.meters}</span>
        <span class="state" class:negative={account.suspended} class:positive={!account.suspended && account.registered>0}>
          {account.suspended ? 'Suspended' : account.registered ? 'Registered' : 'Invited'}
        </span>
        <button aria-label={'Manage access for '+account.email} onclick={()=>editCustomer(account)}>Manage access</button>
      </div>
    {:else}
      <p class="empty">{customerSearch ? 'No matching customers.' : 'No customer accounts are visible in your assigned sites.'}</p>
    {/each}
  </section>
</div>

{#if w.manageStaff}
  <AdminEditor bind:this={staffEditor} {action} title={member ? 'Edit '+member.username : 'Create staff account'}
    save={member ? 'Save staff access' : 'Create staff account'}>
    <input type="hidden" name="type" value="staff" />
    {#if member}
      <input type="hidden" name="username" value={member.username} />
    {:else}
      <label>Username<input name="username" required minlength="3" maxlength="64" autocomplete="off" /></label>
    {/if}
    <div class="pair">
      <label>{member ? 'New password (optional)' : 'Initial password'}
        <input name="password" type="password" minlength="14" maxlength="128" required={!member} autocomplete="new-password" />
        <small>At least 14 characters</small>
      </label>
      <label>Work email
        <input name="workEmail" type="email" maxlength="254" autocomplete="off" value={member?.pendingEmail ?? member?.workEmail ?? ''}/>
        <small>{member?.pendingEmail ? 'Save to resend the confirmation link.' : 'New addresses receive a confirmation link.'}</small>
      </label>
    </div>
    <div class="pair">
      <fieldset>
        <legend>Roles</legend>
        {#each roleKeys as role}
          {#if w.access.owner || !['owner','admin','payments','approver','revenue_reports'].includes(role)}
            <label class="check"><input type="checkbox" name="roles" value={role} checked={member?.permissions.includes(role) ?? false} />{roleLabels[role]}</label>
          {/if}
        {/each}
      </fieldset>
      <fieldset>
        <legend>Site access</legend>
        {#if w.access.sites===null}
          <label class="check"><input type="checkbox" name="allSites" bind:checked={allSites} />All sites</label>
        {/if}
        {#each w.sites as site}
          <label class="check"><input type="checkbox" name="sites" value={site.key} disabled={allSites}
            checked={member?.sites?.includes(site.key) ?? false} />{site.display_name}</label>
        {:else}<p>Add a site in Sites & floors to grant site-specific access.</p>{/each}
      </fieldset>
    </div>
    <label class="check"><input name="active" type="checkbox" checked={member?.active ?? true} />Account active</label>
  </AdminEditor>
{/if}

<AdminEditor bind:this={customerEditor} {action} title="Customer access" save="Save customer access">
  {#if customer}
    <input type="hidden" name="type" value="customer-access" />
    <input type="hidden" name="email" value={customer.email} />
    <strong>{customer.email}</strong>
    <label>Account action
      <select name="accessAction">
        <option value="revoke">Sign out all sessions</option>
        {#if w.manageStaff}
          {#if customer.suspended}<option value="restore">Restore access</option>
          {:else}<option value="suspend">Suspend sign-in</option>{/if}
        {/if}
      </select>
    </label>
    <label>Reason for the access change<input name="reason" minlength="3" maxlength="1000" required /></label>
  {/if}
</AdminEditor>

<style>
  .staff { --columns:1.4fr 1.2fr 1fr .7fr .85fr; }
  .customers { --columns:1.6fr 1fr .8fr .8fr 1fr; }
  .permissions { --columns:1fr 3fr; }
  .permissions .row { align-items:start; }
  .pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; align-items:start; }
  fieldset { min-width:0; margin:0; border:1px solid var(--line); border-radius:.65rem; padding:.7rem 1rem; }
  legend { font-weight:600; padding:0 .35rem; }
  label.check { display:flex; align-items:center; gap:.5rem; font-weight:400; padding:.3rem 0; }
  .check input { accent-color:var(--action); width:1rem; height:1rem; flex-shrink:0; }
  .check:has(:disabled) { color:var(--text-muted); }
  @container (max-width:46rem) {
    .permissions .row { grid-template-columns:1fr; }
  }
  @media(max-width:600px) { .pair { grid-template-columns:1fr; } }
</style>
