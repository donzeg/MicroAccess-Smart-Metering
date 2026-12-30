import { randomUUID } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import { portalOperations } from '#lib/server/msmApi.js';
import { clearManagementSession } from '#lib/server/session.js';
import type { PortalCase, PortalMessage, PortalWorkspace } from '#lib/portalOperations.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, fetch, url, setHeaders }) => {
  setHeaders({ 'Cache-Control': 'private, no-store' });
  const token = cookies.get('msm_session');
  if (!token) redirect(303, '/login');
  const result = await portalOperations<PortalWorkspace>(fetch, token, '/workspace?view=communications');
  if (result.status === 401) {
    clearManagementSession(cookies, url.protocol);
    redirect(303, '/login');
  }
  if (result.status === 403) redirect(303, '/profile');
  const workspace = result.data;
  const requested = url.searchParams.get('view');
  const canSend = workspace && (workspace.access.buildings || workspace.access.executive);
  const view = requested === 'notices' && workspace?.access.buildings ? 'notices'
    : canSend && (requested === 'compose' || !workspace.access.support) ? 'compose' : 'inbox';
  const id = url.searchParams.get('case');
  const thread = id && view === 'inbox' && workspace?.access.support
    ? await portalOperations<{ case: PortalCase; messages: PortalMessage[] }>(fetch, token, '/cases/' + encodeURIComponent(id))
    : null;
  return { workspace, view, thread: thread?.data ?? null, requestId: randomUUID(),
    error: result.error?.message ?? thread?.error?.message ?? null };
};

export const actions: Actions = {
  operation: async ({ cookies, fetch, request, url }) => {
    const token = cookies.get('msm_session');
    if (!token) redirect(303, '/login');
    const fields = await request.formData();
    const field = (name: string) => String(fields.get(name) ?? '').trim();
    const type = field('operation');
    const id = field('id');
    let values: object;
    switch (type) {
      case 'cases/send':
        values = { meters: fields.getAll('meters'), subject: field('subject'), message: field('message'), requestId: field('requestId'), announcement: fields.has('announcement') };
        break;
      case 'cases/assign':
        values = { id, assignee: field('assignee') || null };
        break;
      case 'cases/reply':
        values = { id, message: field('message'), status: field('status') };
        break;
      case 'notices':
        values = { kind: field('kind'), title: field('title'), message: field('message'),
          digitalNumber: field('digitalNumber') || undefined, site: field('site') || undefined, effectiveAt: field('effectiveAt') + ':00+01:00' };
        break;
      default: return fail(400, { message: 'Select a communication action.' });
    }
    const result = await portalOperations<{ saved: boolean; changed?: boolean; queued?: boolean }>(fetch, token, '/' + type, values);
    if (result.status === 401) {
      clearManagementSession(cookies, url.protocol);
      redirect(303, '/login');
    }
    if (!result.data) return fail(result.status, {
      message: result.error?.message ?? 'Unable to save this message.', assignment: type === 'cases/assign'
    });
    if (type === 'cases/assign') {
      const name = field('assignee');
      const success = !name ? 'Conversation unassigned.'
        : !result.data.changed ? 'Already assigned to ' + name + '.'
        : result.data.queued ? 'Assigned to ' + name + '. Email queued.'
        : 'Assigned to ' + name + '. A verified work email is required for notifications.';
      return { success, assignment: true };
    }
    const success = type === 'cases/send' ? 'Sent to ' + fields.getAll('meters').length + (fields.getAll('meters').length===1 ? ' meter account.' : ' meter accounts.')
      : type === 'notices' ? 'Notice published.' : 'Reply sent.';
    return { success };
  }
};
