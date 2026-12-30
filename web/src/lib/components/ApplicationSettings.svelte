<script lang="ts">
  import AdminSections from './AdminSections.svelte';
  import { page } from '$app/state';
  import { Building2, CreditCard, Landmark, Mail, Zap } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { changeLabels, type AdminWorkspace } from '../administration.js';
  import { formatAuditFields } from '../auditHistory.js';

  let { workspace: w, submit, reason }: {
    workspace: AdminWorkspace;
    submit: string;
    reason: Snippet;
  } = $props();

  const global = $derived(w.access.sites === null);
  const admin = $derived(w.access.owner || w.access.roles.includes('admin'));
  const canBrand = $derived(global && admin);
  const canPay = $derived(global && (admin || w.access.review));
  const sections = $derived([
    { key:'branding', label:'Customer branding', icon:Building2, visible:canBrand && !!w.brand },
    { key:'payments', label:'Payment rules', icon:CreditCard, visible:canPay && !!w.policy },
    { key:'collection', label:'Collection account', icon:Landmark, visible:canPay && !!w.policy },
    { key:'sender', label:'Email sender', icon:Mail, visible:canBrand },
    { key:'tariff', label:'Site tariff', icon:Zap, visible:true }
  ].filter(section => section.visible));
  const active = $derived(sections.find(section => section.key === page.url.searchParams.get('section'))?.key
    ?? sections[0].key);
  const action = $derived(submit + '&section=' + active);
  const base = $derived('/administration?view=settings' + (w.site ? '&site=' + encodeURIComponent(w.site) : ''));
  const history = $derived(w.history ?? []);
  let historyLimit = $state(5);
  const date = new Intl.DateTimeFormat('en-GB', {dateStyle:'medium', timeStyle:'short', timeZone:'Africa/Lagos'});
</script>

