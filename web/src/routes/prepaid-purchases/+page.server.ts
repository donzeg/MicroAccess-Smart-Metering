import { fail, redirect } from '@sveltejs/kit';
import { clearManagementSession } from '#lib/server/session.js';
import { approveCustomerTransfer, loadCollections, loadCustomerPurchaseRegister, issueCustomerMeter, recheckCustomerPurchase, portalOperations } from '#lib/server/msmApi.js';
import { collectionsQuery } from '#lib/collections.js';
import type { PortalAlert, PortalFinance, PortalWorkspace } from '#lib/portalOperations.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, fetch, setHeaders, url }) => {
  setHeaders({ 'Cache-Control': 'private, no-store' });
  const token = cookies.get('msm_session');
  if (!token) redirect(303, '/login');
  const workspace = await portalOperations<PortalWorkspace>(fetch,token,'/workspace');
  if (workspace.status === 401) {
    clearManagementSession(cookies,url.protocol);
    redirect(303,'/login');
  }
  if (workspace.status === 403) redirect(303,'/administration');
  const access = workspace.data?.access;
  const requested = url.searchParams.get('view');
  if (requested === 'support' || requested === 'notices') {
    const id = url.searchParams.get('case');
    redirect(303, '/communications' + (requested === 'notices' ? '?view=notices' : id ? '?case='+encodeURIComponent(id) : ''));
  }
  if (requested === 'staff' || requested === 'audit') redirect(303,'/administration?view='+(requested==='staff'?'users':'audit'));
  const views = [
    ...(access?.finance ? ['purchases','collections','review','refunds'] : []),
    ...(access?.review && access.sites===null ? ['finance'] : []),
    ...(access?.buildings ? ['meters'] : []),
    'alerts'
  ];
  const view = requested && views.includes(requested) ? requested : views[0];
  const purchaseQuery = new URLSearchParams();
  const id = url.searchParams.get('id');
  const status = url.searchParams.get('status');
  const date = url.searchParams.get('date');
  if (view === 'review') purchaseQuery.set('queue','true');
  if (id) purchaseQuery.set('id',id);
  if (status) purchaseQuery.set('status',status);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Lagos', dateStyle: 'short' }).format(new Date());
  const range = { from: url.searchParams.get('from'), to: url.searchParams.get('to') || today };
  const ledgerQuery = view === 'collections' ? collectionsQuery(range, url.searchParams.get('page') ?? undefined)
    : new URLSearchParams({ mode: 'summary' });
  const [register,finance,alertFeed,collections] = await Promise.all([
    ['purchases','review','meters'].includes(view) ? loadCustomerPurchaseRegister(fetch,token,'?' + purchaseQuery) : null,
    view === 'finance' ? portalOperations<PortalFinance>(fetch,token,'/finance' + (date ? '?date=' + encodeURIComponent(date) : '')) : null,
    view === 'alerts' ? portalOperations<{ alerts: PortalAlert[] }>(fetch,token,'/alerts') : null,
    ['collections','purchases'].includes(view) ? loadCollections(fetch,token,ledgerQuery) : null
  ]);
  return { view,views,workspace: workspace.data, finance: finance?.data ?? null, alerts: alertFeed?.data?.alerts ?? [],
    register: register?.data ?? null, focused: id, status, focusedMeter: url.searchParams.get('meter'),
    collections: collections?.data ?? null, range, today,
    message: workspace.error?.message ?? register?.error?.message ?? finance?.error?.message ?? alertFeed?.error?.message ?? collections?.error?.message };

};

