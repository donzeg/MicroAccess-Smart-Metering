import type { Pool } from 'pg';

export interface PrepaidTestAccount {
  providerCustomerId: string;
  customerName: string;
  meterNumber: string;
  tariffKoboPerKwh: number;
}

interface PurchaseRow {
  id: string;
  session_id: string;
  provider_customer_id: string;
  customer_name: string;
  meter_number: string;
  amount_kobo: number;
  tariff_kobo_per_kwh: number;
  created_at: Date;
  reported_at: Date | null;
  credited_at: Date | null;
  bank_reference: string | null;
  simulated_transaction_id: string | null;
  verified_by: string | null;
  approval_reference?: string;
  simulated_transfer_reference?: string | null;
  funding_mode?: 'simulated_transfer';
  verified_at?: Date | null;
  balance_before_ngn?: string | null;
  balance_after_ngn?: string | null;
  provider_transaction_id?: string | null;
  provider_posted_at?: Date | null;
  review_reason?: string | null;
}

export interface PrepaidLiveApproval {
  reference: string;
  amountKobo: number;
}

const toPurchase = (row: PurchaseRow) => ({
  id: row.id,
  reference: `MSM-TEST-${row.id.toUpperCase()}`,
  customerName: row.customer_name,
  meterNumber: row.meter_number,
  amountKobo: row.amount_kobo,
  tariffKoboPerKwh: row.tariff_kobo_per_kwh,
  status: row.credited_at ? 'credited' as const : row.review_reason ? 'credit_review' as const
    : row.verified_at ? 'credit_pending' as const : row.reported_at ? 'transfer_reported' as const : 'awaiting_transfer' as const,
  createdAt: row.created_at.toISOString(),
  reportedAt: row.reported_at?.toISOString() ?? null,
  creditedAt: row.credited_at?.toISOString() ?? null,
  bankReference: row.bank_reference ?? row.simulated_transfer_reference ?? null,
  simulatedTransactionId: row.simulated_transaction_id ?? null,
  verifiedBy: row.verified_by,
  verifiedAt: row.verified_at?.toISOString() ?? null,
  approvalReference: row.approval_reference ?? null,
  fundingMode: row.funding_mode ?? 'simulation',
  providerTransactionId: row.provider_transaction_id ?? null,
  providerPostedAt: row.provider_posted_at?.toISOString() ?? null,
  balanceBeforeNgn: row.balance_before_ngn == null ? null : Number(row.balance_before_ngn),
  balanceAfterNgn: row.balance_after_ngn == null ? null : Number(row.balance_after_ngn),
  reviewReason: row.review_reason ?? null
});

export type PrepaidTestPurchase = ReturnType<typeof toPurchase>;
type Pilot = Pick<PrepaidTestAccount, 'providerCustomerId' | 'meterNumber'>;

export class PgPrepaidTestRepository {
  private readonly table: 'prepaid_test_purchases' | 'prepaid_live_purchases';

  constructor(private readonly pool: Pool, mode: 'simulation' | 'live' = 'simulation', private readonly live?: PrepaidLiveApproval | null) {
    this.table = mode === 'live' ? 'prepaid_live_purchases' : 'prepaid_test_purchases';
  }

  async list(pilot: Pilot, sessionId?: string): Promise<PrepaidTestPurchase[]> {
    const scope = sessionId ? (this.live ? ' AND approval_reference=$3' : ' AND session_id=$3') : '';
    const values = [pilot.providerCustomerId, pilot.meterNumber];
    if (sessionId) values.push(this.live?.reference ?? sessionId);
    const result = await this.pool.query<PurchaseRow>(
      `SELECT * FROM ${this.table} WHERE provider_customer_id=$1 AND meter_number=$2${scope}
       ORDER BY created_at DESC, id DESC LIMIT 100`, values
    );
    return result.rows.map(toPurchase);
  }

