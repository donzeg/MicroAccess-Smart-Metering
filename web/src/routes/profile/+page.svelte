<script lang="ts">
  import AppShell from '#lib/components/AppShell.svelte';
  import PageHeader from '#lib/components/PageHeader.svelte';
  import { purchaseAccess } from '#lib/administration.js';
  import { labels } from '#lib/profile.js';
  import type { PageProps, SubmitFunction } from './$types';
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { CheckCircle2, Mail, ShieldCheck, UserRound } from '@lucide/svelte';

  let {data,form}:PageProps = $props();
  let p = $derived(data.profile);
  let access = $derived(p.access);
  let busy = $state(false);
  const drafts = $state(untrack(()=>Object.fromEntries(p.topics.map(topic=>[topic.key,{
    frequency:topic.schedule?.frequency ?? 'off',
    time:topic.schedule?.time || '07:00',
    attachment:topic.schedule?.attachment ?? 'none'
  }]))));
  let tab = $derived(data.tab==='subscriptions' || data.tab==='history' ? data.tab : 'profile');
  const frequencies:Record<string,string> = {off:'In-app only',immediate:'Immediate',daily:'Daily',weekly:'Weekly',
    monthly:'Monthly',recorded:'On bill entry'};
  const date = (value:string|number) => new Date(value).toLocaleString('en-GB',{
    timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'
  })+' WAT';
  const submitSubscription: SubmitFunction = ({formData}) => {
    const preview = formData.get('action') === 'preview';
    const key = String(formData.get('topic'));
    if (!formData.get('time')) {
      drafts[key].time = p.topics.find(topic=>topic.key===key)?.schedule?.time || '07:00';
      formData.set('time',drafts[key].time);
    }
    busy = true;
    return async ({update})=>{
      try { await update({reset:false,invalidateAll:!preview}); } finally { busy=false; }
    };
  };
  const submit = () => {
    busy=true;
    return async ({update}:{update:()=>Promise<void>})=>{
      try { await update(); } finally { busy=false; }
    };
  };
  $effect(()=>{
    if (p.theme) {
      document.documentElement.dataset.theme=p.theme;
      document.cookie='msm_theme='+p.theme+'; Path=/; SameSite=Strict';
      localStorage.setItem('msm_theme',p.theme);
    }
  });
</script>