export const actions: Actions = {
  approve: async ({ cookies, fetch, request, url }) => {
    const token = cookies.get('msm_session');
    if (!token) redirect(303, '/login');
    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    const amount = String(form.get('amount') ?? '').trim();
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount)) {
      return fail(400, { checked: id, checkError: 'Enter the exact bank statement amount in naira and kobo.' });
    }
    const result = await approveCustomerTransfer(fetch, token, id, {
      amountKobo: Math.round(Number(amount) * 100),
      reference: String(form.get('reference') ?? ''),
      bankReceiptVerified: form.get('bankReceiptVerified') === 'yes'
    });
    if (result.status === 401) {
      clearManagementSession(cookies, url.protocol);
      redirect(303, '/login');
    }
    return result.data
      ? { checked: id, checkMessage: result.data.pendingApproval ? 'Transfer verified. A Finance Approver must approve it before credit posts.' : 'Transfer approved. MSM is posting the credit to SteamaCo.' }
      : fail(result.status, { checked: id, checkError: result.error?.message });
  },
  recheck: async ({ cookies, fetch, request, url }) => {
    const token = cookies.get('msm_session');
    if (!token) redirect(303, '/login');
    const id = String((await request.formData()).get('id') ?? '');
    const result = await recheckCustomerPurchase(fetch, token, id);
    if (result.status === 401) {
      clearManagementSession(cookies, url.protocol);
      redirect(303, '/login');
    }
    return result.data
      ? { checked: id, checkMessage: 'Verification requested. Refresh this page to see the result.' }
      : fail(result.status, { checked: id, checkMessage: result.error?.message });
  },
  operation: async ({ cookies,fetch,request,url }) => {
    const token = cookies.get('msm_session');
    if (!token) redirect(303,'/login');
    const fields = await request.formData();
    const type = String(fields.get('operation') ?? '');
    const field = (name: string) => String(fields.get(name) ?? '').trim();
    const id = field('id');
    let values: object;
    switch (type) {
      case 'orders/review':
        values = { id,reason: field('reason'),decision: field('decision') }; break;
      case 'meters/end':
        values = { digitalNumber: field('digitalNumber'),reason: field('reason') }; break;
      case 'finance/import': {
        const file = fields.get('file');
        if (!(file instanceof File) || !file.size || file.size > 300_000) return fail(400,{ message: 'Select a CSV file up to 300 KB.' });
        values = { csv: await file.text(), debit: field("direction")==="debit" }; break;
      }
      case 'finance/close':
        values = { date: field('date'),note: field('note') }; break;
      case 'refunds/open':
        values = { id,kind:field('kind'),reason: field('reason') }; break;
      case 'refunds/record':
        values = { id,kind: field('kind'),reference: field('reference'),verified: fields.has('verified'),
          amountKobo: field('amount') ? Math.round(Number(field('amount')) * 100) : undefined }; break;
      default: return fail(400,{ message: 'Unknown customer operations action.' });
    }
    const result = await portalOperations<{ imported?: number; duplicates?: number }>(fetch,token,'/' + type,values);
    if (result.status === 401) {
      clearManagementSession(cookies,url.protocol);
      redirect(303,'/login');
    }
    if (!result.data) return fail(result.status,{ message: result.error?.message, checked: id || null });
    return { success: type === 'finance/import' ? 'Imported ' + result.data.imported + (field('direction')==='debit'?' debits. ':' deposits. ') +
      result.data.duplicates + ' already on file.' : type==='refunds/open' ? 'Request sent for independent approval.' : 'Saved.', checked: id || null };
  },
  issue: async ({ cookies, fetch, request, url }) => {
    const token = cookies.get('msm_session');
    if (!token) redirect(303, '/login');
    const form = await request.formData();
    const result = await issueCustomerMeter(fetch, token, {
      digitalNumber: String(form.get('digitalNumber') ?? ''),
      meterNumber: String(form.get('meterNumber') ?? ''),
      email: String(form.get('email') ?? ''),
      moveIn: String(form.get('moveIn') ?? '') || undefined
    });
    if (result.status === 401) {
      clearManagementSession(cookies, url.protocol);
      redirect(303, '/login');
    }
    if (!result.data) return fail(result.status, { message: result.error?.message, issued: null });
    return { issued: result.data.digitalNumber, message: null };
  }
};
