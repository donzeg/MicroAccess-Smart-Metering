<script lang="ts">
  import type { LayoutProps } from './$types';
  let { children }: LayoutProps = $props();
</script>

<svelte:head>
  <meta name="theme-color" content="#001d46" />
</svelte:head>
{@render children()}

<style>
  :root {
    font-family: Inter, Aptos, "Segoe UI", system-ui, sans-serif;
    color: #183356;
    background: #f5fafe;
    --navy: #001d46;
    --blue: #0058d6;
    --action: #0068ff;
    --muted: #526982;
    --line: #d7e5f5;
    --soft: #f2f7ff;
    --green: #087a2d;
    --light-green: #e9f6ec;
  }
  :global {
    body { margin: 0; }
    *, *::before, *::after { box-sizing: border-box; }
    a { color: var(--blue); }
    :focus-visible { outline: 2px solid var(--action); outline-offset: 3px; }
    button, input { font: inherit; }
  }
</style>
