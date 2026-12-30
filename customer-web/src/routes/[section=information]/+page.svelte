<script lang="ts">
  import InformationPage from '../../../../web/src/lib/product/InformationPage.svelte';
  import type { PageProps } from './$types';

  let { data, params }: PageProps = $props();
</script>

<main>
  <InformationPage section={params.section} name={data.branding.name} home="/"
    customer signedIn={data.unread !== null} supportEmail={data.supportEmail} />
</main>

<style>
  main { flex: 1; }
</style>
