<script lang="ts">
  import { enhance } from '$app/forms';
  import { X } from '@lucide/svelte';
  import { tick, type Snippet } from 'svelte';

  let { action, title, save, children, onSaved }: {
    action:string;
    title:string;
    save:string;
    children:Snippet;
    onSaved?:(fields:FormData)=>void;
  } = $props();
  let dialog:HTMLDialogElement;
  let open = $state(false);
  let busy = $state(false);
  let error = $state('');
  const heading = $props.id();

  export async function show() {
    error = '';
    open = true;
    await tick();
    dialog.showModal();
  }

  const submit: NonNullable<Parameters<typeof enhance>[1]> = ({cancel,formData}) => {
    if (busy) return cancel();
    busy = true;
    error = '';
    return async ({result, update}) => {
      try {
        if (result.type === 'failure') {
          error = String(result.data?.message ?? 'Check the details and try again.');
          await tick();
          dialog.querySelector('[role=alert]')?.scrollIntoView({block:'nearest'});
        } else {
          dialog.close();
          await update();
          if (result.type === 'success') onSaved?.(formData);
        }
      } finally {
        busy = false;
      }
    };
  };
</script>

<dialog bind:this={dialog} aria-labelledby={heading} onclose={()=>open=false}
  oncancel={event=>{if (busy) event.preventDefault();}}>
  {#if open}
    <header>
      <h2 id={heading}>{title}</h2>
      <button type="button" aria-label="Close" disabled={busy} onclick={()=>dialog.close()}><X size={20}/></button>
    </header>
    <form method="POST" {action} use:enhance={submit}>
      <div class="body">
        {@render children()}
        {#if error}<p role="alert">{error}</p>{/if}
      </div>
      <footer>
        <button type="button" disabled={busy} onclick={()=>dialog.close()}>Cancel</button>
        <button type="submit" disabled={busy}>{busy ? 'Saving…' : save}</button>
      </footer>
    </form>
  {/if}
</dialog>

<style>
  dialog { color:var(--text); background:var(--surface); width:min(43rem,calc(100vw - 1.5rem)); max-width:none;
    max-height:90dvh; border:1px solid var(--line); border-radius:1rem; padding:0; box-shadow:var(--shadow-lg); overflow-wrap:anywhere; }
  dialog::backdrop { background:rgb(0 18 43 / .5); }
  header,footer { display:flex; align-items:center; gap:.7rem; justify-content:space-between; padding:1rem 1.25rem; }
  header { border-bottom:1px solid var(--line); position:sticky; top:0; background:var(--surface); z-index:1; }
  h2 { font-size:1.2rem; margin:0; color:var(--navy); }
  .body { display:grid; gap:1rem; padding:1.25rem; }
  footer { border-top:1px solid var(--line); justify-content:flex-end; flex-wrap:wrap; }
  button { display:inline-flex; align-items:center; justify-content:center; font-size:var(--type-small); font-weight:600;
    color:var(--text); background:var(--surface); border:1px solid var(--line); border-radius:.5rem; padding:.65rem 1rem; cursor:pointer; }
  header button { padding:.4rem; }
  button[type=submit] { background:var(--action); color:white; border-color:var(--action); }
  button[type=submit]:hover { background:var(--action-hover); }
  button:disabled { opacity:.6; cursor:wait; }
  p { margin:0; color:var(--danger); }
  .body :global(label) { display:grid; gap:.35rem; font-size:var(--type-small); font-weight:600; min-width:0; }
  .body :global(input:not([type=checkbox])),.body :global(textarea),.body :global(select) {
    font:inherit; font-weight:400; width:100%; min-width:0; box-sizing:border-box; padding:.6rem .75rem;
    border:1px solid var(--line); background:var(--surface); border-radius:.5rem; color:var(--text); }
  .body :global(small) { color:var(--text-muted); font-weight:400; font-size:var(--type-meta); }
  @media(max-width:480px) { .body,header,footer { padding:.85rem; } }
</style>
