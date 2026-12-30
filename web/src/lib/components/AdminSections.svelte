<script lang="ts">
  import type { Mail } from '@lucide/svelte';
  let { label, sections, base, active }: {
    label:string;
    sections:{key:string;label:string;icon:typeof Mail}[];
    base:string;
    active:string;
  } = $props();
</script>

<nav aria-label={label} data-sveltekit-noscroll>
  {#each sections as section (section.key)}
    <a href={base + '&section=' + section.key} aria-current={active === section.key ? 'page' : undefined}>
      <section.icon size={18} aria-hidden="true" />{section.label}
    </a>
  {/each}
</nav>

<style>
  nav { display:flex; flex-wrap:wrap; gap:.4rem; padding:.4rem; background:var(--surface); border:1px solid var(--line); border-radius:.85rem; }
  nav a { display:flex; flex:1 1 auto; align-items:center; justify-content:center; gap:.5rem; padding:.7rem .65rem; border-radius:.55rem;
    color:var(--text-muted); font-size:var(--type-small); font-weight:600; text-decoration:none; }
  nav a:hover { color:var(--blue); background:var(--surface-soft); }
  nav a[aria-current] { color:var(--blue); background:var(--pale-blue); box-shadow:inset 0 0 0 1px var(--pale); }
  nav a :global(svg) { flex-shrink:0; }
  @container (max-width:55rem) {
    nav a { flex:1 1 11rem; }
  }
  @container (max-width:28rem) {
    nav { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
    nav a { justify-content:flex-start; gap:.35rem; padding:.55rem; font-size:var(--type-meta); }
    nav a:last-child:nth-child(odd) { grid-column:1/-1; }
  }
</style>
