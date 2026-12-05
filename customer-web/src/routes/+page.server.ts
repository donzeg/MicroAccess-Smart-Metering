import { randomUUID } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { reportViews, type Activity, type AssignedMeter, type Inbox, type Meter, type Order, type ReceiptList, type ReportView, type SupportCase, type SupportMessage } from '../lib/portal.js';

const sessionName = 'msm_customer_portal';
const cookieOptions = (url: URL) => ({ path: '/', httpOnly: true, sameSite: 'lax' as const, secure: url.protocol === 'https:' });
const api = () => (process.env.MSM_API_BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');

async function request<T>(fetcher: typeof fetch, path: string, token?: string, data?: object) {
  try {
    const response = await fetcher(api() + '/api/v1/customer-portal' + path, {
      method: data ? 'POST' : 'GET',
      headers: {
        ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(22_000)
    });
    const body = await response.json();
    return response.ok
      ? { data: body as T, status: response.status, message: null }
      : { data: null, status: response.status, message: response.status < 500
          ? body.message ?? 'The request could not be completed.'
          : path.startsWith('/email') ? 'Email verification is temporarily unavailable.' : 'The service is temporarily unavailable.' };
  } catch {
    return { data: null, status: 503, message: 'The service is temporarily unavailable.' };
  }
}

interface Account {
  email: string;
  meters: AssignedMeter[];
  orders: Order[];
  paymentMethod: Order['method'];
  purchasesAvailable: boolean;
}

const authSession = (token: string | undefined) => token || redirect(303, '/');

async function supportForm(form: FormData) {
  const file = form.get('file');
  if (file instanceof File && file.size > 480 * 1024) return null;
  const attachment = file instanceof File && file.size ? {
    type: file.type, data: Buffer.from(await file.arrayBuffer()).toString('base64')
  } : undefined;
  return { message: String(form.get('message') ?? ''), attachment };
}

const tabs = ['meters', 'purchase', 'reports', 'settings', 'support'] as const;
type Tab = typeof tabs[number];
const emptyViews = { tab: 'meters' as Tab, report: 'usage' as ReportView, activity: null as Activity | null,
  receipts: null as ReceiptList | null, inbox: null as Inbox | null,
  cases: [] as SupportCase[], thread: null as { case: SupportCase; messages: SupportMessage[] } | null, selected: null as string | null,
  from: '', to: '', group: 'day', supportOrder: null as Order | null };

export const load: PageServerLoad = async ({ cookies, url, setHeaders, fetch, depends }) => {
  setHeaders({ 'Cache-Control': 'private, no-store' });
  depends('msm:customer-order');
  const token = cookies.get(sessionName);
  const branding = (await request<{name:string;customLogo:boolean}>(fetch,'/branding')).data ?? {name:'MicroAccess',customLogo:false};
  const registration = url.searchParams.has('register');
  const legacyAddMeter = url.searchParams.has('add-meter');
  let availability = { emailEnabled: true, paymentsEnabled: false };
  if (!token) {
    if (legacyAddMeter) redirect(303, '/');
    availability = (await request<typeof availability>(fetch, '/availability')).data ?? { ...availability, emailEnabled: false };
    return { ...emptyViews, branding, registration, availability, account: null, meter: null, order: null, error: null, requestId: null };
  }
  const result = await request<Account>(fetch, '/account', token);
  if (!result.data) {
    if (result.status === 401) {
      cookies.delete(sessionName, cookieOptions(url));
      redirect(303, registration ? '/?register=1' : '/');
    }
    return { ...emptyViews, branding, registration, availability, account: null, meter: null, order: null, error: result.message, requestId: null };
  }
  if (registration || legacyAddMeter) redirect(303, '/?tab=settings#add-meter');
  const orderId = url.searchParams.get('order');
  const requestedTab = url.searchParams.get('tab');
  const requestedMeter = url.searchParams.get('meter');
  const reportShortcut = reportViews.find(view => view.key === requestedTab)?.key;
  const report = reportShortcut ?? reportViews.find(view => view.key === url.searchParams.get('report'))?.key ?? 'usage';
  const tab = orderId ? 'purchase' : reportShortcut ? 'reports' : requestedTab === 'notifications' ? 'settings'
    : tabs.find(item => item === requestedTab) ?? (requestedMeter && !requestedTab ? 'purchase' : 'meters');
  const meter = result.data.meters.find(entry => entry.digitalNumber === requestedMeter)
    ?? (tab === 'purchase' ? undefined : result.data.meters[0]);
  const selected = meter?.digitalNumber ?? null;
  const from = url.searchParams.get('from') ?? '';
  const to = url.searchParams.get('to') ?? '';
  const group = url.searchParams.get('group') ?? 'day';
  const dates = new URLSearchParams({ group, ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const meterTab = tab === 'meters' || (tab === 'reports' && report !== 'receipts');
  const [activity, receipts, inbox, caseList, supportOrder, quote, order] = await Promise.all([
    meterTab && selected ? request<Activity>(fetch, '/meters/' + encodeURIComponent(selected) + '/activity?' + dates, token) : null,
    tab === 'reports' && report === 'receipts' && selected
      ? request<ReceiptList>(fetch, '/receipts?' + new URLSearchParams({ ...Object.fromEntries(dates), meter: selected }), token) : null,
    tab === 'settings' ? request<Inbox>(fetch, '/inbox', token) : null,
    tab === 'support' ? request<{ cases: SupportCase[] }>(fetch, '/cases', token) : null,
    tab === 'support' && url.searchParams.has('purchase')
      ? request<Order>(fetch, '/orders/' + encodeURIComponent(url.searchParams.get('purchase')!), token) : null,
    tab === 'purchase' && !orderId && meter?.active !== false && selected
      ? request<Meter & { tariffKobo: number }>(fetch, '/meters/' + encodeURIComponent(selected), token) : null,
    orderId ? request<Order>(fetch, '/orders/' + encodeURIComponent(orderId), token) : null
  ]);
  const openCase = caseList?.data?.cases.find(item => item.id === url.searchParams.get('case'));
  const thread = openCase ? await request<{ messages: SupportMessage[] }>(fetch, '/cases/' + openCase.id, token) : null;
  return {
    ...emptyViews, branding, tab, report, selected, from, to, group, activity: activity?.data ?? null, receipts: receipts?.data ?? null, inbox: inbox?.data ?? null,
    cases: caseList?.data?.cases ?? [], thread: openCase && thread?.data ? { case: openCase, messages: thread.data.messages } : null,
    supportOrder: supportOrder?.data ?? null, registration, availability, account: result.data, meter: quote?.data ?? null, order: order?.data ?? null,
    error: order?.message ?? quote?.message ?? activity?.message ?? receipts?.message ?? inbox?.message ?? caseList?.message ?? thread?.message ?? supportOrder?.message ?? null, requestId: randomUUID()
  };
};

export const actions: Actions = {
  requestCode: async ({ fetch, request: incoming }) => {
    const form = await incoming.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const digitalNumber = String(form.get('digitalNumber') ?? '').trim().toUpperCase();
    const result = await request<{ sent: boolean }>(fetch, '/email/request', undefined, { email, digitalNumber });
    if (!result.data) return fail(result.status, { message: result.message, email, digitalNumber, codeSent: false });
    return { email, digitalNumber, codeSent: true };
  },
  verify: async ({ cookies, fetch, request: incoming, url }) => {
    const form = await incoming.formData();
    const email = String(form.get('email') ?? '');
    const digitalNumber = String(form.get('digitalNumber') ?? '');
    const result = await request<{ token: string; expiresIn: number }>(fetch, '/email/verify', undefined, {
      email, digitalNumber, code: String(form.get('code') ?? '').trim()
    });
    if (!result.data) return fail(result.status, { message: result.message, email, digitalNumber, codeSent: true });
    cookies.set(sessionName, result.data.token, { ...cookieOptions(url), maxAge: result.data.expiresIn });
    redirect(303, digitalNumber ? '/?tab=meters&meter=' + encodeURIComponent(digitalNumber) : '/?tab=meters');
  },
  addMeter: async ({ cookies, fetch, request: incoming, url }) => {
    const token = cookies.get(sessionName);
    if (!token) redirect(303, '/');
    const form = await incoming.formData();
    const meterNumber = String(form.get('digitalNumber') ?? '').trim().toUpperCase();
    const result = await request<{ digitalNumber: string }>(fetch, '/meters', token, { digitalNumber: meterNumber });
    if (result.status === 401) {
      cookies.delete(sessionName, cookieOptions(url));
      redirect(303, '/');
    }
    if (!result.data) return fail(result.status, { message: result.message, meterNumber });
    redirect(303, '/?tab=meters&meter=' + encodeURIComponent(result.data.digitalNumber));
  },
  purchase: async ({ cookies, fetch, request: incoming }) => {
    const token = cookies.get(sessionName);
    if (!token) redirect(303, '/');
    const form = await incoming.formData();
    const amount = String(form.get('amount') ?? '').trim();
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount)) return fail(400, { message: 'Enter an amount in naira and kobo.', amount });
    const result = await request<Order>(fetch, '/orders', token, {
      id: form.get('id'), digitalNumber: form.get('digitalNumber'), amountKobo: Math.round(Number(amount) * 100),
      tariffKobo: Number(form.get('tariffKobo'))
    });
    if (!result.data) return fail(result.status, { message: result.message, amount });
    redirect(303, '/?order=' + encodeURIComponent(result.data.id));
  },
  reportPayment: async ({ cookies, fetch, request: incoming }) => {
    const token = cookies.get(sessionName);
    if (!token) redirect(303, '/');
    const form = await incoming.formData();
    const id = String(form.get('id') ?? '');
    const payerName = String(form.get('payerName') ?? '').trim();
    const reference = String(form.get('reference') ?? '').trim();
    const result = await request<Order>(fetch, '/orders/' + encodeURIComponent(id) + '/report-payment', token,
      { payerName, reference });
    if (!result.data) return fail(result.status, { message: result.message, payerName, transferReference: reference });
    redirect(303, '/?order=' + encodeURIComponent(result.data.id));
  },
  threshold: async ({ cookies, fetch, request: incoming }) => {
    const token = authSession(cookies.get(sessionName));
    const form = await incoming.formData();
    const meter = String(form.get('digitalNumber') ?? '');
    const amount = String(form.get('threshold') ?? '');
    const result = await request(fetch,'/meters/' + encodeURIComponent(meter) + '/threshold',token,
      { thresholdKobo: amount ? Math.round(Number(amount) * 100) : null });
    if (!result.data) return fail(result.status,{ message: result.message });
    return { saved: 'Low-balance alert saved.' };
  },
  readNotice: async ({ cookies, fetch, request: incoming }) => {
    const token = authSession(cookies.get(sessionName));
    const result = await request(fetch,'/inbox/read',token,{ id: (await incoming.formData()).get('id') });
    if (!result.data) return fail(result.status,{ message: result.message });
    redirect(303, '/?tab=settings#notifications');
  },
  preferences: async ({ cookies, fetch, request: incoming }) => {
    const token = authSession(cookies.get(sessionName));
    const form = await incoming.formData();
    const result = await request(fetch,'/preferences',token,{ optionalEmail: form.has('optionalEmail'), monthlySummary: form.has('monthlySummary') });
    if (!result.data) return fail(result.status,{ message: result.message });
    return { saved: 'Email preferences saved.' };
  },
  support: async ({ cookies, fetch, request: incoming }) => {
    const token = authSession(cookies.get(sessionName));
    const form = await incoming.formData();
    const input = await supportForm(form);
    if (!input) return fail(400,{ message: 'Use an attachment of 480 KB or less.' });
    const result = await request<{ id: string }>(fetch,'/cases',token,{
      ...input, subject: form.get('subject'), digitalNumber: form.get('digitalNumber'), orderId: form.get('orderId') || undefined
    });
    if (!result.data) return fail(result.status,{ message: result.message });
    redirect(303,'/?tab=support&case=' + result.data.id);
  },
  supportReply: async ({ cookies, fetch, request: incoming }) => {
    const token = authSession(cookies.get(sessionName));
    const form = await incoming.formData();
    const id = encodeURIComponent(String(form.get('caseId') ?? ''));
    const input = await supportForm(form);
    if (!input) return fail(400,{ message: 'Use an attachment of 480 KB or less.' });
    const result = await request(fetch,'/cases/' + id,token,input);
    if (!result.data) return fail(result.status,{ message: result.message });
    redirect(303,'/?tab=support&case=' + id);
  },
  signOut: async ({ cookies, url }) => {
    cookies.delete(sessionName, cookieOptions(url));
    redirect(303, '/');
  }
};
