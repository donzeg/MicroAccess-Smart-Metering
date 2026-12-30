<script lang="ts">
  import { timestamp, type Inbox } from './portal.js';

  let { inbox, view, unread }: { inbox: Inbox; view: string; unread: number | null } = $props();
  const unreadUrl = '/?tab=notifications';
  const allUrl = unreadUrl + '&view=all';
  let readAction = $derived('?/readNotice&tab=notifications' + (view === 'all' ? '&view=all' : ''));
</script>

<div class="controls">
  <nav aria-label="Notification filters">
    <a href={unreadUrl} aria-current={view === 'unread' ? 'page' : undefined}>Unread</a>
    <a href={allUrl} aria-current={view === 'all' ? 'page' : undefined}>All</a>
  </nav>
  {#if (unread ?? 0) > 0 || inbox.notices.some(item => !item.read_at)}
    <form method="POST" action={readAction}>
      <button type="submit" name="all" value="1">Mark all as read</button>
    </form>
  {/if}
</div>

<div class="notice-list">
  {#each inbox.notices as item (item.id)}
    <article class:unread={!item.read_at}>
      <div class="notice-header">
        <h2>{item.title}{#if !item.read_at}<span class="unread-label">Unread</span>{/if}</h2>
        <small>{timestamp(item.created_at)}</small>
      </div>
      <p>{item.message}</p>
      <div class="actions">
        {#if !item.read_at}
          <form method="POST" action={readAction}>
            <input type="hidden" name="id" value={item.id} />
            {#if item.href && item.href !== unreadUrl}<button class="open" type="submit" name="open" value="1">View details</button>{/if}
            <button type="submit">Mark as read</button>
          </form>
        {:else if item.href && item.href !== unreadUrl}
          <a href={item.href}>View details</a>
        {/if}
      </div>
    </article>
  {:else}
    <p class="empty">{view === 'unread' ? 'You’re all caught up.' : 'You have no notifications yet.'}</p>
  {/each}
</div>

<style>
  .controls, nav, .notice-header, form { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .65rem; }
  .controls, .notice-header { justify-content: space-between; }
  .controls { margin-bottom: .85rem; }
  nav a, button { padding: .45rem .7rem; border: 1px solid #a9bfd9; border-radius: .55rem; background: white; color: var(--blue); text-decoration: none; }
  nav a[aria-current] { background: #e6f0ff; border-color: var(--action); font-weight: 680; }
  button { min-height: 2.55rem; cursor: pointer; }
  button.open { background: var(--action); border-color: var(--action); color: white; font-weight: 650; }
  .notice-list { display: grid; gap: .7rem; }
  article, .empty { border: 1px solid var(--line); border-radius: .8rem; padding: 1rem; background: white; overflow-wrap: anywhere; }
  article.unread { border-inline-start: 4px solid var(--action); }
  h2, p { margin: 0; }
  h2 { font-size: 1.08rem; color: var(--navy); }
  .unread-label { display: inline-block; margin-inline-start: .5rem; padding: .22rem .45rem; background: #e6f0ff; border-radius: .4rem; font-size: var(--type-small); }
  p, small { color: var(--muted); }
  article p { margin-top: .45rem; white-space: pre-wrap; }
  .actions:not(:empty) { margin-top: .65rem; }
</style>
