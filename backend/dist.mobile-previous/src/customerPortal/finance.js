"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bankOrderMatch = exports.bankReference = void 0;
exports.parseBankCredits = parseBankCredits;
exports.importBankCredits = importBankCredits;
exports.importBankDebits = importBankDebits;
exports.reconcileDay = reconcileDay;
const financeRecords_js_1 = require("../services/financeRecords.js");
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const customerWorkspace_js_1 = require("./customerWorkspace.js");
exports.bankReference = zod_1.z.string().trim().max(120).toUpperCase()
    .transform(value => value.replace(/[\s-]/g, '')).pipe(zod_1.z.string().regex(/^[A-Z0-9]{6,100}$/));
const bankRow = zod_1.z.object({ date: customerWorkspace_js_1.validDay, reference: exports.bankReference, amount: zod_1.z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/),
    sender: zod_1.z.string().trim().min(2).max(120) });
const aliases = [
    ['date', 'transactiondate', 'bookingdate', 'valuedate'],
    ['reference', 'transactionreference', 'bankreference', 'transactionid'],
    ['amount', 'credit', 'creditamount', 'amountngn'],
    ['sender', 'payer', 'sendername', 'payername']
];
function parseBankCredits(input, debit = false) {
    const lines = input.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
    const parsed = lines.map(line => {
        if (!/^(?:"(?:[^"]|"")*"|[^",]*)(?:,(?:"(?:[^"]|"")*"|[^",]*))*$/.test(line))
            throw new Error('Invalid CSV quoting.');
        return Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^",]*)/g), match => match[1].startsWith('"') ? match[1].slice(1, -1).replaceAll('""', '"') : match[1].trim());
    });
    const header = parsed.shift()?.map(value => value.toLowerCase().replace(/[^a-z]/g, '')) ?? [];
    const columns = debit ? [aliases[0], aliases[1], ['amount', 'debit', 'debitamount', 'amountngn'], ['beneficiary', 'recipient', 'payee']] : aliases;
    const [date, reference, amount, sender] = columns.map(fields => header.findIndex(value => fields.includes(value)));
    if ([date, reference, amount, sender].includes(-1) || !parsed.length || parsed.length > 2000) {
        if (debit)
            throw new Error('Include 1–2,000 debits with Date, Reference, Amount and Beneficiary columns.');
        throw new Error('Include 1–2,000 deposits with Date, Reference, Amount and Sender columns.');
    }
    const distinct = new Map();
    for (const [index, row] of parsed.entries()) {
        const checked = bankRow.safeParse({ date: row[date], reference: row[reference], amount: row[amount], sender: row[sender] });
        const amountKobo = checked.success ? Math.round(Number(checked.data.amount) * 100) : 0;
        if (!checked.success || amountKobo <= 0 || amountKobo > 2147483647)
            throw new Error('Invalid ' + (debit ? 'debit' : 'deposit') + ' on CSV row ' + (index + 2) + '.');
        const entry = { date: checked.data.date, reference: checked.data.reference, amountKobo, sender: checked.data.sender };
        const prior = distinct.get(entry.reference);
        if (prior && JSON.stringify(prior) !== JSON.stringify(entry))
            throw new Error('Conflicting deposits share reference ' + entry.reference + '.');
        distinct.set(entry.reference, entry);
    }
    return [...distinct.values()];
}
async function importBankCredits(db, bank, content, actor) {
    const rows = parseBankCredits(content);
    const days = rows.map(row => row.date).sort();
    await (0, financeRecords_js_1.lockFinance)(db, days[0], days[days.length - 1]);
    const id = (0, node_crypto_1.randomUUID)();
    const inserted = await db.query(`INSERT INTO msm_portal_bank_entries
    (bank_name,account_number,reference,amount_kobo,payer,booked_on,import_id,imported_by)
    SELECT $1,$2,data.reference,data.amount_kobo,data.sender,data.booked_on,$3,$4
    FROM jsonb_to_recordset($5::jsonb) AS data(reference text,amount_kobo integer,sender text,booked_on date)
    ON CONFLICT(bank_name,account_number,reference) DO NOTHING`, [bank.bankName, bank.accountNumber, id, actor, JSON.stringify(rows.map(row => ({
            reference: row.reference, amount_kobo: row.amountKobo, sender: row.sender, booked_on: row.date
        })))]);
    if (inserted.rowCount)
        await db.query('DELETE FROM finance_statement_days WHERE booked_on=ANY($1::date[])', [days]);
    const conflicting = await db.query(`SELECT b.reference FROM msm_portal_bank_entries b
    JOIN jsonb_to_recordset($3::jsonb) AS d(reference text,amount_kobo integer,sender text,booked_on date) USING(reference)
    WHERE b.bank_name=$1 AND b.account_number=$2 AND
      (b.amount_kobo<>d.amount_kobo OR b.booked_on<>d.booked_on OR lower(b.payer)<>lower(d.sender)) LIMIT 1`, [bank.bankName, bank.accountNumber, JSON.stringify(rows.map(row => ({
            reference: row.reference, amount_kobo: row.amountKobo, sender: row.sender, booked_on: row.date
        })))]);
    if (conflicting.rowCount)
        throw new Error('An imported bank reference conflicts with a saved deposit.');
    await db.query(`INSERT INTO msm_portal_audit(actor,action,target,detail)
    VALUES ($1,'bank.import',$2,jsonb_build_object('added',$3::int,'duplicates',$4::int))`, [actor, id, inserted.rowCount, rows.length - (inserted.rowCount ?? 0)]);
    return { imported: inserted.rowCount, duplicates: rows.length - (inserted.rowCount ?? 0) };
}
async function importBankDebits(db, bank, content, actor) {
    const rows = parseBankCredits(content, true);
    const days = rows.map(row => row.date).sort();
    await (0, financeRecords_js_1.lockFinance)(db, days[0], days[days.length - 1]);
    const records = JSON.stringify(rows);
    const input = `jsonb_to_recordset($3::jsonb) AS d(reference text, "amountKobo" bigint, sender text, date date)`;
    const inserted = await db.query(`INSERT INTO finance_debits(bank_name,account_number,reference,amount_kobo,beneficiary,booked_on,imported_by)
    SELECT $1,$2,reference,"amountKobo",sender,date,$4 FROM ${input}
    ON CONFLICT (bank_name,account_number,reference) DO NOTHING`, [bank.bankName, bank.accountNumber, records, actor]);
    if (inserted.rowCount)
        await db.query('DELETE FROM finance_statement_days WHERE booked_on=ANY($1::date[])', [days]);
    const conflicts = await db.query(`SELECT 1 FROM finance_debits b JOIN ${input} USING(reference)
    WHERE b.bank_name=$1 AND b.account_number=$2 AND
      (b.amount_kobo<>d."amountKobo" OR b.booked_on<>d.date OR lower(b.beneficiary)<>lower(d.sender))`, [bank.bankName, bank.accountNumber, records]);
    if (conflicts.rowCount)
        throw new Error('An imported reference conflicts with a saved debit.');
    await db.query(`INSERT INTO msm_portal_audit(actor,action,target,detail)
    VALUES ($1,'bank.debits',$2,jsonb_build_object('added',$3::int))`, [actor, (0, node_crypto_1.randomUUID)(), inserted.rowCount]);
    return { imported: inserted.rowCount, duplicates: rows.length - (inserted.rowCount ?? 0) };
}
exports.bankOrderMatch = `o.payment_method='manual_transfer' AND o.transfer_reference=b.reference
  AND o.transfer_account->>'accountNumber'=b.account_number AND lower(o.transfer_account->>'bankName')=lower(b.bank_name)`;
