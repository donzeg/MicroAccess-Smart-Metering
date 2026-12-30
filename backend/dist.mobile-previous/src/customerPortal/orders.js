"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomerVendingQueue = exports.orderReference = exports.customerFacingText = exports.orderView = exports.rateFor = void 0;
exports.customerOrderView = customerOrderView;
const rateFor = (detail, meter) => {
    if (detail.dataSource.status !== 'live' || detail.providerId !== meter.provider_customer_id ||
        detail.assignedMeterNumber !== meter.meter_number || detail.controlType !== 'AUTOC' ||
        !detail.energyPrice || !Number.isFinite(detail.energyPrice) || detail.energyPrice <= 0)
        return null;
    return Math.round(detail.energyPrice * 100) || null;
};
exports.rateFor = rateFor;
const orderFields = (order) => ({
    id: order.id, reference: order.reference, digitalNumber: order.digital_number,
    customerName: order.customer_name, amountKobo: order.amount_kobo, tariffKobo: order.tariff_kobo,
    state: order.status, method: order.payment_method, payUrl: order.pay_url, paidAt: order.paid_at,
    paymentReportedAt: order.payment_reported_at, transferReference: order.transfer_reference,
    creditedAt: order.credited_at,
    balanceAfter: order.balance_after_ngn, createdAt: order.created_at, instruction: order.customer_instruction
});
const orderView = (order) => ({
    ...orderFields(order), providerTransactionId: order.provider_transaction_id
});
exports.orderView = orderView;
const customerFacingText = (value) => value.replace(/\b(?:steama|stema)[\s-]*co\b/gi, 'MicroAccess');
exports.customerFacingText = customerFacingText;
function customerOrderView(order) {
    const purchase = orderFields(order);
    return {
        ...purchase,
        customerName: (0, exports.customerFacingText)(purchase.customerName),
        instruction: purchase.instruction ? (0, exports.customerFacingText)(purchase.instruction) : null
    };
}
exports.orderReference = /^MSM-PAY-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
class CustomerVendingQueue {
    pool;
    gateway;
    vending;
    constructor(pool, gateway, vending) {
        this.pool = pool;
        this.gateway = gateway;
        this.vending = vending;
    }
    async wake(reference) {
        await this.pool.query(`UPDATE msm_customer_orders SET check_at = NOW()
      WHERE reference=$1 AND payment_method='paystack' AND status IN ('awaiting_payment','payment_closed')`, [reference]);
    }
    async recheck(id) {
        await this.pool.query(`UPDATE msm_customer_orders SET check_at=NOW()
      WHERE id=$1 AND (status IN ('paid','credit_review') OR
        ($2 AND payment_method='paystack' AND status IN ('awaiting_payment','payment_closed')))`, [id, !!this.gateway]);
    }
    async process() {
        const claim = await this.pool.query(`UPDATE msm_customer_orders SET check_at=NOW() + INTERVAL '3 minutes'
      WHERE id IN (SELECT id FROM msm_customer_orders WHERE check_at <= NOW()
        AND (status IN ('paid','posting','credit_review') OR
          ($1 AND payment_method='paystack' AND status IN ('awaiting_payment','payment_closed')))
        ORDER BY check_at FOR UPDATE SKIP LOCKED LIMIT 8)
      RETURNING *`, [!!this.gateway]);
        const results = await Promise.allSettled(claim.rows.map((order) => this.advance(order)));
        return results.filter((result) => result.status === 'rejected').length;
    }
    async advance(order) {
        if (order.status === 'posting' || order.status === 'credit_review') {
            await this.reconcile(order);
            return;
        }
        if (order.status === 'awaiting_payment' || order.status === 'payment_closed') {
            if (!this.gateway || order.payment_method !== 'paystack')
                return;
            const payment = await this.gateway.verify(order.reference);
            if (payment?.status !== 'success') {
                if (order.status === 'payment_closed' || payment?.status === 'failed' || payment?.status === 'abandoned' ||
                    Date.now() - order.created_at.getTime() > 24 * 60 * 60 * 1000) {
                    await this.pool.query(`UPDATE msm_customer_orders SET status='payment_closed', check_at='infinity'
            WHERE id=$1 AND status IN ('awaiting_payment','payment_closed')`, [order.id]);
                }
                return;
            }
            if (payment.reference !== order.reference || payment.amount !== order.amount_kobo ||
                payment.currency !== 'NGN' || payment.domain !== 'live' || payment.channel !== 'bank_transfer' || !payment.paid_at) {
                await this.pool.query(`UPDATE msm_customer_orders SET status='payment_review', review_reason='payment_details_mismatch'
          WHERE id=$1 AND status IN ('awaiting_payment','payment_closed')`, [order.id]);
                return;
            }
            const paid = await this.pool.query(`UPDATE msm_customer_orders
        SET status='paid', paystack_id=$2, paid_at=$3, check_at=NOW() + INTERVAL '3 minutes'
        WHERE id=$1 AND status IN ('awaiting_payment','payment_closed') RETURNING *`, [order.id, payment.id, payment.paid_at]);
            if (!paid.rows[0])
                return;
            order = paid.rows[0];
        }
        const account = await this.vending.account(order.provider_customer_id);
        if (!(0, exports.rateFor)(account, order) || !Number.isFinite(account.accountBalance))
            return;
        const claim = await this.pool.query(`UPDATE msm_customer_orders SET status='posting', check_at=NOW() + INTERVAL '3 minutes'
      WHERE id=$1 AND status='paid' AND EXISTS (SELECT 1 FROM msm_customer_meters m
        WHERE m.digital_number=msm_customer_orders.digital_number AND m.active
          AND m.email=msm_customer_orders.email AND m.occupancy_from<=NOW()
          AND m.meter_number=msm_customer_orders.meter_number
          AND m.provider_customer_id=msm_customer_orders.provider_customer_id)`, [order.id]);
        if (!claim.rowCount)
            return;
        if (account.transactions.some((transaction) => transaction.reference === order.reference)) {
            await this.reconcile(order);
            return;
        }
        try {
            await this.vending.credit(order.provider_customer_id, order.amount_kobo, order.reference);
        }
        catch {
            // The provider may have committed before returning an error. All subsequent attempts read the ledger.
        }
        await this.reconcile(order);
    }
    async reconcile(order) {
        const account = await this.vending.account(order.provider_customer_id);
        if (account.dataSource.status !== 'live' || account.providerId !== order.provider_customer_id)
            return;
        const matches = account.transactions.filter((entry) => entry.reference === order.reference);
        const row = matches[0];
        if (matches.length === 1 && row.category === 'PAY' && row.providerId && Number.isFinite(Date.parse(row.timestamp)) &&
            row.accountBalance !== null && Number.isFinite(row.accountBalance) && Math.round(row.amount * 100) === order.amount_kobo &&
            (!row.customerId || row.customerId === order.provider_customer_id)) {
            await this.pool.query(`UPDATE msm_customer_orders SET status='credited', provider_transaction_id=$2,
        credited_at=$3, balance_after_ngn=$4, review_reason=NULL
        WHERE id=$1 AND status IN ('posting','credit_review')`, [order.id, row.providerId, row.timestamp, row.accountBalance]);
            return;
        }
        await this.pool.query(`UPDATE msm_customer_orders SET status='credit_review', review_reason=$2,
      check_at=NOW() + CASE WHEN paid_at < NOW()-INTERVAL '1 day' THEN INTERVAL '2 hours' ELSE INTERVAL '5 minutes' END
      WHERE id=$1 AND status IN ('posting','credit_review')`, [order.id, matches.length > 0 ? 'ledger_details_mismatch' : 'awaiting_provider_ledger']);
    }
}
exports.CustomerVendingQueue = CustomerVendingQueue;
