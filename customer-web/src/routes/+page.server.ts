import { randomUUID } from 'node:crypto';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { reportViews, type Activity, type AssignedMeter, type Inbox, type Meter, type MeterOverview, type Order,
  type PurchaseFilters, type PurchaseHistory, type ReceiptList, type ReportView, type SupportCase, type SupportMessage } from '../lib/portal.js';

import { usageWindow } from '../lib/usage.js';
import { request, sessionName, cookieOptions } from '../lib/server/portal.js';

interface Account {
  meters: AssignedMeter[];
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

const tabs = ['meters', 'purchase', 'history', 'notifications', 'reports', 'settings', 'support'] as const;
type Tab = typeof tabs[number];
const emptyViews = { tab: 'meters' as Tab, report: 'usage' as ReportView, activity: null as Activity | null,
  receipts: null as ReceiptList | null, inbox: null as Inbox | null,
  overview: null as MeterOverview[] | null, history: null as PurchaseHistory | null,
  usageMeter: null as string | null, window: usageWindow(null,null),
  filters: { meter: '', status: '', reference: '', from: '', to: '' } as PurchaseFilters, inboxView: 'unread',
  repeatAmount: undefined as number | undefined, requestedOrder: false,
  cases: [] as SupportCase[], thread: null as { case: SupportCase; messages: SupportMessage[] } | null, selected: null as string | null,
  from: '', to: '', group: 'day', supportOrder: null as Order | null };

function portalDestination(value: string, origin: string) {
  if (!value.startsWith('/?')) return '';
  const destination = new URL(value, origin);
  if (destination.origin !== origin || destination.pathname !== '/') return '';
  const { searchParams } = destination;
  if (!searchParams.has('order') && !tabs.some(tab => tab === searchParams.get('tab'))) return '';
  const allowed = ['order', 'tab', 'meter', 'case', 'purchase', 'repeat', 'report', 'group', 'view', 'reference', 'status', 'from', 'to', 'page', 'period', 'end', 'usageMeter'];
  const safeParams = new URLSearchParams([...searchParams].filter(([name]) => allowed.includes(name)));
  return '/?' + safeParams + destination.hash;
}

function amountKobo(amount: string) {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount)) return null;
  const kobo = Math.round(Number(amount) * 100);
  return kobo > 0 && kobo <= 2_147_483_647 ? kobo : null;
}

