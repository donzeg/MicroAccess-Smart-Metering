<script lang="ts">
  import AppShell from '#lib/components/AppShell.svelte';
  import InformationPage from '#lib/product/InformationPage.svelte';
  import ProductFooter from '#lib/product/ProductFooter.svelte';
  import type { PageProps } from './$types';

  let { data, params }: PageProps = $props();
  const access = $derived(data.shellUser?.access);
  const home = $derived(!access ? '/login' : access.owner ? '/' : access.executive ? '/executive' : '/profile');
</script>

{#snippet content()}
  <InformationPage section={params.section} name={data.branding.name} {home}
    signedIn={Boolean(access)} supportDesk={access?.support} />
{/snippet}

{#if access}
  <AppShell active="information" portalOnly>
    {@render content()}
  </AppShell>
{:else}
  <main>{@render content()}</main>
  <ProductFooter />
{/if}

<style>
  main { flex: 1; }
</style>
