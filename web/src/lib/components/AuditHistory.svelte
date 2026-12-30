<script lang="ts">
  import { ChevronRight, Search } from '@lucide/svelte';
  import type { AdminWorkspace } from '../administration.js';
  import { actionLabel, describe } from '../auditHistory.js';

  let { workspace, filters }: {
    workspace: AdminWorkspace;
    filters: NonNullable<AdminWorkspace['auditPage']>;
  } = $props();
  let from = $derived(filters.from);
  let to = $derived(filters.to);
  const pages = $derived(Math.max(1, Math.ceil(filters.total / filters.pageSize)));
  const first = $derived((filters.page - 1) * filters.pageSize + 1);
  const actions = $derived(filters.actions.map(value=>({value,label:actionLabel(value)}))
    .sort((a,b)=>a.label.localeCompare(b.label)));
  const entries = $derived((workspace.audit ?? []).map(entry=>({
    entry, ...describe(entry,workspace.auditTopics ?? {})
  })));
  const reset = $derived('?view=audit' + (workspace.site ? '&site='+encodeURIComponent(workspace.site) : ''));
  function pageLink(page:number) {
    const query = new URLSearchParams(reset.slice(1));
    for (const key of ['q','action','from','to'] as const) {
      if (filters[key]) query.set(key,filters[key]);
    }
    query.set('page',String(page));
    return '?'+query;
  }
</script>