async function reconcileDay(db, date) {
    const [deposits, orders, close, debits] = await Promise.all([
        db.query(`SELECT b.id,b.reference,b.amount_kobo,b.payer,b.bank_name, right(b.account_number,4) AS account_ending,
      o.id AS order_id,o.reference AS order_reference,o.status,o.provider_transaction_id,
      CASE WHEN EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='credit' AND bank_id=b.id) THEN 'Excluded'
        WHEN EXISTS (SELECT 1 FROM finance_payouts WHERE deposit_id=b.id) THEN 'Paystack matched'
        WHEN o.id IS NULL THEN 'Unmatched deposit' WHEN o.duplicate_count>1 AND o.paid_at IS NULL THEN 'Multiple reports'
        WHEN o.amount_kobo<>b.amount_kobo THEN 'Amount differs'
        WHEN regexp_replace(lower(o.transfer_payer),'[^[:alnum:]]','','g')<>regexp_replace(lower(b.payer),'[^[:alnum:]]','','g') THEN 'Sender differs'
        WHEN o.credited_at IS NULL AND o.paid_at IS NOT NULL THEN 'Credit pending'
        WHEN o.paid_at IS NULL THEN 'Ready for review' ELSE 'Reconciled' END AS result
      FROM msm_portal_bank_entries b LEFT JOIN LATERAL (
        SELECT o.*, count(*) OVER() AS duplicate_count FROM msm_customer_orders o
        WHERE ${exports.bankOrderMatch}
        ORDER BY (o.paid_at IS NOT NULL) DESC,o.created_at DESC LIMIT 1
      ) o ON true WHERE b.booked_on=$1::date ORDER BY b.id`, [date]),
        db.query(`SELECT o.id,o.reference,o.amount_kobo,o.status,o.transfer_reference,o.provider_transaction_id
      FROM msm_customer_orders o WHERE o.payment_method='manual_transfer'
        AND (COALESCE(o.paid_at,o.payment_reported_at) AT TIME ZONE 'Africa/Lagos')::date=$1::date
        AND NOT EXISTS (SELECT 1 FROM msm_portal_bank_entries b WHERE ${exports.bankOrderMatch})
      ORDER BY o.created_at`, [date]),
        db.query('SELECT * FROM msm_portal_daily_closes WHERE booked_on=$1::date', [date]),
        db.query(`SELECT d.id, d.reference, d.beneficiary,d.amount_kobo, p.id AS payment_id,
      CASE WHEN EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='debit' AND bank_id=d.id) THEN 'Excluded'
        WHEN p.id IS NOT NULL THEN 'AEDC matched'
        WHEN EXISTS (SELECT 1 FROM msm_portal_refunds r JOIN msm_customer_orders o ON r.order_id=o.id
          WHERE r.bank_reference=d.reference AND r.bank_returned_at IS NOT NULL AND o.amount_kobo=d.amount_kobo)
        THEN 'Refund matched' ELSE 'Unmatched debit' END AS result
      FROM finance_debits d LEFT JOIN aedc_payments p ON p.debit_id=d.id
      WHERE d.booked_on=$1::date ORDER BY d.id`, [date])
    ]);
    return { deposits: deposits.rows, unmatchedOrders: orders.rows, close: close.rows[0] ?? null, debits: debits.rows };
}
