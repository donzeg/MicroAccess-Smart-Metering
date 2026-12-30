<script lang="ts">
  import ProductFooter from '#lib/product/ProductFooter.svelte';
  import { onMount } from 'svelte';
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  let {data,form}:PageProps=$props();
  let token=$state('');
  let ready=$state(false);
  onMount(()=>{
    token=window.location.hash.slice(1);
    ready=true;
  });
</script>
<svelte:head><title>Confirm work email | {data.branding.name}</title></svelte:head>
<main>
  <h1>Confirm your work email</h1>
  <p>{data.branding.name} Smart Metering</p>
  {#if form?.message}<p role="status">{form.message}</p>{/if}
  {#if !form?.success && ready}
    {#if /^[a-f0-9]{64}$/.test(token)}
      <form method="POST" use:enhance>
        <input type="hidden" name="token" value={token}/>
        <button>Confirm email</button>
      </form>
    {:else}<p>Open the confirmation link from your invitation email.</p>{/if}
  {/if}
</main>
<ProductFooter />
<style>
  main {margin:10vh auto auto;padding:2rem;max-width:28rem;background:var(--surface);border-radius:1rem;box-shadow:var(--shadow-sm)}
  h1 {color:var(--navy);font-size:1.5rem}
  button {background:var(--action);border:0;color:white;border-radius:.6rem;padding:.75rem 1rem;font-weight:700;cursor:pointer}
</style>
