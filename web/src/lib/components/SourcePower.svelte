<script lang="ts">
  import { onMount } from 'svelte';
  import type { SourcePower } from '#lib/types.js';

  let { wall = false }: { wall?: boolean } = $props();
  let readings = $state<SourcePower['readings']>([]);
  let readingState = $state<'loading' | 'loaded' | 'unavailable'>('loading');
  let observedAt = $state(0);
  const clock = new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'medium'
  });
  const kilowatts = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 3 });

  onMount(() => {
    const abort = new AbortController();
    let inFlight = false;
    const load = async () => {
      if (document.visibilityState !== 'visible' || inFlight) return;
      inFlight = true;
      try {
        const response = await fetch('/energy-mix/power', { signal: abort.signal });
        if (wall && response.status === 401) { window.location.replace('/login'); return; }
        if (!response.ok) throw new Error('Power readings unavailable');
        const result = await response.json() as SourcePower;
        readings = result.readings;
        readingState = 'loaded';
      } catch {
        if (!abort.signal.aborted) readingState = 'unavailable';
      } finally {
        observedAt = Date.now();
        inFlight = false;
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    document.addEventListener('visibilitychange', load);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
      abort.abort();
    };
  });
</script>

<section class="power" class:wall aria-labelledby={wall ? undefined : 'latest-power'} aria-label={wall ? 'Latest measured power' : undefined}>
  {#if !wall}
  <header>
    <h2 id="latest-power">Latest measured power</h2>
    <p>MSM checks for new power readings every minute. The timestamp is when the meter recorded the reading.</p>
  </header>
  {/if}
  {#if readings.length}
    {#if readingState === 'unavailable'}<p class="status">Power readings could not be refreshed. Previous readings are shown.</p>{/if}
    <div class="readings">
      {#each readings as reading (reading.meterNumber)}
        <article data-role={reading.role}>
          <h3>{reading.name}</h3>
          {#if reading.sample}
            <strong>{kilowatts.format(reading.sample.powerKw)} kW</strong>
            <time datetime={reading.sample.measuredAt}>{clock.format(new Date(reading.sample.measuredAt))} WAT</time>
          {/if}
          {#if reading.status === 'unavailable'}
            <p>Meter reading unavailable</p>
          {:else if reading.status === 'missing'}
            <p>No recent meter reading</p>
          {:else if reading.sample && observedAt - Date.parse(reading.sample.measuredAt) > (reading.cadenceMinutes + 5) * 60_000}
            <p>Expected reading overdue</p>
          {/if}
        </article>
      {/each}
    </div>
  {:else}
    <p class="status">{readingState === 'loading' ? 'Checking the source meters…' : readingState === 'unavailable' ?
      'Power readings are temporarily unavailable.' : 'No source meters available.'}</p>
  {/if}
</section>

<style>
  .power { margin: 1rem 0; padding: 1rem; border: 1px solid var(--line); border-radius: .9rem; background: var(--surface); }
  .wall { padding: 0; margin: 0; border: 0; background: transparent; }
  .wall .readings { margin: 0; gap: 1vw; }
  .wall article { padding: 1vw 1.4vw; border-radius: 1rem; }
  .wall strong { font-size: clamp(1.5rem, 2.6vw, 3rem); line-height: 1.35; }
  .wall h3, .wall time, .wall p { font-size: var(--type-small); }
  .wall article p, .wall .status { color: var(--warning); font-weight: 650; }
  h2, h3, p { margin: 0; }
  h2 { font-size: 1.15rem; }
  p, time { color: var(--muted); font-size: var(--type-small); }
  header p { margin-top: .25rem; }
  .readings { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: .55rem; margin-top: .7rem; }
  article { padding: .65rem .8rem; border: 1px solid var(--line); border-inline-start: 3px solid var(--blue-accent); border-radius: .55rem; }
  article[data-role='solar_source'] { border-inline-start-color: #2ab34b; }
  h3 { font-size: var(--type-body); }
  strong { display: block; font-size: 1.35rem; }
  time { display: block; margin-top: .15rem; }
  .status, article p { margin-top: .45rem; }
</style>
