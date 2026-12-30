import type { Pool, PoolClient } from 'pg';
import { bankOrderMatch } from './finance.js';
import { dayMs, dayStart } from './meterViews.js';

interface LedgerFilter {
  from: string | null;
  to: string;
  page: number;
  limit: number;
  group?: 'hour' | 'day' | 'week' | 'month';
}

interface LedgerResult {
  page: number;
  asOf: Date;
  summary: {
    orders: number;
    payments: number;
    grossKobo: number;
    creditedKobo: number;
    refundedKobo: number;
    netKobo: number;
    reversedKobo: number;
    awaitingCredit: number;
  };
  rows: Record<string, string | number | null>[];
  series: { start: string; grossKobo: number; refundedKobo: number }[];
}

export async function readCollections(db: Pool | PoolClient, sites: string[] | null, filter: LedgerFilter) {
  const start = filter.from ? new Date(dayStart(filter.from)).toISOString() : '-infinity';
  const end = new Date(dayStart(filter.to) + dayMs).toISOString();
  const result = await db.query<LedgerResult>(`WITH bounds AS (
    SELECT $1::timestamptz AS starts, LEAST($2::timestamptz, statement_timestamp()) AS ends
  ), activity AS (
    SELECT o.id, o.amount_kobo, o.paid_at, o.credited_at, r.bank_returned_at,
      o.paid_at >= starts AND o.paid_at < ends AS collected,
      o.credited_at >= starts AND o.credited_at < ends AS credited,
      r.bank_returned_at >= starts AND r.bank_returned_at < ends AS refunded,
      r.reversed_at >= starts AND r.reversed_at < ends AS reversed,
      GREATEST(
        CASE WHEN o.paid_at >= starts AND o.paid_at < ends THEN o.paid_at END,
        CASE WHEN o.credited_at >= starts AND o.credited_at < ends THEN o.credited_at END,
        CASE WHEN r.bank_returned_at >= starts AND r.bank_returned_at < ends THEN r.bank_returned_at END,
        CASE WHEN r.reversed_at >= starts AND r.reversed_at < ends THEN r.reversed_at END
      ) AS activity_at
    FROM msm_customer_orders o
    LEFT JOIN msm_portal_refunds r ON r.order_id = o.id
    CROSS JOIN bounds
    WHERE o.paid_at IS NOT NULL AND ($3::text[] IS NULL OR lower(o.site_name) = ANY($3))
      AND (o.paid_at >= starts AND o.paid_at < ends OR o.credited_at >= starts AND o.credited_at < ends
        OR r.bank_returned_at >= starts AND r.bank_returned_at < ends OR r.reversed_at >= starts AND r.reversed_at < ends)
  ), totals AS (
    SELECT count(*) AS orders, count(*) FILTER (WHERE collected) AS payments,
      COALESCE(sum(amount_kobo) FILTER (WHERE collected), 0) AS gross,
      COALESCE(sum(amount_kobo) FILTER (WHERE credited), 0) AS credit,
      COALESCE(sum(amount_kobo) FILTER (WHERE refunded), 0) AS refund,
      COALESCE(sum(amount_kobo) FILTER (WHERE reversed), 0) AS reversal,
      count(*) FILTER (WHERE collected AND credited_at IS NULL AND bank_returned_at IS NULL) AS awaiting_credit
    FROM activity
  ), cash_activity AS (
    SELECT paid_at AS event_at, amount_kobo AS gross, 0 AS refund FROM activity WHERE $6::text IS NOT NULL AND collected
    UNION ALL
    SELECT bank_returned_at, 0, amount_kobo FROM activity WHERE $6::text IS NOT NULL AND refunded
  ), cash_buckets AS (
    SELECT date_trunc($6::text, event_at AT TIME ZONE 'Africa/Lagos') AS bucket, sum(gross) AS gross, sum(refund) AS refund
    FROM cash_activity GROUP BY 1
  ), series AS (
    SELECT time.bucket, COALESCE(cash.gross, 0) AS gross, COALESCE(cash.refund, 0) AS refund
    FROM bounds CROSS JOIN LATERAL generate_series(
      date_trunc($6::text, NULLIF(starts, '-infinity'::timestamptz) AT TIME ZONE 'Africa/Lagos'),
      date_trunc($6::text, (ends - interval '1 microsecond') AT TIME ZONE 'Africa/Lagos'),
      ('1 ' || $6::text)::interval
    ) AS time(bucket)
    LEFT JOIN cash_buckets cash ON cash.bucket = time.bucket
  ), page_number AS (
    SELECT LEAST($4::integer, GREATEST(1, CEIL(orders::numeric / GREATEST($5::integer, 1))))::integer AS page
    FROM totals
  ), page_rows AS (
    SELECT * FROM activity ORDER BY activity_at DESC, id DESC
    LIMIT $5::integer OFFSET ((SELECT page FROM page_number) - 1)::bigint * $5::integer
  ), details AS (
    SELECT a.activity_at AS "activityAt", o.id, o.reference, o.customer_name AS "customerName", o.site_name AS site,
      o.digital_number AS "digitalNumber", o.meter_number AS "meterNumber",
      o.payment_method AS method, o.paid_at AS "paidAt", o.credited_at AS "creditedAt",
      r.bank_returned_at AS "refundedAt", r.reversed_at AS "reversedAt",
      o.provider_transaction_id AS "providerTransactionId", r.bank_reference AS "refundReference", r.reversal_id AS "reversalId",
      CASE WHEN o.payment_method = 'manual_transfer' THEN o.transfer_reference ELSE o.paystack_id END AS "paymentReference",
      CASE WHEN a.collected THEN a.amount_kobo ELSE 0 END AS "collectedKobo",
      CASE WHEN a.credited THEN a.amount_kobo ELSE 0 END AS "creditedKobo",
      CASE WHEN a.refunded THEN a.amount_kobo ELSE 0 END AS "refundedKobo",
      CASE WHEN a.reversed THEN a.amount_kobo ELSE 0 END AS "reversedKobo",
      CASE WHEN EXISTS(SELECT 1 FROM finance_payout_orders WHERE order_id=o.id) THEN 'matched'
        WHEN o.payment_method <> 'manual_transfer' THEN 'gateway'
        WHEN bank.matched THEN 'matched' WHEN bank.found THEN 'mismatch' ELSE 'no_statement_entry' END AS "bankStatus"
    FROM page_rows a JOIN msm_customer_orders o USING (id)
    LEFT JOIN msm_portal_refunds r ON r.order_id = o.id
    LEFT JOIN LATERAL (
      SELECT count(*) > 0 AS found, bool_or(b.amount_kobo = o.amount_kobo AND
        regexp_replace(lower(o.transfer_payer), '[^[:alnum:]]', '', 'g') =
        regexp_replace(lower(b.payer), '[^[:alnum:]]', '', 'g')) AS matched
      FROM msm_portal_bank_entries b WHERE ${bankOrderMatch}
    ) bank ON true
  )
  SELECT page, statement_timestamp() AS "asOf", jsonb_build_object(
    'orders', orders, 'payments', payments, 'grossKobo', gross, 'creditedKobo', credit, 'refundedKobo', refund,
    'netKobo', gross - refund, 'reversedKobo', reversal, 'awaitingCredit', awaiting_credit
  ) AS summary,
  COALESCE((SELECT jsonb_agg(d ORDER BY d."activityAt" DESC, d.id DESC) FROM details d), '[]'::jsonb) AS rows,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('start', bucket AT TIME ZONE 'Africa/Lagos',
    'grossKobo', gross, 'refundedKobo', refund) ORDER BY bucket) FROM series), '[]'::jsonb) AS series
  FROM totals CROSS JOIN page_number`, [start, end, sites, filter.page, filter.limit, filter.group ?? null]);
  const { page, asOf, summary, rows, series } = result.rows[0];
  return { from: filter.from, to: filter.to, page, pageSize: filter.limit, asOf, summary, rows, series };
}
