<script lang="ts">
  let { path, query = new URLSearchParams(), label }: {
    path: string; query?: URLSearchParams; label: string;
  } = $props();

  function documentUrl(print: boolean) {
    const params = new URLSearchParams(query);
    if (print) params.set('print', '1');
    return path + (params.size ? '?' + params.toString() : '');
  }
</script>

<div class="pdf-actions">
  <a href={documentUrl(true)} target="_blank" rel="noopener" aria-label={'Open ' + label + ' PDF for printing'}>Print PDF</a>
  <a href={documentUrl(false)} aria-label={'Download ' + label + ' PDF'}>Download PDF</a>
</div>

<style>
  .pdf-actions { display: flex; gap: .4rem; flex-wrap: wrap; align-items: center; }
  a { border: 1px solid var(--line); border-radius: .55rem; padding: .45rem .65rem; text-decoration: none; font-weight: 660; }
  a:last-child { border-color: var(--action); background: var(--action); color: white; }
</style>
