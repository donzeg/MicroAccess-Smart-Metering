<script lang="ts">
  import { page } from '$app/state';
  import { developer, information, release } from './identity.js';

  let { customer = false }: { customer?: boolean } = $props();
  const year = new Date().getFullYear();
  const name = $derived(page.data.branding.name);
</script>

<footer class:customer>
  <div class="inner">
    <div class="identity">
      <span>© {year} <a href={developer.website}>{developer.name}</a></span>
      <span>{name} Smart Metering</span>
    </div>
    <div class="links">
      <span class="release">Version {release} · Preview</span>
      <nav aria-label="Product information">
        {#each Object.entries(information) as [section,label]}
          <a href={'/' + section} aria-current={page.url.pathname === '/' + section ? 'page' : undefined}>{label}</a>
        {/each}
      </nav>
    </div>
  </div>
</footer>

<style>
  footer {
    color: var(--text-muted, var(--muted));
    background: var(--surface, white);
    border-top: 1px solid var(--line);
    font-size: var(--type-meta);
    line-height: 1.5;
  }
  .inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .65rem 1.5rem;
    flex-wrap: wrap;
    padding: 1.15rem clamp(1rem, 2.5vw, 2rem);
  }
  .customer .inner {
    max-width: 73rem;
    margin: auto;
    padding-inline: 1.25rem;
  }
  .identity { display: grid; gap: .18rem; overflow-wrap: anywhere; }
  .identity a { font-weight: 700; }
  .links, nav { display: flex; flex-wrap: wrap; align-items: center; }
  .links { gap: .2rem 1.2rem; }
  nav { gap: .2rem 1.1rem; }
  a { color: var(--blue); text-decoration: none; }
  nav a { padding-block: .45rem; }
  a:hover, a[aria-current] { text-decoration: underline; text-underline-offset: .25rem; }
  a[aria-current] { font-weight: 700; }
  .release { white-space: nowrap; }
  @media (max-width: 600px) {
    .inner { padding: 1rem; }
    .links { display: grid; }
    nav a { padding-block: .65rem; }
  }
  @media print { footer { display: none; } }
</style>