{#snippet facts(values:Record<string,string>)}
  <dl>
    {#each Object.entries(values) as [label,value]}
      <div><dt>{label}</dt><dd>{value}</dd></div>
    {/each}
  </dl>
{/snippet}

<section aria-label="Audit history">
  {#key filters}
    <form method="GET" aria-label="Filter audit history">
      <input type="hidden" name="view" value="audit" />
      {#if workspace.site}<input type="hidden" name="site" value={workspace.site} />{/if}
      <label class="search">Search
        <input name="q" type="search" maxlength="100" value={filters.q} placeholder="Staff, bill, reference or site" />
      </label>
      <label>Action
        <select name="action" value={filters.action}>
          <option value="">All actions</option>
          {#each actions as action}<option value={action.value}>{action.label}</option>{/each}
        </select>
      </label>
      <label>From<input type="date" name="from" bind:value={from} max={to || undefined} /></label>
      <label>To<input type="date" name="to" bind:value={to} min={from || undefined} /></label>
      <button type="submit"><Search size={16} /> Apply</button>
      {#if filters.q || filters.action || filters.from || filters.to}<a href={reset}>Clear filters</a>{/if}
    </form>
  {/key}
  <div class="count" aria-live="polite">
    {#if entries.length}
      {first}–{first + entries.length - 1} of {filters.total} {filters.total===1 ? 'entry' : 'entries'}
    {:else if filters.total}
      <a href={pageLink(pages)}>Go to the last page</a>
    {:else if filters.q || filters.action || filters.from || filters.to}
      No entries match these filters.
    {:else}
      No activity recorded for your sites yet.
    {/if}
  </div>
  {#if entries.length}
    <div class="columns headings" aria-hidden="true">
      <span>Action</span><span>Performed by</span><span>Record</span><span>Date and time</span>
    </div>
    {#each entries as row (row.entry.id)}
      {@const entry = row.entry}
      <details>
        <summary class="columns">
          <span class="title"><ChevronRight size={17} />{row.title}</span>
          <span class="actor">{entry.actor}</span>
          <span class:repeated={row.subject===entry.actor}>{row.subject}{#if row.amount}<small>{row.amount}</small>{/if}</span>
          <time datetime={entry.created_at}>{row.when}</time>
        </summary>
        <div class="content">
          {#if entry.site_name}<p>Site · {entry.site_name}</p>{/if}
          {#if Object.keys(row.facts).length}
            {@render facts(row.facts)}
          {/if}
          {#each row.schedules as schedule}
            {@render facts(schedule)}
          {/each}
          {#if row.changes.length}
            <table>
              <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
              <tbody>
                {#each row.changes as change}
                  <tr><th scope="row">{change.label}</th><td>{change.before}</td><td>{change.after}</td></tr>
                {/each}
              </tbody>
            </table>
          {:else if row.compare}
            <p>The recorded values stayed the same.</p>
          {:else if !Object.keys(row.facts).length && !row.schedules.length}
            <p>{row.title} by {entry.actor}.</p>
          {/if}
          {#if row.bill && workspace.access.owner && workspace.access.sites===null}
            <a href={'/aedc-bills?bill='+encodeURIComponent(entry.target)+'#'+entry.target}>View AEDC bill</a>
          {:else if entry.order_reference && workspace.access.finance}
            <a href={'/prepaid-purchases?view=purchases&id='+encodeURIComponent(entry.target)}>View purchase</a>
          {/if}
        </div>
      </details>
    {/each}
  {/if}
  {#if pages>1}
    <nav aria-label="Audit history pages">
      {#if filters.page>1}<a href={pageLink(filters.page-1)}>Previous</a>{/if}
      <span>Page {filters.page} of {pages}</span>
      {#if filters.page<pages}<a href={pageLink(filters.page+1)}>Next</a>{/if}
    </nav>
  {/if}
</section>

<style>
  section { container-type:inline-size; background:var(--surface); border:1px solid var(--line); border-radius:.85rem; min-width:0; overflow-wrap:anywhere; font-size:var(--type-small); }
  form,nav { display:flex; flex-wrap:wrap; align-items:end; gap:.8rem; padding:1.2rem; }
  label { display:grid; gap:.35rem; color:var(--text-muted); font-weight:600; flex:1 1 9rem; min-width:0; }
  label.search { flex:2 1 16rem; }
  input,select,button { font:inherit; color:var(--ink); border:1px solid var(--line); border-radius:.45rem; padding:.55rem .65rem; min-width:0; width:100%; background:var(--surface); min-height:2.6rem; box-sizing:border-box; }
  input,select { font-weight:400; }
  button { display:flex; align-items:center; justify-content:center; gap:.45rem; width:auto; background:var(--blue-accent); color:white; font-weight:700; cursor:pointer; }
  a { color:var(--blue); font-weight:600; }
  form a { align-self:center; }
  .count { padding:0 1.2rem 1rem; color:var(--text-muted); }
  .columns { display:grid; grid-template-columns:1.35fr 1fr 1.15fr 1.15fr; align-items:center; gap:1rem; padding:1rem 1.2rem; }
  .headings { background:var(--surface-soft); color:var(--text-muted); font-weight:600; padding-block:.7rem; }
  .headings span:first-child { padding-left:1.55rem; }
  details,nav { border-top:1px solid var(--line); }
  summary { cursor:pointer; list-style:none; }
  summary::-webkit-details-marker { display:none; }
  summary:hover,details[open] summary { background:var(--surface-soft); }
  .title { display:flex; gap:.5rem; align-items:center; font-weight:700; }
  .title :global(svg) { flex-shrink:0; color:var(--blue); }
  details[open] .title :global(svg) { transform:rotate(90deg); }
  time,dt,small,p { color:var(--text-muted); }
  small { display:block; font-size:inherit; }
  .content { padding:1rem 1.2rem 1.2rem 2.75rem; display:grid; gap:1rem; }
  .content p { margin:0; }
  .content a { justify-self:start; }
  dl { margin:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr)); gap:1rem; }
  dd { margin:.2rem 0 0; font-weight:600; }
  table { width:100%; table-layout:fixed; border-collapse:collapse; text-align:left; }
  th,td { padding:.6rem .45rem; border-bottom:1px solid var(--line); vertical-align:top; }
  thead th { color:var(--text-muted); }
  tbody th { font-weight:500; }
  nav { align-items:center; justify-content:flex-end; }
  @container (max-width:46rem) {
    .headings { display:none; }
    .columns { grid-template-columns:1fr 1fr; gap:.35rem .8rem; align-items:start; }
    .title,time { grid-column:1/-1; }
    .repeated { display:none; }
    .actor::before { content:'By '; color:var(--text-muted); }
    .content { padding:1rem 1.2rem; }
  }
  @container (max-width:28rem) {
    .columns { grid-template-columns:1fr; }
    form { padding:.9rem; }
    label { flex-basis:100%; }
    .content { padding:.8rem; }
    th,td { padding:.45rem .2rem; }
  }
</style>
