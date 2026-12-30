"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.action = exports.range = void 0;
exports.applyAction = applyAction;
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const settings_js_1 = require("../administration/settings.js");
const finance_js_1 = require("../customerPortal/finance.js");
const meterViews_js_1 = require("../customerPortal/meterViews.js");
const financeRecords_js_1 = require("./financeRecords.js");
const financialReport_js_1 = require("./financialReport.js");
const id = zod_1.z.string().regex(/^\d{1,18}$/);
const reason = zod_1.z.string().trim().min(3).max(500);
const kobo = zod_1.z.number().int().positive().max(1e12);
const date = zod_1.z.iso.date().refine(s => s <= (0, meterViews_js_1.lagosDay)(Date.now()));
exports.range = zod_1.z.object({ from: date, to: date }).refine(v => v.from <= v.to && (0, meterViews_js_1.dayStart)(v.to) - (0, meterViews_js_1.dayStart)(v.from) < 366 * meterViews_js_1.dayMs);
exports.action = zod_1.z.discriminatedUnion('kind', [
    zod_1.z.object({ kind: zod_1.z.literal('payment'), date, reference: finance_js_1.bankReference, proof: zod_1.z.uuid(),
        allocations: zod_1.z.array(zod_1.z.object({ bill: zod_1.z.uuid(), amount: kobo })).min(1).max(120) }),
    zod_1.z.object({ kind: zod_1.z.literal('confirm'), payment: zod_1.z.uuid(), debit: id }),
    zod_1.z.object({ kind: zod_1.z.literal('void'), payment: zod_1.z.uuid(), reason }),
    zod_1.z.object({ kind: zod_1.z.literal('payout'), deposit: id, fee: kobo.or(zod_1.z.literal(0)), orders: zod_1.z.array(zod_1.z.uuid()).min(1).max(2000) }),
    zod_1.z.object({ kind: zod_1.z.literal('undoPayout'), deposit: id, reason }),
    zod_1.z.object({ kind: zod_1.z.literal('exclude'), direction: zod_1.z.enum(['credit', 'debit']), bank: id, reason }),
    zod_1.z.object({ kind: zod_1.z.literal('restore'), direction: zod_1.z.enum(['credit', 'debit']), bank: id, reason }),
    zod_1.z.object({ kind: zod_1.z.literal('statement'), from: date, to: date, reference: reason }),
    zod_1.z.object({ kind: zod_1.z.literal('close'), from: date, to: date }),
    zod_1.z.object({ kind: zod_1.z.literal('reopen'), period: zod_1.z.uuid(), reason })
]);
async function applyAction(db, input, actor) {
    const { kind } = input;
    let target;
    if (kind === 'payment') {
        await (0, financeRecords_js_1.lockFinance)(db, input.date);
        const amount = input.allocations.reduce((sum, item) => sum + item.amount, 0);
        const payment = (0, node_crypto_1.randomUUID)();
        const proof = await db.query(`SELECT 1 FROM aedc_documents WHERE id=$1 AND actor=$2 AND bill_id IS NULL
      AND uploaded_at > now()-interval '1 day' FOR UPDATE`, [input.proof, actor]);
        if (!proof.rowCount)
            throw new financeRecords_js_1.FinanceError('Upload the payment proof again.');
        await db.query(`INSERT INTO aedc_payments(id,paid_on,reference,amount_kobo,proof_id,recorded_by)
      VALUES($1,$2,$3,$4,$5,$6)`, [payment, input.date, input.reference, amount, input.proof, actor]);
        const accounts = new Set();
        for (const item of input.allocations) {
            const bill = (await db.query(`SELECT b.billing_period_end::text AS date, b.account_number AS account,
        (b.total_amount_due_ngn*100-coalesce(sum(a.amount_kobo) FILTER (WHERE p.id IS NOT NULL),0))::float8 AS remaining
        FROM aedc_bills b LEFT JOIN aedc_allocations a ON a.bill_id=b.id
        LEFT JOIN aedc_payments p ON p.id=a.payment_id AND p.voided_at IS NULL
        WHERE b.id=$1 GROUP BY b.id`, [item.bill])).rows[0];
            if (!bill || item.amount > bill.remaining || bill.date > input.date)
                throw new financeRecords_js_1.FinanceError('Check the bill date and remaining amount for each allocation.');
            accounts.add(bill.account);
            await db.query('INSERT INTO aedc_allocations VALUES ($1,$2,$3)', [payment, item.bill, item.amount]);
        }
        if (accounts.size > 1)
            throw new financeRecords_js_1.FinanceError('Allocate each transfer to one AEDC account.');
        target = payment;
    }
    else if (kind === 'confirm' || kind === 'void') {
        const payment = (await db.query(`SELECT paid_on::text AS date FROM aedc_payments WHERE id=$1 AND voided_at IS NULL`, [input.payment])).rows[0];
        if (!payment)
            throw new financeRecords_js_1.FinanceError('Payment unavailable.');
        await (0, financeRecords_js_1.lockFinance)(db, payment.date);
        const result = kind === 'confirm' ? await db.query(`UPDATE aedc_payments p SET debit_id=d.id,confirmed_by=$3,confirmed_at=now()
      FROM finance_debits d WHERE p.id=$1 AND d.id=$2 AND p.reference=d.reference AND p.paid_on=d.booked_on
      AND p.amount_kobo=d.amount_kobo AND p.voided_at IS NULL AND p.confirmed_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='debit' AND bank_id=d.id)
      AND NOT EXISTS (SELECT 1 FROM msm_portal_refunds WHERE bank_reference=d.reference)`, [input.payment, input.debit, actor])
            : await db.query('UPDATE aedc_payments SET voided_at=now(),debit_id=NULL,confirmed_at=NULL,confirmed_by=NULL WHERE id=$1 AND voided_at IS NULL', [input.payment]);
        if (!result.rowCount)
            throw new financeRecords_js_1.FinanceError('Match an unused bank debit with the same reference, date and amount.');
        target = input.payment;
    }
    else if (kind === 'payout' || kind === 'undoPayout') {
        const deposit = (await db.query(`SELECT b.booked_on::text AS date,b.amount_kobo, EXISTS
      (SELECT 1 FROM msm_customer_orders o WHERE ${finance_js_1.bankOrderMatch}) AS transfer
      FROM msm_portal_bank_entries b WHERE b.id=$1`, [input.deposit])).rows[0];
        if (!deposit || (kind === 'payout' && deposit.transfer))
            throw new financeRecords_js_1.FinanceError('Select an unmatched Paystack deposit.');
        await (0, financeRecords_js_1.lockFinance)(db, deposit.date);
        if (kind === 'payout') {
            const orders = (await db.query(`SELECT id, amount_kobo FROM msm_customer_orders WHERE id=ANY($1::uuid[])
        AND payment_method='paystack' AND paid_at IS NOT NULL AND (paid_at AT TIME ZONE 'Africa/Lagos')::date <= $2`, [input.orders, deposit.date])).rows;
            if (orders.length !== input.orders.length || orders.reduce((sum, o) => sum + o.amount_kobo, 0) !== deposit.amount_kobo + input.fee) {
                throw new financeRecords_js_1.FinanceError('The selected purchases must equal the bank deposit plus the payout fee.');
            }
            const excluded = await db.query("SELECT 1 FROM finance_exclusions WHERE direction='credit' AND bank_id=$1", [input.deposit]);
            if (excluded.rowCount)
                throw new financeRecords_js_1.FinanceError('Restore this deposit before matching it.');
            await db.query('INSERT INTO finance_payouts(deposit_id,fee_kobo,confirmed_by) VALUES ($1,$2,$3)', [input.deposit, input.fee, actor]);
            await db.query('INSERT INTO finance_payout_orders SELECT $1,unnest($2::uuid[])', [input.deposit, input.orders]);
        }
        else {
            await db.query('DELETE FROM finance_payouts WHERE deposit_id=$1', [input.deposit]);
        }
        target = input.deposit;
    }
    else if (kind === 'exclude' || kind === 'restore') {
        const table = input.direction === 'debit' ? 'finance_debits' : 'msm_portal_bank_entries';
        const row = (await db.query(`SELECT booked_on::text AS date FROM ${table} WHERE id=$1`, [input.bank])).rows[0];
        if (!row)
            throw new financeRecords_js_1.FinanceError('Bank entry unavailable.');
        await (0, financeRecords_js_1.lockFinance)(db, row.date);
        if (kind === 'exclude') {
            const report = await (0, financialReport_js_1.financialReport)(db, row.date, row.date);
            const unmatched = input.direction === 'debit' ? report.debits : report.credits.filter(c => c.kind === 'Unmatched');
            if (!unmatched.some(item => item.id === input.bank))
                throw new financeRecords_js_1.FinanceError('Only unmatched entries can be excluded.');
            await db.query('INSERT INTO finance_exclusions VALUES ($1,$2,$3,$4)', [input.direction, input.bank, input.reason, actor]);
        }
        else {
            await db.query('DELETE FROM finance_exclusions WHERE direction=$1 AND bank_id=$2', [input.direction, input.bank]);
        }
        target = input.bank;
    }
    else if (kind === 'reopen') {
        await db.query("SELECT pg_advisory_xact_lock(hashtext('msm.finance'))");
        const opened = await db.query('UPDATE finance_periods SET reopened_at=now() WHERE id=$1 AND reopened_at IS NULL', [input.period]);
        if (!opened.rowCount)
            throw new financeRecords_js_1.FinanceError('This period is already open.');
        target = input.period;
    }
    else {
        if (!exports.range.safeParse(input).success || input.to >= (0, meterViews_js_1.lagosDay)(Date.now()))
            throw new financeRecords_js_1.FinanceError('Choose a completed period of up to 366 days.');
        await (0, financeRecords_js_1.lockFinance)(db, input.from, input.to);
        target = input.from + ' to ' + input.to;
        if (kind === 'statement') {
            await db.query(`INSERT INTO finance_statement_days(booked_on,actor)
        SELECT day::date,$3 FROM generate_series($1::date,$2::date,'1 day') day ON CONFLICT DO NOTHING`, [input.from, input.to, actor]);
        }
        else {
            const report = await (0, financialReport_js_1.financialReport)(db, input.from, input.to);
            if (report.issues)
                throw new financeRecords_js_1.FinanceError('Resolve unmatched transactions and verify statement coverage before closing.');
            target = (0, node_crypto_1.randomUUID)();
            await db.query('INSERT INTO finance_periods(id,starts,ends,closed_by,snapshot) VALUES($1,$2,$3,$4,$5)', [target, input.from, input.to, actor, report]);
        }
    }
    await (0, settings_js_1.audit)(db, actor, 'finance.' + kind, target, input);
}
