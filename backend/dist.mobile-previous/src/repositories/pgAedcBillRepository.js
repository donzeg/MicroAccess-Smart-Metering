"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PgAedcBillRepository = void 0;
const settings_js_1 = require("../administration/settings.js");
const approval_js_1 = require("../administration/approval.js");
const financeRecords_js_1 = require("../services/financeRecords.js");
const aedcBill_js_1 = require("../types/aedcBill.js");
const dateOnly = (value) => typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10);
const fromRow = (row) => ({
    id: row.id,
    billNumber: row.bill_number,
    accountNumber: row.account_number,
    meterNumber: row.meter_number,
    billingPeriodStart: dateOnly(row.billing_period_start),
    billingPeriodEnd: dateOnly(row.billing_period_end),
    billingCycle: row.billing_cycle,
    dueDate: row.due_date ? dateOnly(row.due_date) : null,
    previousActualReadingKwh: Number(row.previous_actual_reading_kwh),
    latestActualReadingKwh: Number(row.latest_actual_reading_kwh),
    multiplier: Number(row.multiplier),
    billedUnitsKwh: Number(row.billed_units_kwh),
    tariffNgnPerKwh: Number(row.tariff_ngn_per_kwh),
    vatRatePercent: Number(row.vat_rate_percent),
    energyChargeNgn: Number(row.energy_charge_ngn),
    vatAmountNgn: Number(row.vat_amount_ngn),
    currentBillNgn: Number(row.current_bill_ngn),
    paymentNgn: Number(row.payment_ngn),
    netArrearsNgn: Number(row.net_arrears_ngn),
    totalAmountDueNgn: Number(row.total_amount_due_ngn),
    sourceReference: row.source_reference,
    notes: row.notes,
    recordedBy: row.recorded_by,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString()
});
const columns = `id, bill_number, account_number, meter_number, billing_period_start, billing_period_end,
  billing_cycle, due_date, previous_actual_reading_kwh, latest_actual_reading_kwh, multiplier,
  billed_units_kwh, tariff_ngn_per_kwh, vat_rate_percent, energy_charge_ngn, vat_amount_ngn,
  current_bill_ngn, payment_ngn, net_arrears_ngn, total_amount_due_ngn, source_reference,
  notes, recorded_by, created_at, updated_at`;
class PgAedcBillRepository {
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    async create(record) {
        try {
            return await (0, approval_js_1.transact)(this.pool, async (db) => {
                await (0, financeRecords_js_1.lockFinance)(db, record.billingPeriodEnd);
                const values = [
                    record.id, record.billNumber, record.accountNumber, record.meterNumber,
                    record.billingPeriodStart, record.billingPeriodEnd, record.billingCycle, record.dueDate,
                    record.previousActualReadingKwh, record.latestActualReadingKwh, record.multiplier,
                    record.billedUnitsKwh, record.tariffNgnPerKwh, record.vatRatePercent,
                    record.energyChargeNgn, record.vatAmountNgn, record.currentBillNgn, record.paymentNgn,
                    record.netArrearsNgn, record.totalAmountDueNgn, record.sourceReference, record.notes,
                    record.recordedBy, record.createdAt, record.updatedAt
                ];
                if (record.correction) {
                    const { id, updatedAt, reason } = record.correction;
                    const before = (await db.query(`SELECT ${columns} FROM aedc_bills WHERE id=$1 FOR UPDATE`, [id])).rows[0];
                    if (!before || before.updated_at.toISOString() !== updatedAt)
                        throw new financeRecords_js_1.FinanceError('The invoice changed. Reload it before correcting it.');
                    await (0, financeRecords_js_1.lockFinance)(db, dateOnly(before.billing_period_end));
                    if (record.accountNumber !== before.account_number || record.documentId || record.history?.length) {
                        throw new financeRecords_js_1.FinanceError('Keep the original account and document when correcting an invoice.');
                    }
                    const allocated = await db.query(`SELECT 1 FROM aedc_allocations a JOIN aedc_payments p ON p.id=a.payment_id
            WHERE a.bill_id=$1 AND p.voided_at IS NULL`, [id]);
                    if (allocated.rowCount)
                        throw new financeRecords_js_1.FinanceError('Void the linked payments before correcting this bill.');
                    const result = await db.query(`UPDATE aedc_bills SET
            bill_number=$2,account_number=$3,meter_number=$4,billing_period_start=$5,billing_period_end=$6,billing_cycle=$7,due_date=$8,
            previous_actual_reading_kwh=$9,latest_actual_reading_kwh=$10,multiplier=$11,billed_units_kwh=$12,
            tariff_ngn_per_kwh=$13,vat_rate_percent=$14,energy_charge_ngn=$15,vat_amount_ngn=$16,current_bill_ngn=$17,
            payment_ngn=$18,net_arrears_ngn=$19,total_amount_due_ngn=$20,source_reference=$21,notes=$22,updated_at=$23
            WHERE id=$1 RETURNING ${columns}`, [id, ...values.slice(1, 22), record.updatedAt]);
                    const after = fromRow(result.rows[0]);
                    await (0, settings_js_1.audit)(db, record.recordedBy, 'aedc.corrected', id, { reason, before: fromRow(before), after });
                    return after;
                }
                const result = await db.query(`INSERT INTO aedc_bills (${columns})
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
           RETURNING ${columns}`, values);
                await (0, financeRecords_js_1.saveBillDetails)(db, record);
                return fromRow(result.rows[0]);
            });
        }
        catch (error) {
            if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
                throw new aedcBill_js_1.AedcBillConflictError();
            }
            throw error;
        }
    }
    async list(limit, id) {
        const result = await this.pool.query(`SELECT ${columns} FROM aedc_bills
       WHERE ($2::uuid IS NULL OR id=$2)
       ORDER BY billing_period_end DESC, created_at DESC LIMIT $1`, [limit, id ?? null]);
        return result.rows.map(fromRow);
    }
    async latest() {
        return (await this.list(1))[0] ?? null;
    }
}
exports.PgAedcBillRepository = PgAedcBillRepository;
