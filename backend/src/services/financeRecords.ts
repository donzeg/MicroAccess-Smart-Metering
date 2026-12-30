import type { PoolClient } from 'pg';
import { audit } from '../administration/settings.js';
import type { AedcBillRecord } from '../types/aedcBill.js';

export class FinanceError extends Error {}

export async function lockFinance(db: PoolClient, start: string, end = start) {
  await db.query("SELECT pg_advisory_xact_lock(hashtext('msm.finance'))");
  const closed = await db.query(`SELECT 1 FROM finance_periods
    WHERE reopened_at IS NULL AND starts <= $2 AND ends >= $1`, [start,end]);
  if (closed.rowCount) throw new FinanceError('This period is closed. Reopen it before making changes.');
}

export async function saveBillDetails(db: PoolClient, bill: AedcBillRecord) {
  const actor = bill.recordedBy.replace(/^management:/,'');
  if (bill.documentId) {
    const file = await db.query(`UPDATE aedc_documents SET bill_id=$1 WHERE id=$2 AND actor=$3
      AND bill_id IS NULL AND uploaded_at > now() - interval '1 day'
      AND NOT EXISTS (SELECT 1 FROM aedc_payments WHERE proof_id=$2)`, [bill.id,bill.documentId,actor]);
    if (!file.rowCount) throw new FinanceError('The uploaded document expired or was already used. Upload it again.');
  }
  const history = bill.history ?? [];
  for (const row of history) {
    await db.query(`INSERT INTO aedc_history(account_number,kind,printed_date,amount_kobo,source_bill)
      VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`, [bill.accountNumber,row.kind,row.date,row.amountKobo,bill.id]);
  }
  await audit(db,actor,'aedc.bill',bill.id,{ number:bill.billNumber, due:bill.totalAmountDueNgn });
}