  async create(id: string, sessionId: string, account: PrepaidTestAccount, amountKobo: number): Promise<PrepaidTestPurchase | null> {
    if (this.live) {
      const result = await this.pool.query<PurchaseRow>(
        `INSERT INTO prepaid_live_purchases
          (id, session_id, provider_customer_id, customer_name, meter_number, amount_kobo, tariff_kobo_per_kwh, approval_reference)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING *`,
        [id, sessionId, account.providerCustomerId, account.customerName, account.meterNumber, amountKobo,
          account.tariffKoboPerKwh, this.live.reference]
      );
      const row = result.rows[0] ?? (await this.pool.query<PurchaseRow>(
        `SELECT * FROM prepaid_live_purchases WHERE provider_customer_id=$1 AND meter_number=$2
         AND approval_reference=$3 AND amount_kobo=$4`,
        [account.providerCustomerId, account.meterNumber, this.live.reference, amountKobo]
      )).rows[0];
      return row ? toPurchase(row) : null;
    }
    const result = await this.pool.query<PurchaseRow>(
      `INSERT INTO prepaid_test_purchases
        (id, session_id, provider_customer_id, customer_name, meter_number, amount_kobo, tariff_kobo_per_kwh)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING RETURNING *`,
      [id, sessionId, account.providerCustomerId, account.customerName, account.meterNumber, amountKobo, account.tariffKoboPerKwh]
    );
    const row = result.rows[0] ?? (await this.pool.query<PurchaseRow>(
      `SELECT * FROM prepaid_test_purchases
       WHERE id=$1 AND session_id=$2 AND provider_customer_id=$3 AND meter_number=$4 AND amount_kobo=$5`,
      [id, sessionId, account.providerCustomerId, account.meterNumber, amountKobo]
    )).rows[0];
    return row ? toPurchase(row) : null;
  }

  async report(pilot: Pilot, id: string, sessionId: string): Promise<PrepaidTestPurchase | null> {
    const scope = this.live ? 'approval_reference' : 'session_id';
    const result = await this.pool.query<PurchaseRow>(
      `UPDATE ${this.table} SET reported_at=COALESCE(reported_at, NOW())
       WHERE id=$1 AND ${scope}=$2 AND provider_customer_id=$3 AND meter_number=$4 RETURNING *`,
      [id, this.live?.reference ?? sessionId, pilot.providerCustomerId, pilot.meterNumber]
    );
    return result.rows[0] ? toPurchase(result.rows[0]) : null;
  }

  async credit(pilot: Pilot, id: string, amountKobo: number, bankReference: string, actor: string): Promise<PrepaidTestPurchase | null> {
    const result = await this.pool.query<PurchaseRow>(
      `UPDATE prepaid_test_purchases
       SET credited_at=NOW(), bank_reference=$5, verified_by=$6, simulated_transaction_id='SIM-PAY-' || UPPER(id::text)
       WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3 AND amount_kobo=$4
         AND reported_at IS NOT NULL AND credited_at IS NULL RETURNING *`,
      [id, pilot.providerCustomerId, pilot.meterNumber, amountKobo, bankReference, actor]
    );
    const row = result.rows[0] ?? (await this.pool.query<PurchaseRow>(
      `SELECT * FROM prepaid_test_purchases
       WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3 AND amount_kobo=$4
         AND bank_reference=$5 AND credited_at IS NOT NULL`,
      [id, pilot.providerCustomerId, pilot.meterNumber, amountKobo, bankReference]
    )).rows[0];
    return row ? toPurchase(row) : null;
  }

  async findLive(pilot: Pilot, id: string): Promise<PrepaidTestPurchase | null> {
    const { rows } = await this.pool.query<PurchaseRow>(
      'SELECT * FROM prepaid_live_purchases WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3',
      [id, pilot.providerCustomerId, pilot.meterNumber]
    );
    return rows[0] ? toPurchase(rows[0]) : null;
  }

  async claimLive(pilot: Pilot, id: string, amountKobo: number, actor: string, startingBalance: number): Promise<PrepaidTestPurchase | null> {
    if (!this.live) return null;
    const { rows } = await this.pool.query<PurchaseRow>(
      `UPDATE prepaid_live_purchases SET verified_at=NOW(), simulated_transfer_reference='SIM-BANK-' || UPPER(id::text),
         verified_by=$5, balance_before_ngn=$6
       WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3 AND amount_kobo=$4
         AND approval_reference=$7
         AND reported_at IS NOT NULL AND verified_at IS NULL RETURNING *`,
      [id, pilot.providerCustomerId, pilot.meterNumber, amountKobo, actor, startingBalance, this.live.reference]
    );
    return rows[0] ? toPurchase(rows[0]) : null;
  }

  async confirmLive(purchase: PrepaidTestPurchase, evidence: { id: string; postedAt: string; balanceNgn: number }): Promise<void> {
    await this.pool.query(
      `UPDATE prepaid_live_purchases
       SET credited_at=NOW(), provider_transaction_id=$2, provider_posted_at=$3, balance_after_ngn=$4, review_reason=NULL
       WHERE id=$1 AND verified_at IS NOT NULL AND credited_at IS NULL`,
      [purchase.id, evidence.id, evidence.postedAt, evidence.balanceNgn]
    );
  }

  async reviewLive(id: string, reason: string): Promise<void> {
    await this.pool.query(
      'UPDATE prepaid_live_purchases SET review_reason=$2 WHERE id=$1 AND verified_at IS NOT NULL AND credited_at IS NULL',
      [id, reason]
    );
  }
}
