<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { naira, units } from './portal.js';

  let { action, initialAmount, tariffKobo }: { action: string; initialAmount?: number | string; tariffKobo: number } = $props();
  let amount = $state(untrack(() => initialAmount ? Number(initialAmount) : undefined));
  const presets = [5000, 7000, 10000];
</script>

<form method="POST" {action}>
  <label for="amount">Amount to spend (₦)</label>
  <input id="amount" name="amount" type="number" min="0.01" max="21474836.47" step="0.01"
    inputmode="decimal" placeholder="Enter amount" required bind:value={amount} />
  <div class="presets">
    {#each presets as preset (preset)}
      <button type="button" aria-pressed={amount === preset} onclick={() => amount = preset}>{naira(preset * 100).replace(/\.00$/, '')}</button>
    {/each}
  </div>
  <p aria-live="polite">
    {#if amount && amount > 0}<strong>{units(Math.round(amount * 100), tariffKobo)} kWh estimated</strong> · {/if}
    {naira(tariffKobo)}/kWh
  </p>
  <button type="submit" class="primary">Review top-up <ArrowRight size={17} aria-hidden="true" /></button>
</form>

<style>
  form { display: grid; gap: .55rem; }
  label { color: var(--navy); font-weight: 660; }
  input { min-width: 0; min-height: 2.8rem; background: var(--soft); border: 1px solid #a9bfd9; border-radius: .6rem; padding: .55rem .65rem; color: var(--navy); }
  p { margin: .2rem 0; color: var(--muted); }
  .presets { display: flex; flex-wrap: wrap; gap: .45rem; }
  button { min-height: 2.6rem; cursor: pointer; border-radius: .55rem; }
  .presets button { color: var(--navy); border: 1px solid #a9bfd9; background: white; padding: .35rem .65rem; }
  .presets button[aria-pressed=true] { border-color: var(--action); color: var(--blue); background: #e6f0ff; }
  .primary { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; padding: .55rem .8rem; color: white; border: 1px solid var(--action); background: var(--action); font-weight: 680; }
</style>
