"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.financialReport = financialReport;
exports.exportReport = exportReport;
const finance_js_1 = require("../customerPortal/finance.js");
const meterViews_js_1 = require("../customerPortal/meterViews.js");
async function financialReport(db, from, to) {
    const dates = [from, to];
    const bills = (await db.query(`SELECT b.id, b.bill_number AS number, b.account_number AS account,
      b.billing_cycle AS cycle, b.billing_period_start::text AS start, b.billing_period_end::text AS end,
      b.due_date::text AS due, b.billed_units_kwh::float8 AS units, (b.current_bill_ngn*100)::float8 AS charge,
      (b.total_amount_due_ngn*100)::float8 AS total, (b.net_arrears_ngn*100)::float8 AS arrears,
      coalesce(sum(a.amount_kobo) FILTER (WHERE p.confirmed_at IS NOT NULL AND p.paid_on<=$2),0)::float8 AS paid,
      coalesce(sum(a.amount_kobo) FILTER (WHERE p.confirmed_at IS NULL AND p.voided_at IS NULL),0)::float8 AS pending,
      d.id AS document, b.billing_period_end BETWEEN $1 AND $2 AS in_period
    FROM aedc_bills b LEFT JOIN aedc_allocations a ON a.bill_id=b.id
    LEFT JOIN aedc_payments p ON p.id=a.payment_id AND p.voided_at IS NULL
    LEFT JOIN aedc_documents d ON d.bill_id=b.id
    WHERE b.billing_period_end <= $2 GROUP BY b.id,d.id ORDER BY b.billing_period_end DESC,b.created_at DESC`, dates)).rows;
    const payments = (await db.query(`SELECT p.id, p.reference, p.paid_on::text AS date,p.amount_kobo::float8 AS amount,
      p.recorded_by AS actor,p.confirmed_by AS reviewer,p.proof_id AS proof,p.debit_id AS debit,
      json_agg(json_build_object('bill',b.bill_number,'id',b.id,'amount',a.amount_kobo)) AS allocations
    FROM aedc_payments p JOIN aedc_allocations a ON a.payment_id=p.id JOIN aedc_bills b ON b.id=a.bill_id
    WHERE p.voided_at IS NULL AND p.paid_on <= $1 GROUP BY p.id ORDER BY p.paid_on DESC`, [to])).rows;
    const credits = (await db.query(`SELECT b.id,b.reference,b.booked_on::text AS date,b.amount_kobo::float8 AS amount,
      b.payer, right(b.account_number,4) AS account, p.fee_kobo::float8 AS fee,
      CASE WHEN p.deposit_id IS NOT NULL THEN 'Paystack'
        WHEN o.matches=1 AND o.verified THEN 'Transfer' ELSE 'Unmatched' END AS kind,
      coalesce(payout.orders,o.orders) AS orders
    FROM msm_portal_bank_entries b LEFT JOIN finance_payouts p ON p.deposit_id=b.id
    LEFT JOIN LATERAL (SELECT count(*) AS matches, array_agg(o.reference) AS orders,
      bool_and(o.paid_at IS NOT NULL AND o.amount_kobo=b.amount_kobo AND
        regexp_replace(lower(o.transfer_payer),'[^[:alnum:]]','','g')=regexp_replace(lower(b.payer),'[^[:alnum:]]','','g')) AS verified
      FROM msm_customer_orders o WHERE ${finance_js_1.bankOrderMatch}) o ON true
    LEFT JOIN LATERAL (SELECT array_agg(co.reference) AS orders FROM finance_payout_orders po JOIN msm_customer_orders co ON co.id=po.order_id
      WHERE po.deposit_id=b.id) payout ON true
    WHERE b.booked_on BETWEEN $1 AND $2
      AND NOT EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='credit' AND bank_id=b.id)
    ORDER BY b.booked_on DESC,b.id`, dates)).rows;
    const refunds = (await db.query(`SELECT r.bank_reference AS reference,o.reference AS purchase,
      coalesce(d.booked_on,(r.bank_returned_at AT TIME ZONE 'Africa/Lagos')::date)::text AS date, o.amount_kobo AS amount
    FROM msm_portal_refunds r JOIN msm_customer_orders o ON o.id=r.order_id
    LEFT JOIN LATERAL (SELECT booked_on FROM finance_debits WHERE reference=r.bank_reference AND amount_kobo=o.amount_kobo
      ORDER BY booked_on DESC LIMIT 1) d ON true
    WHERE r.bank_returned_at IS NOT NULL AND coalesce(d.booked_on,(r.bank_returned_at AT TIME ZONE 'Africa/Lagos')::date)
      BETWEEN $1 AND $2 ORDER BY r.bank_returned_at DESC`, dates)).rows;
    const outstandingOrders = (await db.query(`SELECT o.id, o.reference, o.payment_method AS method,
      o.amount_kobo AS amount,(o.paid_at AT TIME ZONE 'Africa/Lagos')::date::text AS date
    FROM msm_customer_orders o WHERE o.paid_at IS NOT NULL AND (o.paid_at AT TIME ZONE 'Africa/Lagos')::date <= $1
      AND NOT EXISTS (SELECT 1 FROM finance_payout_orders po WHERE po.order_id=o.id)
      AND NOT EXISTS (SELECT 1 FROM msm_portal_bank_entries b WHERE ${finance_js_1.bankOrderMatch}
        AND NOT EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='credit' AND bank_id=b.id)
        AND b.amount_kobo=o.amount_kobo AND regexp_replace(lower(o.transfer_payer),'[^[:alnum:]]','','g')=regexp_replace(lower(b.payer),'[^[:alnum:]]','','g')
        AND NOT EXISTS (SELECT 1 FROM msm_customer_orders other WHERE other.id<>o.id AND other.transfer_reference=b.reference
          AND other.transfer_account->>'accountNumber'=b.account_number AND lower(other.transfer_account->>'bankName')=lower(b.bank_name)))
    ORDER BY o.paid_at DESC`, [to])).rows;
    const debits = (await db.query(`SELECT d.id, d.reference, d.booked_on::text AS date, d.beneficiary, d.amount_kobo::float8 AS amount
    FROM finance_debits d WHERE d.booked_on BETWEEN $1 AND $2
      AND NOT EXISTS (SELECT 1 FROM aedc_payments p WHERE p.debit_id=d.id)
      AND NOT EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='debit' AND bank_id=d.id)
      AND NOT EXISTS (SELECT 1 FROM msm_portal_refunds r JOIN msm_customer_orders o ON o.id=r.order_id
        WHERE r.bank_reference=d.reference AND o.amount_kobo=d.amount_kobo AND r.bank_returned_at IS NOT NULL)
    ORDER BY d.booked_on DESC`, dates)).rows;
    const missing = (await db.query(`SELECT day::date::text AS date FROM generate_series($1::date,$2::date,'1 day') day
    WHERE NOT EXISTS (SELECT 1 FROM finance_statement_days WHERE booked_on=day::date)`, dates)).rows.map(row => row.date);
    const excluded = (await db.query(`SELECT e.*, coalesce(d.reference,b.reference) AS reference,
    coalesce(d.booked_on,b.booked_on)::text AS date FROM finance_exclusions e
    LEFT JOIN finance_debits d ON e.direction='debit' AND d.id=e.bank_id
    LEFT JOIN msm_portal_bank_entries b ON e.direction='credit' AND b.id=e.bank_id
    WHERE coalesce(d.booked_on,b.booked_on) BETWEEN $1 AND $2`, dates)).rows;
    const changes = (await db.query(`SELECT actor,action,target,detail - 'before' - 'after' AS detail,created_at FROM msm_portal_audit
    WHERE action LIKE 'aedc.%' OR action LIKE 'finance.%' ORDER BY created_at DESC LIMIT 100`)).rows;
    const sum = (rows) => rows.reduce((total, row) => total + row.amount, 0);
    const receipts = sum(credits.filter(row => row.kind !== 'Unmatched'));
    const returned = sum(refunds);
    const paid = sum(payments.filter(row => row.reviewer && row.date >= from));
    const accounts = new Set();
    const billAccounts = new Map(bills.map(bill => [bill.id, bill.account]));
    let outstanding = 0;
    for (const bill of bills) {
        if (accounts.has(bill.account))
            continue;
        accounts.add(bill.account);
        // Each new statement includes the balance carried forward. Count the latest statement once per account.
        const laterPayments = payments.filter(p => p.reviewer && p.date > bill.end)
            .flatMap(p => p.allocations)
            .filter(a => a.id !== bill.id && billAccounts.get(a.id) === bill.account)
            .reduce((sum, a) => sum + a.amount, 0);
        bill.outstanding = Math.max(0, bill.total - bill.paid - laterPayments);
        outstanding += bill.outstanding;
    }
    const periodBills = bills.filter(row => row.in_period);
    const totals = { receipts, returned, net: receipts - returned, paid, balance: receipts - returned - paid, outstanding,
        units: periodBills.reduce((total, row) => total + row.units, 0), billed: periodBills.reduce((total, row) => total + row.charge, 0) };
    const issues = missing.length + debits.length + credits.filter(row => row.kind === 'Unmatched').length
        + payments.filter(row => !row.reviewer).length + outstandingOrders.filter(row => row.date >= from).length;
    return { from, to, totals, bills, payments, refunds, credits, debits, outstandingOrders, missing, changes, issues, excluded };
}
function exportReport(report) {
    const { from, to, totals, bills, credits, refunds, payments, debits, outstandingOrders, missing, excluded } = report;
    const money = (kobo) => kobo / 100;
    return (0, meterViews_js_1.csv)([
        ['Financial reconciliation', from, to], ['Customer receipts', money(totals.receipts)], ['Refunds', money(totals.returned)],
        ['Net receipts', money(totals.net)], ['AEDC paid', money(totals.paid)], ['Balance after AEDC', money(totals.balance)],
        ['AEDC billed', money(totals.billed)], ['Billed kWh', totals.units], ['Outstanding', money(totals.outstanding)],
        ['Unverified statement days', missing.join(', ')], ['Type', 'Date', 'Reference', 'Amount NGN', 'Details'],
        ...credits.map(row => [row.kind, row.date, row.reference, money(row.amount),
            [row.orders?.join(', '), row.fee != null ? 'Fee ' + money(row.fee) : null].filter(Boolean).join(' · ')]),
        ...refunds.map(row => ['Refund', row.date, row.reference, money(row.amount), row.purchase]),
        ...payments.filter(row => row.date >= from || !row.reviewer).map(row => [row.reviewer ? 'AEDC paid' : 'Pending', row.date, row.reference, money(row.amount),
            row.allocations.map((a) => a.bill + ' ' + money(a.amount)).join(', ')]),
        ...bills.filter(b => b.in_period || b.outstanding > 0).map(b => [b.in_period ? 'Invoice' : 'Opening balance', b.end, b.number,
            money(b.in_period ? b.charge : b.outstanding), b.units + ' kWh, due ' + money(b.total) + ', paid ' + money(b.paid)]),
        ...excluded.map(e => ['Excluded', e.date, e.reference, null, e.reason]),
        ...debits.map(d => ['Unmatched debit', d.date, d.reference, money(d.amount), d.beneficiary]),
        ...outstandingOrders.filter(o => o.date >= from).map(o => ['Awaiting deposit', o.date, o.reference, money(o.amount), o.method])
    ]);
}
