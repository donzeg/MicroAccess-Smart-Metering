import type { Pool, PoolClient } from 'pg';
import { audit } from './settings.js';

export const financialChanges = ['transfer','bank_refund','meter_reversal'] as const;
export type ChangeKind = typeof financialChanges[number] | 'collection' | 'tariff' | 'policy' | 'sender';
export interface Change {
  id: string; kind: ChangeKind; target: string; site_name: string | null; payload: Record<string,unknown>;
  reason: string; state: string; requested_by: string; decided_by: string | null;
}

export async function openChange(db: PoolClient, kind: ChangeKind, target: string, site: string | null,
  payload: object, reason: string, actor: string) {
  const result = await db.query<{ id: string }>(`INSERT INTO msm_admin_changes(kind,target,site_name,payload,reason,requested_by)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(kind,target) WHERE state='pending' DO NOTHING RETURNING id`,
  [kind,target,site,payload,reason,actor]);
  if (result.rows[0]) await audit(db,actor,kind+'.requested',target,{ reason, changeId: result.rows[0].id },site);
  return result.rows[0]?.id ?? null;
}

export async function markTransferPaid(db: PoolClient, id: string, amount: number, reference: string, reviewer: string,
  approver: string, site: string | null, changeId?: string) {
  const result = await db.query(`UPDATE msm_customer_orders SET status='paid', paid_at=NOW(),payment_verified_by=$4,check_at=NOW()
    WHERE id=$1 AND amount_kobo=$2 AND transfer_reference=$3 AND payment_method='manual_transfer'
      AND status='payment_reported' AND paid_at IS NULL`,[id,amount,reference,reviewer]);
  if (result.rowCount) await audit(db,approver,'transfer.approved',id,{ reviewer, amountKobo: amount, reference, changeId },site);
  return Boolean(result.rowCount);
}

export async function transact<T>(pool: Pool, run: (db: PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await run(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

export const uniqueViolation = (error: unknown) => (error as { code?: string } | null)?.code === '23505';