<svelte:head><title>My Profile | MicroAccess Smart Metering</title></svelte:head>
<AppShell active="profile" portalOnly={!access.owner || access.sites!==null} allowExecutive={access.executive}
  allowRevenue={access.revenueReports} allowReports={access.executive} allowAdministration={access.administrators} allowPurchases={purchaseAccess(access)}>
  <PageHeader eyebrow="Personal settings" title={tab==='profile' ? 'My Profile' : 'Alerts & notifications'} />
  <nav aria-label="Account settings">
    <a href="/profile" aria-current={tab==='profile'?'page':undefined}>My Profile</a>
    {#if access.owner && !access.sites}<a href="/alerts">Active alerts</a>
    {:else if purchaseAccess(access)}<a href="/prepaid-purchases?view=alerts">Active alerts</a>{/if}
    <a href="/profile?tab=subscriptions" aria-current={tab==='subscriptions'?'page':undefined}>Subscriptions</a>
    <a href="/profile?tab=history" aria-current={tab==='history'?'page':undefined}>Delivery history</a>
  </nav>
  {#if form?.message && !(tab==='subscriptions' && form.topic)}
    <p class="feedback" class:failure={!form.success} role="status">{form.message}</p>
  {/if}
  {#if tab==='profile'}
    <div class="grid">
      <section>
        <h2><UserRound size={20}/>Account preferences</h2>
        <p>{access.actor} · {access.sites?.join(', ') ?? 'All sites'}</p>
        <form method="POST" use:enhance={submit}>
          <label>Display name<input name="name" required maxlength="100" value={p.name}/></label>
          <label>Default landing page
            <select name="landing" value={p.landing ?? ''}>
              <option value="">Workspace default</option>
              {#each p.pages as page}<option value={page}>{labels[page]}</option>{/each}
            </select>
          </label>
          <label>Preferred site
            <select name="site" value={p.site}>
              <option value="">All assigned sites</option>
              {#each p.sites as site}<option value={site}>{site}</option>{/each}
            </select>
          </label>
          <label>Default energy reporting period
            <select name="range" value={p.range}>
              <option value="today">Today</option><option value="7d">7 days</option>
              <option value="30d">30 days</option><option value="12m">12 months</option>
              <option value="ytd">Year to date</option>
            </select>
          </label>
          <label>Theme<select name="theme" value={p.theme ?? 'light'}><option value="light">Light</option><option value="dark">Dark</option></select></label>
          <button name="action" value="preferences" disabled={busy}>Save profile</button>
        </form>
      </section>
      <div class="stack">
        <section>
          <h2><Mail size={20}/>Work email</h2>
          {#if p.email}<p class="verified"><CheckCircle2 size={17}/>{p.email} · Verified</p>{/if}
          {#if !p.emailConfigured}<p>Staff email delivery is unavailable. Check the email sender in Administration.</p>{/if}
          {#if p.invitationPending}
            <p>Use the confirmation link sent by your administrator.</p>
          {:else if p.pending}
            <form method="POST" use:enhance={submit}>
              <label>Code sent to {p.pending}
                <input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Six-digit code" required />
              </label>
              <button name="action" value="verify" disabled={busy}>Verify email</button>
            </form>
          {/if}
          {#if !p.invitationPending && !p.topics.some(topic=>topic.assigned)}
          <form method="POST" use:enhance={submit}>
            <label>{p.email ? 'New work email' : 'Work email'}<input name="email" type="email" required value={p.pending ?? ''} autocomplete="email"/></label>
            <label>Current password<input type="password" name="current" autocomplete="current-password" required/></label>
            <button name="action" value="email" disabled={busy || !p.emailConfigured}>{p.pending ? 'Send a new code' : 'Send verification code'}</button>
          </form>
          {:else if !p.invitationPending}<p>Contact your administrator to change the address for assigned notifications.</p>{/if}
        </section>
        <section>
          <h2><ShieldCheck size={20}/>Security</h2>
          <form method="POST" use:enhance={submit}>
            <label>Current password<input type="password" required name="current" autocomplete="current-password"/></label>
            <label>New password<input type="password" name="password" autocomplete="new-password" minlength="14" maxlength="128" placeholder="At least 14 characters"/></label>
            <label>Confirm new password<input type="password" name="confirm" autocomplete="new-password"/></label>
            <div class="actions">
              <button name="action" value="security" disabled={busy}>Change password</button>
              <button class="secondary" formnovalidate name="action" value="sessions" disabled={busy}>Sign out other sessions</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  {:else if tab==='subscriptions'}
    <section>
      <h2><Mail size={20}/>Email delivery</h2>
      {#if p.access.roles.includes('support')}
        <p>Customer messages are sent to your verified work email for sites you support. Pausing reports does not pause these messages.</p>
      {/if}
      {#if p.email}
        <p>{p.email} · {p.paused?'Personal subscriptions paused':'Email enabled'}</p>
        <form class="actions" method="POST" use:enhance={submit}>
          <button name="action" value="test" disabled={busy || !p.emailConfigured}>Send test email</button>
          <button class="secondary" name="action" value="pause" disabled={busy}>{p.paused?'Resume':'Pause'} personal subscriptions</button>
        </form>
      {:else}
        <p><a href="/profile">Verify your work email</a> to enable subscriptions.</p>
      {/if}
      <p>Daily reports cover yesterday. Weekly reports arrive on Monday for the previous week. Monthly reports arrive on the first day of the month. All times are WAT.</p>
      <p>Immediate alerts and bill-entry emails use the event time. The time you choose applies to scheduled reports. Emails include a summary and a link to the app. Attachments are optional.</p>
    </section>
    {#each p.topics as topic (topic.key)}
      {@const schedule = topic.schedule}
      <section class="subscription">
        {#if topic.assigned}
          <h2>{topic.label}</h2>
          <p>Assigned by Administration · {frequencies[topic.assigned.frequency]}
            {p.email && topic.assigned.next ? ' · Next send '+date(topic.assigned.next) : ''}
            · {topic.assigned.attachment==='none' ? 'No attachment' : topic.assigned.attachment.toUpperCase()}</p>
          {#if !p.email}<small>Pending verification</small>{/if}
        {:else}
        <form method="POST" use:enhance={submitSubscription}>
          <input type="hidden" name="topic" value={topic.key}/>
          <div><h2>{topic.label}</h2>
            {#if p.site && ['collections','health','fault','offline','tamper','digest'].includes(topic.key)}<small>{p.site} · </small>{/if}
            <small>{schedule?.next && !p.paused ? 'Next send '+date(schedule.next) : p.paused ? 'Paused' : frequencies[schedule?.frequency ?? 'off']}</small>
          </div>
          <label>Delivery<select name="frequency" bind:value={drafts[topic.key].frequency}>
            <option value="off">In-app only</option>
            {#each topic.frequencies as frequency}<option value={frequency}>{frequencies[frequency]}</option>{/each}
          </select></label>
          <label>Time (WAT)<input type="time" name="time" bind:value={drafts[topic.key].time}/></label>
          <label>Attachment<select name="attachment" bind:value={drafts[topic.key].attachment}>
            <option value="none">None</option><option value="pdf">PDF</option>
            <option value="excel">Excel</option><option value="both">PDF and Excel</option>
          </select></label>
          <div class="actions">
            <button class="secondary" name="action" value="preview" disabled={busy}>Preview</button>
            <button name="action" value="subscribe" disabled={busy || !p.email}>Save</button>
          </div>
        </form>
        {/if}
        {#if form?.message && form.topic===topic.key}
          <p class="feedback" class:failure={!form.success} role="status">{form.message}</p>
        {/if}
        {#if form?.preview && form.topic===topic.key}
          <article>
            <h2>{form.preview.title}</h2><p>{form.preview.period}</p>
            {#each form.preview.lines as line}<div>{line}</div>{/each}
            {#each form.preview.charts as chart}
              <h3>{chart.label}</h3>
              {#each chart.values as [label,value]}
                <div class="bar">{label}<meter min="0" max={Math.max(1,...chart.values.map(v=>v[1]))} {value}></meter>{value}</div>
              {/each}
            {/each}
            <a href={form.preview.href}>Open report in MicroAccess</a>
          </article>
        {/if}
      </section>
    {/each}
    {#if !p.topics.length}<p>Your current role has no report subscriptions.</p>{/if}
  {:else}
    <section>
      <h2>Recent email activity</h2>
      {#each p.history as item}
        <div class="history">
          <strong>{item.topic}</strong><span>{date(item.created_at)}</span>
          <span class:failure={item.status==='failed'}>{item.status} · {item.attempts} attempts</span>
          {#if item.failure}<small>{item.failure}</small>{/if}
        </div>
      {:else}<p>There are no emails in your delivery history yet.</p>{/each}
    </section>
  {/if}
</AppShell>

<style>
  nav,.actions,h2,.verified,.history,.bar {display:flex;align-items:center;gap:.65rem;flex-wrap:wrap}
  nav {margin-bottom:1.15rem;gap:1rem}
  a {color:var(--blue);font-weight:650}
  nav a {text-decoration:none;padding:.55rem 0;border-bottom:3px solid transparent}
  nav a[aria-current] {border-color:var(--blue)}
  .grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;align-items:start}
  section,article {padding:1.3rem;border-radius:1rem;background:var(--surface);border:1px solid var(--line);margin-bottom:1rem;overflow-wrap:anywhere}
  h2 {font-size:1.1rem;margin:0;color:var(--navy)}
  p,small {color:var(--text-muted)}
  form {display:grid;gap:1rem;margin-top:1rem}
  label {display:grid;gap:.4rem;font-size:.92rem;font-weight:650;min-width:0}
  input,select,button {box-sizing:border-box;padding:.68rem .8rem;border-radius:.62rem;border:1px solid var(--line);color:var(--text);background:var(--surface-soft);min-width:0}
  button {color:white;background:var(--action);border:none;cursor:pointer;font-weight:700;justify-self:start}
  button:disabled {opacity:.52;cursor:default}
  .secondary {color:var(--blue);background:var(--pale-blue)}
  .feedback,article {padding:1rem;background:var(--surface-soft);border-radius:.7rem;margin:1rem 0}
  .verified,.feedback {color:var(--success)}
  .failure {color:var(--danger)}
  .subscription form {grid-template-columns:1.6fr 1fr .85fr 1fr auto;align-items:center;margin:0}
  .history {border-bottom:1px solid var(--line);padding:1rem 0;justify-content:space-between}
  .history span:last-of-type {text-transform:capitalize}
  .bar {margin-bottom:.4rem}
  meter {flex:1;min-width:4rem;height:1.35rem}
  @media(max-width:1150px){.subscription form {grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:780px){.grid,.subscription form {grid-template-columns:minmax(0,1fr)}}
</style>
