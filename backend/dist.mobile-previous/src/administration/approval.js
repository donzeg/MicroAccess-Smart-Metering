"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uniqueViolation = exports.financialChanges = void 0;
exports.openChange = openChange;
exports.markTransferPaid = markTransferPaid;
exports.transact = transact;
const settings_js_1 = require("./settings.js");
exports.financialChanges = ['transfer', 'bank_refund', 'meter_reversal'];
async function openChange(db, kind, target, site, payload, reason, actor) {
    const result = await db.query(`INSERT INTO msm_admin_changes(kind,target,site_name,payload,reason,requested_by)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(kind,target) WHERE state='pending' DO NOTHING RETURNING id`, [kind, target, site, payload, reason, actor]);
    if (result.rows[0])
        await (0, settings_js_1.audit)(db, actor, kind + '.requested', target, { reason, changeId: result.rows[0].id }, site);
    return result.rows[0]?.id ?? null;
}
async function markTransferPaid(db, id, amount, reference, reviewer, approver, site, changeId) {
    const result = await db.query(`UPDATE msm_customer_orders SET status='paid', paid_at=NOW(),payment_verified_by=$4,check_at=NOW()
    WHERE id=$1 AND amount_kobo=$2 AND transfer_reference=$3 AND payment_method='manual_transfer'
      AND status='payment_reported' AND paid_at IS NULL`, [id, amount, reference, reviewer]);
    if (result.rowCount)
        await (0, settings_js_1.audit)(db, approver, 'transfer.approved', id, { reviewer, amountKobo: amount, reference, changeId }, site);
    return Boolean(result.rowCount);
}
async function transact(pool, run) {
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        const result = await run(db);
        await db.query('COMMIT');
        return result;
    }
    catch (error) {
        await db.query('ROLLBACK');
        throw error;
    }
    finally {
        db.release();
    }
}
const uniqueViolation = (error) => error?.code === '23505';
exports.uniqueViolation = uniqueViolation;
