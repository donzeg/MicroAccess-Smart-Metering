<script lang="ts">
  import { goto } from '$app/navigation';
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import type { Activity } from './portal.js';
  import { fullDate, periodLabel, periods, type UsageWindow } from './usage.js';

  let { activity, window, number, showDetails }: {
    activity:Activity | null;
    window:UsageWindow;
    number:string;
    showDetails:boolean;
  } = $props();
  let chart = $state<HTMLDivElement>();
  $effect(() => {
    const index = rows.map(item=>item.kwh!==null).lastIndexOf(true);
    if (chart && index >= 0) {
      chart.scrollLeft = (index+1)*chart.scrollWidth/rows.length - chart.clientWidth;
    }
  });
  const rows = $derived(activity?.usage ?? []);
  const recorded = $derived(rows.filter(item => item.kwh !== null));
  const peak = $derived(Math.max(0,...recorded.map(item => item.kwh!)));
  const total = $derived(recorded.reduce((sum,item) => sum + item.kwh!,0));
  const incomplete = $derived(rows.some(item=>item.kwh===null || item.partial));
  const format = new Intl.NumberFormat('en-NG',{maximumFractionDigits:3});
  const last = $derived(activity?.latestReading
    ? new Date(Date.parse(activity.latestReading)+3600000).toISOString().slice(0,10) : null);
  const base = $derived('/?tab=meters&' + (showDetails ? 'meter' : 'usageMeter') + '=' + encodeURIComponent(number));
  const link = (period:string, end?:string) => base+'&period='+period+(end ? '&end='+end : '');
  function change(period:string) {
    void goto(link(period),{reset:false});
  }
  function description(item:Activity['usage'][number]) {
    return periodLabel(item.period)+' · '+(item.kwh===null ? 'No reading' :
      format.format(item.kwh)+' kWh'+(item.partial ? ' · Partial' : ''));
  }
</script>

<section id="usage" aria-label="Meter usage">
  <div class="heading">
    <h3>Usage</h3>
    <select aria-label="Usage period" value={window.period} onchange={event=>change(event.currentTarget.value)}>
      {#each Object.entries(periods) as [key,entry]}<option value={key}>{entry.label}</option>{/each}
    </select>
  </div>
  <div class="dates" data-sveltekit-noscroll>
    <a href={link(window.period,window.previous)} aria-label="Previous period"><ChevronLeft size={18}/></a>
    <span aria-live="polite">{fullDate(window.from)} – {fullDate(window.to)}</span>
    {#if window.next}
      <a href={link(window.period,window.next)} aria-label="Next period"><ChevronRight size={18}/></a>
    {:else}
      <button aria-label="Next period" disabled><ChevronRight size={18}/></button>
    {/if}
  </div>
  {#if recorded.length}
    <div class="total"><strong>{format.format(total)} kWh</strong><span>Recorded usage</span></div>
    <div class="scroll" bind:this={chart} role="region" aria-label="Usage chart by {window.group}">
      <div class="chart" style="--count:{rows.length}">
        {#each rows as item (item.period)}
          <div class="point" title={description(item)} aria-label={description(item)} role="img">
            <div class="bar-space">
              {#if item.kwh===null}<span>—</span>
              {:else if item.kwh===0}<span>0</span>
              {:else}<span class="bar" class:partial={item.partial} style:height={Math.max(4,item.kwh/peak*100)+'%'}></span>{/if}
            </div>
            <small>{periodLabel(item.period)}</small>
          </div>
        {/each}
      </div>
    </div>
    {#if incomplete}<p>Some readings are missing. The total covers recorded usage only.</p>{/if}
  {:else}
    <p class="empty">{activity ? 'No usage readings for this period.' : 'Usage is temporarily unavailable.'}</p>
    {#if last && last<window.from}<p>Last reading · {fullDate(last)}</p>{/if}
  {/if}
</section>

<style>
  section { min-width:0; padding:1rem; background:var(--soft); border:1px solid var(--line); border-radius:.85rem; }
  .heading,.dates,.total { display:flex; gap:.55rem; align-items:center; justify-content:space-between; }
  h3 { margin:0; color:var(--navy); font-size:1.05rem; }
  select,.dates a,button { border:1px solid var(--line); border-radius:.55rem; background:white; color:var(--blue); font-weight:600; }
  select { padding:.5rem .65rem; font-size:var(--type-small); }
  .dates { margin-top:.65rem; text-align:center; color:var(--muted); font-size:var(--type-small); }
  .dates a,button { display:grid; place-items:center; width:2.35rem; height:2.35rem; flex-shrink:0; }
  button:disabled { color:#8699ae; background:transparent; }
  .dates a:hover { background:#e6f0ff; }
  .total { margin-top:.8rem; flex-wrap:wrap; color:var(--navy); }
  .total span,p,.bar-space span,small { color:var(--muted); font-size:var(--type-meta); }
  .scroll { overflow-x:auto; margin:.75rem 0 .4rem; }
  .chart { display:grid; grid-template-columns:repeat(var(--count),minmax(2.8rem,1fr)); gap:.35rem; }
  .point { text-align:center; }
  .bar-space { display:flex; align-items:end; justify-content:center; height:5.2rem; border-bottom:1px solid #c7d8ed; }
  .bar { width:min(1.55rem,70%); background:var(--action); border-radius:.28rem .28rem 0 0; }
  .partial { background:repeating-linear-gradient(135deg,#0068ff 0 5px,#8db6ee 5px 8px); }
  small { display:block; margin-top:.3rem; font-size:.76rem; white-space:nowrap; }
  p { margin:.4rem 0 0; }
  .empty { margin-top:1rem; color:var(--navy); font-weight:600; }
  @media(max-width:390px) { section { padding:.75rem; } .dates { font-size:.85rem; } }
</style>
