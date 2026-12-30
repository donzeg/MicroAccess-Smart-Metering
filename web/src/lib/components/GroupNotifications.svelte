<script lang="ts">
  import type { AdminWorkspace } from '#lib/administration.js';
  import { roleLabels } from '#lib/administration.js';

  let {workspace,action}:{workspace:AdminWorkspace;action:string}=$props();
  let recipients = $state<string[]>([]);
  let selected = $state<string[]>([]);
  let frequency = $state('weekly');
  let topics = $derived(workspace.notificationTopics ?? []);
  let staff = $derived((workspace.staff ?? []).filter(member=>member.active && member.username!==workspace.access.actor));
  let selectedStaff = $derived(staff.filter(member=>recipients.includes(member.username)));
  let available = $derived(topics.filter(topic=>selectedStaff.every(member=>member.available.includes(topic.key)) &&
    (workspace.access.owner || (!['invalid','bills'].includes(topic.key) &&
      (topic.key!=='revenue' || workspace.access.revenueReports)))));
  let frequencies = $derived(['immediate','daily','weekly','monthly','recorded'].filter(value=>
    topics.filter(topic=>selected.includes(topic.key)).every(topic=>topic.frequencies.includes(value))));
  let removing = $derived(frequency==='off');
  let chosen = $derived(topics.filter(topic=>selected.includes(topic.key)));
  let compatible = $derived(removing || (frequencies.includes(frequency) && chosen.every(topic=>available.includes(topic))));
  const names:Record<string,string> = {immediate:'Immediate',daily:'Daily',weekly:'Weekly',monthly:'Monthly',recorded:'On bill entry'};
</script>

<section class="panel">
  <h2>Group notifications</h2>
  <p>Choose staff and notifications with the same schedule. Assigned emails continue when personal subscriptions are paused.</p>
  <form method="POST" {action}>
    <input type="hidden" name="type" value="group-notifications"/>
    <div class="columns">
      <fieldset>
        <legend>Recipients ({recipients.length})</legend>
        {#each staff as member (member.username)}
          <label>
            <input type="checkbox" name="recipients" value={member.username} bind:group={recipients}/>
            <span><strong>{member.username}</strong> · {member.permissions.map(role=>roleLabels[role]).join(', ')}
              {#if member.workEmail}<small>{member.workEmail} · Verified</small>{/if}
              {#if member.pendingEmail}<small>{member.pendingEmail} · Pending verification</small>
              {:else if !member.workEmail}<small>Add a work email under Staff accounts</small>{/if}
              {#each Object.entries(member.assigned ?? {}) as [key,assignment]}
                <small>{topics.find(t=>t.key===key)?.label} · {names[assignment.frequency]}
                  {['daily','weekly','monthly'].includes(assignment.frequency) ? assignment.time+' WAT' : ''}
                  {assignment.attachment==='none' ? '' : ' · '+assignment.attachment.toUpperCase()}</small>
              {/each}
            </span>
          </label>
        {:else}<p>There are no eligible staff accounts.</p>{/each}
      </fieldset>
      <fieldset>
        <legend>Notifications</legend>
        {#each topics as topic (topic.key)}
          <label>
            <input type="checkbox" name="topics" value={topic.key} bind:group={selected}
              disabled={!removing && !available.includes(topic) && !selected.includes(topic.key)}/>
            <span>{topic.label}
              {#if !removing && !available.includes(topic)}<small>Requires additional access</small>{/if}
            </span>
          </label>
        {/each}
      </fieldset>
    </div>
    <div class="schedule">
      <label>Delivery
        <select name="frequency" bind:value={frequency}>
          {#each Object.entries(names) as [key,label]}
            <option value={key} disabled={!frequencies.includes(key)}>{label}</option>
          {/each}
          <option value="off">Remove assignments</option>
        </select>
      </label>
      {#if !removing}
        <label>Time (WAT)<input type="time" name="time" value="07:00" disabled={['immediate','recorded'].includes(frequency)}/></label>
        <label>Attachment<select name="attachment">
          <option value="none">None</option><option value="pdf">PDF</option><option value="excel">Excel</option><option value="both">PDF and Excel</option>
        </select></label>
      {/if}
      <button disabled={!selectedStaff.length || !chosen.length || !compatible}>{removing ? 'Remove assignments' : 'Assign notifications'}</button>
    </div>
    {#if !compatible}<p role="status">Choose a delivery option and notifications available to every selected recipient.</p>{/if}
    {#if selectedStaff.some(member=>!member.workEmail)}
      <p>Delivery starts after each recipient confirms their work email. Add missing addresses under Staff accounts.</p>
    {/if}
  </form>
</section>

<style>
  .panel,fieldset {border:1px solid var(--line);border-radius:.85rem;background:var(--surface);padding:1rem;min-width:0;margin:1rem 0}
  h2 {margin:0;color:var(--navy);font-size:1.2rem}
  .panel {padding:1.25rem}
  form {margin-top:1rem}
  p,small {color:var(--text-muted)}
  legend {font-weight:700}
  .columns {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
  fieldset {max-height:26rem;overflow:auto}
  label {display:flex;align-items:flex-start;gap:.55rem;padding:.4rem 0;overflow-wrap:anywhere}
  small {display:block}
  .schedule {margin-top:1rem;display:flex;align-items:end;flex-wrap:wrap;gap:1rem}
  .schedule label {display:grid;padding:0}
  select,input[type=time],button {font:inherit;padding:.6rem;border:1px solid var(--line);border-radius:.5rem;color:var(--text);background:var(--surface-soft)}
  button {background:var(--action);color:white;cursor:pointer;font-weight:700}
  :disabled {opacity:.55;cursor:default}
  @container(max-width:42rem){.columns{grid-template-columns:1fr}}
  @container(max-width:30rem){.panel{padding:.85rem} .schedule label,.schedule button{width:100%} select,input[type=time]{min-width:0;max-width:100%}}
</style>
