<script lang="ts">
  import { Building2, Pencil } from '@lucide/svelte';
  import type { AdminWorkspace } from '../administration.js';
  import AdminEditor from './AdminEditor.svelte';
  import './adminDirectory.css';

  let { workspace: w, submit }: {workspace:AdminWorkspace;submit:string} = $props();
  type Site = AdminWorkspace['sites'][number];
  const admin = $derived(w.access.owner || w.access.roles.includes('admin'));
  const date = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'});
  const labels:Record<string,string> = {online:'Online',offline:'Offline',never_online:'Never online',unknown:'Unknown'};
  let selected = $derived(w.site.toLowerCase());
  const site = $derived(w.sites.find(item=>item.key===selected) ?? w.sites[0]);
  const meters = $derived((w.meters ?? []).filter(meter=>meter.siteName.trim().toLowerCase()===site?.key));
  let search = $state('');
  let status = $state('');
  const visible = $derived(meters.filter(meter=>meter.meterNumber.toLowerCase().includes(search.trim().toLowerCase())
    && (!status || meter.connectivity===status)));
  let editor = $state<AdminEditor>();
  let editing = $state<Site>();

  function selectSite(key:string) {
    selected = key;
    search = '';
    status = '';
  }
  function editSite() {
    editing = site;
    editor?.show();
  }
  export function addSite() {
    editing = undefined;
    editor?.show();
  }
</script>

<div class="directory">
  {#if site}
    <section class="panel overview">
      <div class="toolbar">
        <div class="site-name">
          <Building2 size={22} aria-hidden="true" />
          <div>
            <h2>{site.display_name}</h2>
            {#if site.display_name!==site.site_name}<p>Inventory name · {site.site_name}</p>{/if}
          </div>
        </div>
        <div class="filters">
          {#if w.sites.length>1}
            <select value={site.key} aria-label="Select site" onchange={event=>selectSite(event.currentTarget.value)}>
              {#each w.sites as item (item.key)}<option value={item.key}>{item.display_name}</option>{/each}
            </select>
          {/if}
          {#if admin}<button class="edit" onclick={editSite}><Pencil size={15}/>Edit site</button>{/if}
        </div>
      </div>
      <div class="floors">
        <strong>Floor labels</strong>
        {#if site.floors.length}
          <ul>{#each site.floors as floor}<li>{floor}</li>{/each}</ul>
        {:else}<span>No floor labels configured</span>{/if}
      </div>
    </section>

    <section class="panel inventory">
      <div class="toolbar">
        <div>
          <h2>Meter inventory {#if w.inventoryAt}<span>({visible.length}{visible.length!==meters.length ? ' of '+meters.length : ''})</span>{/if}</h2>
          {#if w.inventoryAt}<p>Retrieved {date.format(new Date(w.inventoryAt))} WAT</p>{/if}
        </div>
        {#if meters.length}
          <div class="filters">
            <input type="search" aria-label="Search meters" placeholder="Search meter number" bind:value={search} />
            <select aria-label="Filter by connectivity" bind:value={status}>
              <option value="">All statuses</option>
              {#each Object.entries(labels) as [key,label]}<option value={key}>{label}</option>{/each}
            </select>
          </div>
        {/if}
      </div>
      {#if visible.length}
        <div class="row headings" aria-hidden="true">
          <span>Meter number</span><span>Connectivity</span><span>Last reading</span>
        </div>
        {#each visible as meter}
          <div class="row">
            <strong>{meter.meterNumber}</strong>
            <span class="state" class:positive={meter.connectivity==='online'} class:negative={meter.connectivity==='offline'}
              data-field="Connectivity">{labels[meter.connectivity] ?? meter.connectivity.replaceAll('_',' ')}</span>
            <span data-field="Last reading">{meter.lastReadingAt ? date.format(new Date(meter.lastReadingAt))+' WAT' : '—'}</span>
          </div>
        {/each}
      {:else}
        <p class="empty">{meters.length ? 'No meters match your search or status filter.' : w.inventoryAt
          ? 'No meters returned by the inventory for this site.' : 'Meter inventory is currently unavailable.'}</p>
      {/if}
    </section>
  {:else}
    <section class="panel">
      <p class="empty">No sites are available.</p>
    </section>
  {/if}
</div>

{#if admin}
  <AdminEditor bind:this={editor} action={submit} title={editing ? 'Edit site' : 'Add a site'} save="Save site"
    onSaved={fields=>selectSite(String(fields.get('site')).trim().toLowerCase())}>
    <input type="hidden" name="type" value="sites" />
    {#if editing}
      <input type="hidden" name="site" value={editing.site_name} />
      <div>Inventory name · <strong>{editing.site_name}</strong></div>
    {:else}
      <label>Site name in the meter inventory<input name="site" maxlength="200" required /></label>
    {/if}
    <label>Display name<input name="displayName" value={editing?.display_name ?? ''} maxlength="200" required /></label>
    <label>Floor labels (one per line)<textarea name="floors" rows="5" value={editing?.floors.join('\n') ?? ''}></textarea></label>
  </AdminEditor>
{/if}

<style>
  .site-name,.edit,.floors,ul { display:flex; align-items:center; gap:.65rem; }
  .site-name :global(svg),.edit :global(svg) { color:var(--blue); flex-shrink:0; }
  .floors { flex-wrap:wrap; padding:1rem 1.25rem; border-top:1px solid var(--line); }
  .floors span { color:var(--text-muted); }
  ul { flex-wrap:wrap; margin:0; padding:0; list-style:none; }
  li { background:var(--surface-soft); padding:.25rem .65rem; border:1px solid var(--line); border-radius:.45rem; }
  .inventory { --columns:1fr .85fr 1.2fr; }
  h2 span { color:var(--text-muted); font-size:var(--type-small); font-weight:500; }
  @container (max-width:30rem) {
    .floors { padding:.85rem; }
    .edit { width:100%; justify-content:center; }
  }
</style>
