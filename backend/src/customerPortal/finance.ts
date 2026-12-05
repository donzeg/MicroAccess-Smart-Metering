import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { validDay } from './customerWorkspace.js';
import type { ManualTransferAccount } from './orders.js';

export const bankReference = z.string().trim().max(120).toUpperCase()
  .transform(value => value.replace(/[\s-]/g,'')).pipe(z.string().regex(/^[A-Z0-9]{6,100}$/));

const bankRow = z.object({ date: validDay, reference: bankReference, amount: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/),
  sender: z.string().trim().min(2).max(120) });
const aliases = [
  ['date','transactiondate','bookingdate','valuedate'],
  ['reference','transactionreference','bankreference','transactionid'],
  ['amount','credit','creditamount','amountngn'],
  ['sender','payer','sendername','payername']
];

export function parseBankCredits(input: string) {
  const lines = input.replace(/^\uFEFF/,'').split(/\r?\n/).filter(line => line.trim());
  const parsed = lines.map(line => {
    if (!/^(?:"(?:[^"]|"")*"|[^",]*)(?:,(?:"(?:[^"]|"")*"|[^",]*))*$/.test(line)) throw new Error('Invalid CSV quoting.');
    return Array.from(line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^",]*)/g), match =>
      match[1].startsWith('"') ? match[1].slice(1,-1).replaceAll('""','"') : match[1].trim());
  });
  const header = parsed.shift()?.map(value => value.toLowerCase().replace(/[^a-z]/g,'')) ?? [];
  const [date,reference,amount,sender] = aliases.map(fields => header.findIndex(value => fields.includes(value)));
  if ([date,reference,amount,sender].includes(-1) || !parsed.length || parsed.length > 2000) {
    throw new Error('Include 1–2,000 deposits with Date, Reference, Amount and Sender columns.');
  }
  const distinct = new Map<string, { date: string; reference: string; amountKobo: number; sender: string }>();
  for (const [index, row] of parsed.entries()) {
    const checked = bankRow.safeParse({ date: row[date], reference: row[reference], amount: row[amount], sender: row[sender] });
    const amountKobo = checked.success ? Math.round(Number(checked.data.amount) * 100) : 0;
    if (!checked.success || amountKobo <= 0 || amountKobo > 2147483647) throw new Error('Invalid deposit on CSV row ' + (index+2) + '.');
    const entry = { date: checked.data.date, reference: checked.data.reference, amountKobo, sender: checked.data.sender };
    const prior = distinct.get(entry.reference);
    if (prior && JSON.stringify(prior) !== JSON.stringify(entry)) throw new Error('Conflicting deposits share reference ' + entry.reference + '.');
    distinct.set(entry.reference,entry);
  }
  return [...distinct.values()];
}

export async function importBankCredits(db: PoolClient, bank: ManualTransferAccount, content: string, actor: string) {
  const rows = parseBankCredits(content);
  const id = randomUUID();
  const inserted = await db.query(`INSERT INTO msm_portal_bank_entries
    (bank_name,account_number,reference,amount_kobo,payer,booked_on,import_id,imported_by)
    SELECT $1,$2,data.reference,data.amount_kobo,data.sender,data.booked_on,$3,$4
    FROM jsonb_to_recordset($5::jsonb) AS data(reference text,amount_kobo integer,sender text,booked_on date)
    ON CONFLICT(bank_name,account_number,reference) DO NOTHING`,
  [bank.bankName,bank.accountNumber,id,actor,JSON.stringify(rows.map(row => ({
    reference: row.reference, amount_kobo: row.amountKobo, sender: row.sender, booked_on: row.date
  })))]);
  const conflicting = await db.query(`SELECT b.reference FROM msm_portal_bank_entries b
    JOIN jsonb_to_recordset($3::jsonb) AS d(reference text,amount_kobo integer,sender text,booked_on date) USING(reference)
    WHERE b.bank_name=$1 AND b.account_number=$2 AND
      (b.amount_kobo<>d.amount_kobo OR b.booked_on<>d.booked_on OR lower(b.payer)<>lower(d.sender)) LIMIT 1`,
  [bank.bankName,bank.accountNumber,JSON.stringify(rows.map(row => ({
    reference: row.reference, amount_kobo: row.amountKobo, sender: row.sender, booked_on: row.date
  })))]);
  if (conflicting.rowCount) throw new Error('An imported bank reference conflicts with a saved deposit.');
  await db.query(`INSERT INTO msm_portal_audit(actor,action,target,detail)
    VALUES ($1,'bank.import',$2,jsonb_build_object('added',$3::int,'duplicates',$4::int))`,
  [actor,id,inserted.rowCount,rows.length - (inserted.rowCount ?? 0)]);
  return { imported: inserted.rowCount, duplicates: rows.length - (inserted.rowCount ?? 0) };
}

export async function reconcileDay(db: Pool | PoolClient, date: string) {
  const [deposits, orders, close] = await Promise.all([
    db.query(`SELECT b.id,b.reference,b.amount_kobo,b.payer,b.bank_name, right(b.account_number,4) AS account_ending,
      o.id AS order_id,o.reference AS order_reference,o.status,o.provider_transaction_id,
      CASE WHEN o.id IS NULL THEN 'Unmatched deposit' WHEN o.duplicate_count>1 AND o.paid_at IS NULL THEN 'Multiple reports'
        WHEN o.amount_kobo<>b.amount_kobo THEN 'Amount differs'
        WHEN regexp_replace(lower(o.transfer_payer),'[^[:alnum:]]','','g')<>regexp_replace(lower(b.payer),'[^[:alnum:]]','','g') THEN 'Sender differs'
        WHEN o.credited_at IS NULL AND o.paid_at IS NOT NULL THEN 'Credit pending'
        WHEN o.paid_at IS NULL THEN 'Ready for review' ELSE 'Reconciled' END AS result
      FROM msm_portal_bank_entries b LEFT JOIN LATERAL (
        SELECT o.*, count(*) OVER() AS duplicate_count FROM msm_customer_orders o
        WHERE o.payment_method='manual_transfer' AND o.transfer_reference=b.reference
          AND o.transfer_account->>'accountNumber'=b.account_number AND lower(o.transfer_account->>'bankName')=lower(b.bank_name)
        ORDER BY (o.paid_at IS NOT NULL) DESC,o.created_at DESC LIMIT 1
      ) o ON true WHERE b.booked_on=$1::date ORDER BY b.id`,[date]),
    db.query(`SELECT o.id,o.reference,o.amount_kobo,o.status,o.transfer_reference,o.provider_transaction_id
      FROM msm_customer_orders o WHERE o.payment_method='manual_transfer'
        AND (COALESCE(o.paid_at,o.payment_reported_at) AT TIME ZONE 'Africa/Lagos')::date=$1::date
        AND NOT EXISTS (SELECT 1 FROM msm_portal_bank_entries b WHERE b.reference=o.transfer_reference
          AND b.account_number=o.transfer_account->>'accountNumber' AND lower(b.bank_name)=lower(o.transfer_account->>'bankName'))
      ORDER BY o.created_at`,[date]),
    db.query('SELECT * FROM msm_portal_daily_closes WHERE booked_on=$1::date',[date])
  ]);
  return { deposits: deposits.rows, unmatchedOrders: orders.rows, close: close.rows[0] ?? null };
}
