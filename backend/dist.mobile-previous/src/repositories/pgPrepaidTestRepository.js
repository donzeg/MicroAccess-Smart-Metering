"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PgPrepaidTestRepository = void 0;
const toPurchase = (row) => ({
    id: row.id,
    reference: `MSM-TEST-${row.id.toUpperCase()}`,
    customerName: row.customer_name,
    meterNumber: row.meter_number,
    amountKobo: row.amount_kobo,
    tariffKoboPerKwh: row.tariff_kobo_per_kwh,
    status: row.credited_at ? 'credited' : row.review_reason ? 'credit_review'
        : row.verified_at ? 'credit_pending' : row.reported_at ? 'transfer_reported' : 'awaiting_transfer',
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
class PgPrepaidTestRepository {
    pool;
    live;
    table;
    constructor(pool, mode = 'simulation', live) {
        this.pool = pool;
        this.live = live;
        this.table = mode === 'live' ? 'prepaid_live_purchases' : 'prepaid_test_purchases';
    }
    async list(pilot, sessionId) {
        const scope = sessionId ? (this.live ? ' AND approval_reference=$3' : ' AND session_id=$3') : '';
        const values = [pilot.providerCustomerId, pilot.meterNumber];
        if (sessionId)
            values.push(this.live?.reference ?? sessionId);
        const result = await this.pool.query(`SELECT * FROM ${this.table} WHERE provider_customer_id=$1 AND meter_number=$2${scope}
       ORDER BY created_at DESC, id DESC LIMIT 100`, values);
        return result.rows.map(toPurchase);
    }
    async create(id, sessionId, account, amountKobo) {
        if (this.live) {
            const result = await this.pool.query(`INSERT INTO prepaid_live_purchases
          (id, session_id, provider_customer_id, customer_name, meter_number, amount_kobo, tariff_kobo_per_kwh, approval_reference)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING *`, [id, sessionId, account.providerCustomerId, account.customerName, account.meterNumber, amountKobo,
                account.tariffKoboPerKwh, this.live.reference]);
            const row = result.rows[0] ?? (await this.pool.query(`SELECT * FROM prepaid_live_purchases WHERE provider_customer_id=$1 AND meter_number=$2
         AND approval_reference=$3 AND amount_kobo=$4`, [account.providerCustomerId, account.meterNumber, this.live.reference, amountKobo])).rows[0];
            return row ? toPurchase(row) : null;
        }
        const result = await this.pool.query(`INSERT INTO prepaid_test_purchases
        (id, session_id, provider_customer_id, customer_name, meter_number, amount_kobo, tariff_kobo_per_kwh)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING RETURNING *`, [id, sessionId, account.providerCustomerId, account.customerName, account.meterNumber, amountKobo, account.tariffKoboPerKwh]);
        const row = result.rows[0] ?? (await this.pool.query(`SELECT * FROM prepaid_test_purchases
       WHERE id=$1 AND session_id=$2 AND provider_customer_id=$3 AND meter_number=$4 AND amount_kobo=$5`, [id, sessionId, account.providerCustomerId, account.meterNumber, amountKobo])).rows[0];
        return row ? toPurchase(row) : null;
    }
    async report(pilot, id, sessionId) {
        const scope = this.live ? 'approval_reference' : 'session_id';
        const result = await this.pool.query(`UPDATE ${this.table} SET reported_at=COALESCE(reported_at, NOW())
       WHERE id=$1 AND ${scope}=$2 AND provider_customer_id=$3 AND meter_number=$4 RETURNING *`, [id, this.live?.reference ?? sessionId, pilot.providerCustomerId, pilot.meterNumber]);
        return result.rows[0] ? toPurchase(result.rows[0]) : null;
    }
    async credit(pilot, id, amountKobo, bankReference, actor) {
        const result = await this.pool.query(`UPDATE prepaid_test_purchases
       SET credited_at=NOW(), bank_reference=$5, verified_by=$6, simulated_transaction_id='SIM-PAY-' || UPPER(id::text)
       WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3 AND amount_kobo=$4
         AND reported_at IS NOT NULL AND credited_at IS NULL RETURNING *`, [id, pilot.providerCustomerId, pilot.meterNumber, amountKobo, bankReference, actor]);
        const row = result.rows[0] ?? (await this.pool.query(`SELECT * FROM prepaid_test_purchases
       WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3 AND amount_kobo=$4
         AND bank_reference=$5 AND credited_at IS NOT NULL`, [id, pilot.providerCustomerId, pilot.meterNumber, amountKobo, bankReference])).rows[0];
        return row ? toPurchase(row) : null;
    }
    async findLive(pilot, id) {
        const { rows } = await this.pool.query('SELECT * FROM prepaid_live_purchases WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3', [id, pilot.providerCustomerId, pilot.meterNumber]);
        return rows[0] ? toPurchase(rows[0]) : null;
    }
    async claimLive(pilot, id, amountKobo, actor, startingBalance) {
        if (!this.live)
            return null;
        const { rows } = await this.pool.query(`UPDATE prepaid_live_purchases SET verified_at=NOW(), simulated_transfer_reference='SIM-BANK-' || UPPER(id::text),
         verified_by=$5, balance_before_ngn=$6
       WHERE id=$1 AND provider_customer_id=$2 AND meter_number=$3 AND amount_kobo=$4
         AND approval_reference=$7
         AND reported_at IS NOT NULL AND verified_at IS NULL RETURNING *`, [id, pilot.providerCustomerId, pilot.meterNumber, amountKobo, actor, startingBalance, this.live.reference]);
        return rows[0] ? toPurchase(rows[0]) : null;
    }
    async confirmLive(purchase, evidence) {
        await this.pool.query(`UPDATE prepaid_live_purchases
       SET credited_at=NOW(), provider_transaction_id=$2, provider_posted_at=$3, balance_after_ngn=$4, review_reason=NULL
       WHERE id=$1 AND verified_at IS NOT NULL AND credited_at IS NULL`, [purchase.id, evidence.id, evidence.postedAt, evidence.balanceNgn]);
    }
    async reviewLive(id, reason) {
        await this.pool.query('UPDATE prepaid_live_purchases SET review_reason=$2 WHERE id=$1 AND verified_at IS NOT NULL AND credited_at IS NULL', [id, reason]);
    }
}
exports.PgPrepaidTestRepository = PgPrepaidTestRepository;