<div class="settings">
  <AdminSections label="Application settings" {sections} {base} {active} />
  <div class="panels">
    {#if canBrand && w.brand}
      <section id="branding" hidden={active !== 'branding'}>
        <h2>Customer branding</h2>
        <form method="POST" action={action} enctype="multipart/form-data" class="fields brand">
          <input type="hidden" name="type" value="branding" />
          <label>Company name<input name="name" value={w.brand.name} minlength="3" maxlength="72" required /></label>
          <label class="address">Business address<textarea name="address" value={w.brand.address} rows="4" minlength="8" maxlength="220" required></textarea></label>
          <label class="logo">New PNG logo<input name="logo" type="file" accept="image/png" /><small>Up to 175 KB and 1600 × 800 pixels</small></label>
          <div class="reason">{@render reason()}</div>
          <button>Save branding</button>
        </form>
      </section>
    {/if}
    {#if canPay && w.policy}
      <section id="payment-rules" hidden={active !== 'payments'}>
        <h2>Manual payments and purchase limits</h2>
        <form method="POST" action={action} class="fields">
          <input type="hidden" name="type" value="policy" />
          <label>Minimum purchase (₦)<input name="minimum" value={w.policy.minimumKobo/100} type="number" step=".01" min=".01" required /></label>
          <label>Maximum purchase (₦)<input name="maximum" value={w.policy.maximumKobo/100} type="number" step=".01" min=".01" required /></label>
          <label>Second approval above (₦)<input name="secondApproval" value={w.policy.secondApprovalKobo/100} type="number" step=".01" min=".01" required /></label>
          <div class="options">
            <label class="check"><input type="checkbox" name="manualEnabled" checked={w.policy.manualEnabled} />Allow manual transfers</label>
            <label class="check"><input type="checkbox" name="gatewayEnabled" checked={w.policy.gatewayEnabled} />Allow configured online gateway</label>
          </div>
          <div class="reason">{@render reason()}</div>
          <button>Submit payment rules</button>
        </form>
      </section>
      <section id="collection-account" hidden={active !== 'collection'}>
        <h2>Collection account</h2>
        {#if w.collection}<p class="current">{w.collection.bankName} · {w.collection.accountName} · {w.collection.accountNumber}</p>{/if}
        <form method="POST" action={action} class="fields">
          <input type="hidden" name="type" value="collection" />
          <label>Bank<input name="bankName" maxlength="200" required /></label>
          <label>Account name<input name="accountName" maxlength="200" required /></label>
          <label>Account number<input name="accountNumber" inputmode="numeric" pattern={'[0-9]{10}'} maxlength="10" required /></label>
          <div class="reason">{@render reason()}</div>
          <button>Submit collection account</button>
        </form>
      </section>
    {/if}
    {#if canBrand}
      <section id="email-sender" hidden={active !== 'sender'}>
        <h2>Email sender</h2>
        <p>Staff alerts, reports and customer emails use this sender.</p>
        {#if w.sender?.from}
          <p class="current">Current sender · <strong>{w.sender.name}</strong> &lt;{w.sender.from}&gt;</p>
        {:else}
          <p class="current">No sender address configured.</p>
        {/if}
        <div class="sender">
          <form method="POST" action={action} class="fields">
            <h3>Display name</h3>
            <p>Recipients see this name alongside the sender address.</p>
            <input type="hidden" name="type" value="sender-name" />
            <label>Sender name<input name="name" value={w.sender?.name ?? ''} maxlength="100" required /></label>
            <button>Save sender name</button>
          </form>
          <form method="POST" action={action} class="fields">
            <h3>Change sender address</h3>
            <p>Use a verified email domain. A different authorised person must approve the address change.</p>
            <input type="hidden" name="type" value="sender" />
            <label>New sender address<input name="from" type="email" maxlength="254" required /></label>
            <div class="reason">{@render reason()}</div>
            <button>Submit verified sender</button>
          </form>
        </div>
      </section>
    {/if}
    <section id="site-tariff" hidden={active !== 'tariff'}>
      <h2>Site tariff</h2>
      <p>Enter the agreed tariff and effective date. From that date, the live rate must match the approved tariff for purchases to proceed.</p>
      <form method="POST" action={action} class="fields">
        <input type="hidden" name="type" value="tariff" />
        <label>Site
          <select name="site" required>
            <option value="">Select a site</option>
            {#each w.sites as site}
              <option value={site.site_name} selected={site.key===w.site.toLowerCase()}>{site.display_name}</option>
            {/each}
          </select>
        </label>
        <label>Rate (₦/kWh)<input name="tariff" type="number" step=".01" min=".01" required /></label>
        <label>Effective date and time (WAT)<input name="effectiveAt" type="datetime-local" required /></label>
        <div class="reason">{@render reason()}</div>
        <button>Submit tariff</button>
      </form>
    </section>
  </div>

  <section class="history">
    <h2>Settings history</h2>
    {#each history.slice(0,historyLimit) as item (item.id)}
      <article>
        <div>
          <h3>{changeLabels[item.name] ?? item.name} · {item.site_key || 'All sites'}</h3>
          <p>Approved or saved by {item.changed_by}</p>
          <time datetime={item.effective_at}>{date.format(new Date(item.effective_at))} WAT</time>
        </div>
        <dl>
          {#each Object.entries(formatAuditFields(item.value)) as [label,value]}
            <div><dt>{label}</dt><dd>{value}</dd></div>
          {/each}
        </dl>
      </article>
    {:else}
      <p>Default settings are in effect. Saved changes will appear here.</p>
    {/each}
    {#if history.length > historyLimit}
      <button class="more" type="button" onclick={() => historyLimit += 5}>Show more changes</button>
    {/if}
  </section>
</div>

<style>
  .settings { container-type:inline-size; min-width:0; overflow-wrap:anywhere; }
  section { padding:clamp(1rem,2.5cqw,1.6rem); background:var(--surface); border:1px solid var(--line); border-radius:.85rem; margin-top:1rem; scroll-margin-top:1rem; }
  h2,h3,p { margin:0; }
  h2 { color:var(--navy); font-size:1.2rem; }
  h3 { font-size:1rem; }
  p,small,time,dt { color:var(--text-muted); font-size:var(--type-small); }
  p { margin-top:.4rem; }
  .current { margin-top:1rem; padding:.75rem 1rem; background:var(--surface-soft); border-radius:.5rem; color:var(--text); }
  .fields { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:1.1rem; margin-top:1.25rem; align-items:start; }
  label { display:grid; gap:.4rem; min-width:0; color:var(--text); font-size:var(--type-small); font-weight:600; }
  .reason { grid-column:1/-1; }
  input:not([type=checkbox]),textarea,select,button { font:inherit; box-sizing:border-box; min-height:2.7rem; padding:.6rem .75rem;
    border:1px solid var(--line); border-radius:.5rem; color:var(--text); background:var(--surface); }
  input:not([type=checkbox]),textarea,select { width:100%; min-width:0; font-weight:400; }
  input[type=file] { padding:.45rem; }
  textarea { resize:vertical; }
  small { font-weight:400; font-size:var(--type-meta); }
  .options { grid-column:1/-1; display:flex; flex-wrap:wrap; gap:.65rem 1.5rem; }
  .check { display:flex; align-items:center; font-weight:400; }
  .check input { width:1rem; height:1rem; accent-color:var(--action); }
  button { grid-column:1/-1; justify-self:start; font-size:var(--type-small); font-weight:700; cursor:pointer; background:var(--action); color:white; border-color:var(--action); padding-inline:1rem; }
  button:hover { background:var(--action-hover); }
  .brand { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .address { grid-column:2; grid-row:1/3; height:100%; grid-template-rows:auto 1fr; }
  .logo { grid-column:1; }
  .sender { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1.5rem; margin-top:1.25rem; }
  .sender .fields { margin:0; grid-template-columns:minmax(0,1fr); gap:.9rem; align-content:start; }
  .sender form + form { padding-left:1.5rem; border-left:1px solid var(--line); }
  .sender p { margin-top:-.55rem; }
  article { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,2fr); gap:1.25rem; padding:1rem 0; border-top:1px solid var(--line); }
  article:first-of-type { margin-top:1rem; }
  article:last-of-type { padding-bottom:0; }
  dl { margin:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr)); gap:.7rem; font-size:var(--type-small); }
  dd { margin:.15rem 0 0; font-weight:600; }
  .more { background:var(--surface); color:var(--blue); margin-top:1rem; border-color:var(--line); }
  .more:hover { background:var(--surface-soft); }
  @container (max-width:55rem) {
    .fields { grid-template-columns:repeat(2,minmax(0,1fr)); }
  }
  @container (max-width:40rem) {
    .fields,.sender,article { grid-template-columns:minmax(0,1fr); }
    .address,.logo { grid-column:auto; grid-row:auto; }
    .sender form + form { padding:1.25rem 0 0; border-left:0; border-top:1px solid var(--line); }
  }
  @container (max-width:28rem) {
    button { width:100%; }
  }
</style>
