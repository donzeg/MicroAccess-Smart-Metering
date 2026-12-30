import type { Pool } from 'pg';
import type { SteamaIntelligenceRequester } from './steamaIntelligenceService.js';
import type { InvalidPayment } from '../types/steamaIntelligence.js';

type RecordData = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' || typeof value === 'number'
  ? String(value).replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,160) : '';

function customerId(row: RecordData) {
  const customer = row.customer;
  const value = customer && typeof customer === 'object' ? (customer as RecordData).id : customer;
  const direct = text(value || row.customer_id);
  const fromUrl = text(row.customer_url || direct).match(/\/customers\/([^/?#]+)\/?$/)?.[1];
  const id = /^[\w-]+$/.test(direct) ? direct : fromUrl;
  if (!id || (fromUrl && id !== fromUrl)) return null;
  return id;
}

function normalize(row: RecordData): InvalidPayment {
  const id = text(row.id);
  if (!/^[\w-]+$/.test(id)) throw new Error('invalid_payment_id_missing');
  const paid = text(row.payment_datetime);
  const date = Date.parse(paid);
  const timestamp = Number.isFinite(date) && /(?:Z|[+-]\d\d:?\d\d)$/i.test(paid) ? new Date(date).toISOString() : null;
  const currency = text(row.currency).toUpperCase();
  const amount = text(row.amount);
  const reason = text(row.reason);
  return {
    id, customerId: customerId(row), customerName: [text(row.customer_first_name),text(row.customer_last_name)].filter(Boolean).join(' ') || null,
    site: text(row.customer_site_name) || null, meterNumber: null,
    reference: text(row.reference) || null, provider: text(row.provider) || null,
    amount: /^-?\d+(?:\.\d+)?$/.test(amount) ? amount : null,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : null,
    reason: /^[A-Z_]+$/.test(reason) ? reason.replaceAll('_',' ').toLowerCase() : 'Reason unavailable',
    timestamp
  };
}

async function matchAssignments(pool: Pool, payments: InvalidPayment[]) {
  const candidates = payments.filter(p=>p.customerId && p.timestamp);
  if (!candidates.length) return;
  const {rows} = await pool.query<{id:string;meter_number:string;site_name:string|null;customer_name:string}>(`
    SELECT p.id,m.meter_number,m.site_name,m.customer_name
    FROM jsonb_to_recordset($1::jsonb) AS p(id text, customer_id text, paid_at timestamptz)
    JOIN msm_customer_meters m ON m.provider_customer_id=p.customer_id
      AND m.occupancy_from<=p.paid_at AND (m.occupancy_to IS NULL OR p.paid_at<m.occupancy_to)
    WHERE p.paid_at<=now() AND (m.active OR m.occupancy_to IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM msm_customer_meters other WHERE other.digital_number<>m.digital_number
        AND other.meter_number=m.meter_number AND other.occupancy_from<=p.paid_at
        AND (other.occupancy_to IS NULL OR p.paid_at<other.occupancy_to))`,
    [JSON.stringify(candidates.map(p=>({id:p.id,customer_id:p.customerId,paid_at:p.timestamp})))]);
  for (const payment of candidates) {
    const matches = rows.filter(r=>r.id===payment.id);
    if (matches.length!==1) continue;
    const match = matches[0];
    if (payment.site && match.site_name && payment.site.toLowerCase()!==match.site_name.toLowerCase()) continue;
    payment.meterNumber = match.meter_number;
    payment.site ??= match.site_name;
    payment.customerName ??= match.customer_name;
  }
}

export async function readInvalidPayments(client: SteamaIntelligenceRequester, pool?:Pool | null) {
  const records = new Map<string,InvalidPayment>();
  let page = 1;
  let count: number | undefined;
  while (true) {
    const result = await client.request<unknown>({path:'/payments/invalid/',query:{page_size:500,page}});
    const body = result as {results?:unknown;next?:unknown;count?:number};
    const items = Array.isArray(result) ? result : body?.results;
    if (!Array.isArray(items)) throw new Error('invalid_payment_response');
    if (page===1 && Number.isInteger(body.count)) count = body.count;
    for (const item of items) {
      const payment = normalize(item);
      if (records.has(payment.id)) throw new Error('duplicate_payment_page');
      records.set(payment.id,payment);
    }
    if (!body.next) break;
    if (!items.length || page>=100) throw new Error('incomplete_payment_list');
    page++;
  }
  if (count!==undefined && count!==records.size) throw new Error('incomplete_payment_list');
  const payments = [...records.values()].sort((a,b)=>(b.timestamp ?? '').localeCompare(a.timestamp ?? ''));
  if (pool) await matchAssignments(pool,payments);
  return payments;
}