export const load: PageServerLoad = async ({ cookies, url, setHeaders, fetch, depends }) => {
  setHeaders({ 'Cache-Control': 'private, no-store' });
  depends('msm:customer-order');
  const token = cookies.get(sessionName);
  const registration = url.searchParams.has('register');
  const returnTo = portalDestination(url.searchParams.get('next') ?? '/' + url.search, url.origin);
  const legacyAddMeter = url.searchParams.has('add-meter');
  let availability = { emailEnabled: true, paymentsEnabled: false };
  if (!token) {
    if (legacyAddMeter) redirect(303, '/');
    availability = (await request<typeof availability>(fetch, '/availability')).data ?? { ...availability, emailEnabled: false };
    return { ...emptyViews, registration, availability, returnTo, account: null, meter: null, order: null, error: null };
  }
  const result = await request<Account>(fetch, '/account', token);
  if (!result.data) {
    if (result.status === 401) {
      cookies.delete(sessionName, cookieOptions(url));
      redirect(303, registration ? '/?register=1' : returnTo ? '/?next=' + encodeURIComponent(returnTo) : '/');
    }
    return { ...emptyViews, registration, availability, returnTo, account: null, meter: null, order: null, error: result.message };
  }
  if (registration || legacyAddMeter) redirect(303, '/?tab=settings#add-meter');
  const orderId = url.searchParams.get('order');
  const requestedTab = url.searchParams.get('tab');
  const requestedMeter = url.searchParams.get('meter');
  const reportShortcut = reportViews.find(view => view.key === requestedTab)?.key;
  const report = reportShortcut ?? reportViews.find(view => view.key === url.searchParams.get('report'))?.key ?? 'usage';
  const tab = orderId ? 'purchase' : reportShortcut ? 'reports'
    : tabs.find(item => item === requestedTab) ?? (requestedMeter && !requestedTab ? 'purchase' : 'meters');
  const activeMeters = result.data.meters.filter(entry=>entry.active);
  const meter = result.data.meters.find(entry => entry.digitalNumber === requestedMeter)
    ?? (tab === 'purchase' && !requestedMeter && activeMeters.length === 1 ? activeMeters[0] : undefined)
    ?? (tab === 'reports' || tab === 'support' ? result.data.meters[0] : undefined);
  const selected = meter?.digitalNumber ?? null;
  const window = usageWindow(url.searchParams.get('period'), url.searchParams.get('end'));
  const usageMeter = tab === 'meters'
    ? (meter ?? result.data.meters.find(entry => entry.active && entry.digitalNumber === url.searchParams.get('usageMeter'))
      ?? result.data.meters.find(entry => entry.active))?.digitalNumber ?? null
    : null;
  const activityMeter = selected ?? usageMeter;
  const from = url.searchParams.get('from') ?? '';
  const to = url.searchParams.get('to') ?? '';
  const group = url.searchParams.get('group') ?? 'day';
  const dates = new URLSearchParams({ group, ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const activityDates = tab === 'meters'
    ? new URLSearchParams({ group: window.group, from: window.from, to: window.to }) : dates;
  const filters = { meter: requestedMeter ?? '', status: url.searchParams.get('status') ?? '', reference: url.searchParams.get('reference') ?? '', from, to };
  const historyQuery = new URLSearchParams(Object.entries({ ...filters, page: url.searchParams.get('page') ?? '' }).filter(([, value]) => value));
  const inboxView = url.searchParams.get('view') === 'all' ? 'all' : 'unread';
  if (tab === 'notifications') depends('msm:customer-notices');
  const meterTab = tab === 'meters' || (tab === 'reports' && report !== 'receipts');
  const repeatId = url.searchParams.get('repeat');
  const [activity, receipts, inbox, caseList, supportOrder, quote, order, overview, history, repeat] = await Promise.all([
    meterTab && activityMeter ? request<Activity>(fetch, '/meters/' + encodeURIComponent(activityMeter) + '/activity?' + activityDates, token) : null,
    tab === 'reports' && report === 'receipts' && selected
      ? request<ReceiptList>(fetch, '/receipts?' + new URLSearchParams({ ...Object.fromEntries(dates), meter: selected }), token) : null,
    tab === 'settings' || tab === 'notifications' ? request<Inbox>(fetch,
      tab === 'settings' ? '/inbox' : '/inbox?view=' + inboxView, token) : null,
    tab === 'support' ? request<{ cases: SupportCase[] }>(fetch, '/cases', token) : null,
    tab === 'support' && url.searchParams.has('purchase')
      ? request<Order>(fetch, '/orders/' + encodeURIComponent(url.searchParams.get('purchase')!), token) : null,
    tab === 'purchase' && !orderId && meter?.active !== false && selected
      ? request<Meter & { tariffKobo: number }>(fetch, '/meters/' + encodeURIComponent(selected), token) : null,
    orderId ? request<Order>(fetch, '/orders/' + encodeURIComponent(orderId), token) : null,
    (tab === 'meters' || (tab === 'purchase' && !orderId && selected)) ? request<{ meters: MeterOverview[] }>(fetch, '/meter-overview', token) : null,
    tab === 'history' ? request<PurchaseHistory>(fetch, '/orders?' + historyQuery, token) : null,
    tab === 'purchase' && !orderId && repeatId && selected && meter?.active
      ? request<Order>(fetch, '/orders/' + encodeURIComponent(repeatId), token) : null
  ]);
  const caseId = url.searchParams.get('case');
  const thread = tab === 'support' && caseId ? await request<{ case: SupportCase; messages: SupportMessage[] }>(
    fetch, '/cases/' + encodeURIComponent(caseId), token) : null;
  const previous = repeat?.data;
  return {
    ...emptyViews, returnTo, tab, report, selected, from, to, group, activity: activity?.data ?? null,
    receipts: receipts?.data ?? null, inbox: inbox?.data ?? null, inboxView, overview: overview?.data?.meters ?? null, usageMeter, window,
    history: history?.data ?? null, filters, requestedOrder: Boolean(orderId),
    repeatAmount: previous?.state === 'credited' && previous.digitalNumber === selected && !previous.refund?.reversed_at
      && !previous.refund?.bank_returned_at ? previous.amountKobo / 100 : undefined,
    cases: caseList?.data?.cases ?? [], thread: thread?.data ?? null,
    supportOrder: supportOrder?.data ?? null, registration, availability, account: result.data, meter: quote?.data ?? null, order: order?.data ?? null,
    error: order?.message ?? quote?.message ?? activity?.message ?? receipts?.message ?? inbox?.message ?? caseList?.message ?? thread?.message
      ?? supportOrder?.message ?? overview?.message ?? history?.message ?? null
  };
};

export const actions: Actions = {
  requestCode: async ({ fetch, request: incoming, url }) => {
    const form = await incoming.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const digitalNumber = String(form.get('digitalNumber') ?? '').trim().toUpperCase();
    const returnTo = portalDestination(String(form.get('returnTo') ?? ''), url.origin);
    const result = await request<{ sent: boolean }>(fetch, '/email/request', undefined, { email, digitalNumber });
    if (!result.data) return fail(result.status, { message: result.message, email, digitalNumber, returnTo, codeSent: form.has('resend') });
    return { email, digitalNumber, returnTo, codeSent: true };
  },
  verify: async ({ cookies, fetch, request: incoming, url }) => {
    const form = await incoming.formData();
    const email = String(form.get('email') ?? '');
    const digitalNumber = String(form.get('digitalNumber') ?? '');
    const returnTo = portalDestination(String(form.get('returnTo') ?? ''), url.origin);
    const result = await request<{ token: string; expiresIn: number }>(fetch, '/email/verify', undefined, {
      email, digitalNumber, code: String(form.get('code') ?? '').trim()
    });
    if (!result.data) return fail(result.status, { message: result.message, email, digitalNumber, returnTo, codeSent: true });
    cookies.set(sessionName, result.data.token, { ...cookieOptions(url), maxAge: result.data.expiresIn });
    redirect(303, returnTo || (digitalNumber ? '/?tab=meters&meter=' + encodeURIComponent(digitalNumber) : '/?tab=meters'));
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
  reviewPurchase: async ({ cookies, request: incoming, url }) => {
    authSession(cookies.get(sessionName));
    const form = await incoming.formData();
    const amount = String(form.get('amount') ?? '').trim();
    const reviewAmount = amountKobo(amount);
    if (!reviewAmount) return fail(400, { message: 'Enter a valid purchase amount in naira and kobo.', amount });
    return { amount, reviewAmount, reviewId: randomUUID(), reviewMeter: url.searchParams.get('meter') };
  },
  editPurchase: async ({ cookies, request: incoming }) => {
    authSession(cookies.get(sessionName));
    const amount = String((await incoming.formData()).get('amount') ?? '').trim();
    return { amount };
  },
  purchase: async ({ cookies, fetch, request: incoming }) => {
    const token = cookies.get(sessionName);
    if (!token) redirect(303, '/');
    const form = await incoming.formData();
    const amount = String(form.get('amount') ?? '').trim();
    const reviewId = String(form.get('id') ?? '');
    const reviewMeter = String(form.get('digitalNumber') ?? '');
    const kobo = amountKobo(amount);
    if (!kobo) return fail(400, { message: 'Enter a valid purchase amount in naira and kobo.', amount });
    const result = await request<Order>(fetch, '/orders', token, {
      id: reviewId, digitalNumber: reviewMeter, amountKobo: kobo,
      tariffKobo: Number(form.get('tariffKobo'))
    });
    if (!result.data) return fail(result.status, { message: result.message, amount, reviewAmount: kobo, reviewId, reviewMeter });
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
  readNotice: async ({ cookies, fetch, request: incoming, url }) => {
    const token = authSession(cookies.get(sessionName));
    const form = await incoming.formData();
    const result = await request<{ href?: string | null }>(fetch, '/inbox/read', token,
      form.has('all') ? { all: true } : { id: form.get('id') });
    if (!result.data) return fail(result.status,{ message: result.message });
    const destination = form.has('open') && result.data.href ? portalDestination(result.data.href, url.origin) : '';
    redirect(303, destination || '/?tab=notifications' + (url.searchParams.get('view') === 'all' ? '&view=all' : ''));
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
