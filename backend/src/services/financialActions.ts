import type { PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { audit } from '../administration/settings.js';
import { bankOrderMatch, bankReference } from '../customerPortal/finance.js';
import { dayMs,dayStart,lagosDay } from '../customerPortal/meterViews.js';
import { FinanceError,lockFinance } from './financeRecords.js';
import { financialReport } from './financialReport.js';

const id = z.string().regex(/^\d{1,18}$/);
const reason = z.string().trim().min(3).max(500);
const kobo = z.number().int().positive().max(1e12);
const date = z.iso.date().refine(s=>s<=lagosDay(Date.now()));
export const range = z.object({from:date,to:date}).refine(v=>v.from<=v.to && dayStart(v.to)-dayStart(v.from)<366*dayMs);
export const action = z.discriminatedUnion('kind',[
  z.object({kind:z.literal('payment'),date,reference:bankReference,proof:z.uuid(),
    allocations:z.array(z.object({bill:z.uuid(),amount:kobo})).min(1).max(120)}),
  z.object({kind:z.literal('confirm'),payment:z.uuid(),debit:id}),
  z.object({kind:z.literal('void'),payment:z.uuid(),reason}),
  z.object({kind:z.literal('payout'),deposit:id,fee:kobo.or(z.literal(0)),orders:z.array(z.uuid()).min(1).max(2000)}),
  z.object({kind:z.literal('undoPayout'),deposit:id,reason}),
  z.object({kind:z.literal('exclude'),direction:z.enum(['credit','debit']),bank:id,reason}),
  z.object({kind:z.literal('restore'),direction:z.enum(['credit','debit']),bank:id,reason}),
  z.object({kind:z.literal('statement'),from:date,to:date,reference:reason}),
  z.object({kind:z.literal('close'),from:date,to:date}),
  z.object({kind:z.literal('reopen'),period:z.uuid(),reason})
]);

export async function applyAction(db:PoolClient, input:z.infer<typeof action>, actor:string) {
  const {kind} = input;
  let target: string;
  if (kind==='payment') {
    await lockFinance(db,input.date);
    const amount = input.allocations.reduce((sum,item)=>sum+item.amount,0);
    const payment = randomUUID();
    const proof = await db.query(`SELECT 1 FROM aedc_documents WHERE id=$1 AND actor=$2 AND bill_id IS NULL
      AND uploaded_at > now()-interval '1 day' FOR UPDATE`,[input.proof,actor]);
    if (!proof.rowCount) throw new FinanceError('Upload the payment proof again.');
    await db.query(`INSERT INTO aedc_payments(id,paid_on,reference,amount_kobo,proof_id,recorded_by)
      VALUES($1,$2,$3,$4,$5,$6)`,[payment,input.date,input.reference,amount,input.proof,actor]);
    const accounts = new Set<string>();
    for (const item of input.allocations) {
      const bill = (await db.query(`SELECT b.billing_period_end::text AS date, b.account_number AS account,
        (b.total_amount_due_ngn*100-coalesce(sum(a.amount_kobo) FILTER (WHERE p.id IS NOT NULL),0))::float8 AS remaining
        FROM aedc_bills b LEFT JOIN aedc_allocations a ON a.bill_id=b.id
        LEFT JOIN aedc_payments p ON p.id=a.payment_id AND p.voided_at IS NULL
        WHERE b.id=$1 GROUP BY b.id`,[item.bill])).rows[0];
      if (!bill || item.amount>bill.remaining || bill.date>input.date) throw new FinanceError('Check the bill date and remaining amount for each allocation.');
      accounts.add(bill.account);
      await db.query('INSERT INTO aedc_allocations VALUES ($1,$2,$3)',[payment,item.bill,item.amount]);
    }
    if (accounts.size>1) throw new FinanceError('Allocate each transfer to one AEDC account.');
    target = payment;
  } else if (kind==='confirm' || kind==='void') {
    const payment = (await db.query(`SELECT paid_on::text AS date FROM aedc_payments WHERE id=$1 AND voided_at IS NULL`,[input.payment])).rows[0];
    if (!payment) throw new FinanceError('Payment unavailable.');
    await lockFinance(db,payment.date);
    const result = kind==='confirm' ? await db.query(`UPDATE aedc_payments p SET debit_id=d.id,confirmed_by=$3,confirmed_at=now()
      FROM finance_debits d WHERE p.id=$1 AND d.id=$2 AND p.reference=d.reference AND p.paid_on=d.booked_on
      AND p.amount_kobo=d.amount_kobo AND p.voided_at IS NULL AND p.confirmed_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM finance_exclusions WHERE direction='debit' AND bank_id=d.id)
      AND NOT EXISTS (SELECT 1 FROM msm_portal_refunds WHERE bank_reference=d.reference)`,[input.payment,input.debit,actor])
      : await db.query('UPDATE aedc_payments SET voided_at=now(),debit_id=NULL,confirmed_at=NULL,confirmed_by=NULL WHERE id=$1 AND voided_at IS NULL',[input.payment]);
    if (!result.rowCount) throw new FinanceError('Match an unused bank debit with the same reference, date and amount.');
    target = input.payment;
  } else if (kind==='payout' || kind==='undoPayout') {
    const deposit = (await db.query(`SELECT b.booked_on::text AS date,b.amount_kobo, EXISTS
      (SELECT 1 FROM msm_customer_orders o WHERE ${bankOrderMatch}) AS transfer
      FROM msm_portal_bank_entries b WHERE b.id=$1`,[input.deposit])).rows[0];
    if (!deposit || (kind==='payout' && deposit.transfer)) throw new FinanceError('Select an unmatched Paystack deposit.');
    await lockFinance(db,deposit.date);
    if (kind==='payout') {
      const orders = (await db.query(`SELECT id, amount_kobo FROM msm_customer_orders WHERE id=ANY($1::uuid[])
        AND payment_method='paystack' AND paid_at IS NOT NULL AND (paid_at AT TIME ZONE 'Africa/Lagos')::date <= $2`,
        [input.orders,deposit.date])).rows;
      if (orders.length!==input.orders.length || orders.reduce((sum,o)=>sum+o.amount_kobo,0)!==deposit.amount_kobo+input.fee) {
        throw new FinanceError('The selected purchases must equal the bank deposit plus the payout fee.');
      }
      const excluded = await db.query("SELECT 1 FROM finance_exclusions WHERE direction='credit' AND bank_id=$1",[input.deposit]);
      if (excluded.rowCount) throw new FinanceError('Restore this deposit before matching it.');
      await db.query('INSERT INTO finance_payouts(deposit_id,fee_kobo,confirmed_by) VALUES ($1,$2,$3)',[input.deposit,input.fee,actor]);
      await db.query('INSERT INTO finance_payout_orders SELECT $1,unnest($2::uuid[])',[input.deposit,input.orders]);
    } else {
      await db.query('DELETE FROM finance_payouts WHERE deposit_id=$1',[input.deposit]);
    }
    target = input.deposit;
  } else if (kind==='exclude' || kind==='restore') {
    const table = input.direction==='debit'?'finance_debits':'msm_portal_bank_entries';
    const row = (await db.query(`SELECT booked_on::text AS date FROM ${table} WHERE id=$1`,[input.bank])).rows[0];
    if (!row) throw new FinanceError('Bank entry unavailable.');
    await lockFinance(db,row.date);
    if (kind==='exclude') {
      const report = await financialReport(db,row.date,row.date);
      const unmatched = input.direction==='debit' ? report.debits : report.credits.filter(c=>c.kind==='Unmatched');
      if (!unmatched.some(item=>item.id===input.bank)) throw new FinanceError('Only unmatched entries can be excluded.');
      await db.query('INSERT INTO finance_exclusions VALUES ($1,$2,$3,$4)',[input.direction,input.bank,input.reason,actor]);
    } else {
      await db.query('DELETE FROM finance_exclusions WHERE direction=$1 AND bank_id=$2',[input.direction,input.bank]);
    }
    target=input.bank;
  } else if (kind==='reopen') {
    await db.query("SELECT pg_advisory_xact_lock(hashtext('msm.finance'))");
    const opened = await db.query('UPDATE finance_periods SET reopened_at=now() WHERE id=$1 AND reopened_at IS NULL',[input.period]);
    if (!opened.rowCount) throw new FinanceError('This period is already open.');
    target=input.period;
  } else {
    if (!range.safeParse(input).success || input.to>=lagosDay(Date.now())) throw new FinanceError('Choose a completed period of up to 366 days.');
    await lockFinance(db,input.from,input.to);
    target=input.from+' to '+input.to;
    if (kind==='statement') {
      await db.query(`INSERT INTO finance_statement_days(booked_on,actor)
        SELECT day::date,$3 FROM generate_series($1::date,$2::date,'1 day') day ON CONFLICT DO NOTHING`,
        [input.from,input.to,actor]);
    } else {
      const report = await financialReport(db,input.from,input.to);
      if (report.issues) throw new FinanceError('Resolve unmatched transactions and verify statement coverage before closing.');
      target=randomUUID();
      await db.query('INSERT INTO finance_periods(id,starts,ends,closed_by,snapshot) VALUES($1,$2,$3,$4,$5)',
        [target,input.from,input.to,actor,report]);
    }
  }
  await audit(db,actor,'finance.'+kind,target,input);
}
