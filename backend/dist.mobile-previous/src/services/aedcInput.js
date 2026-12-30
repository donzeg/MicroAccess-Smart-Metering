"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.billInput = void 0;
const zod_1 = require("zod");
const dateOnly = zod_1.z.iso.date();
const text = (max) => zod_1.z.string().trim().min(1).max(max);
const amount = zod_1.z.number().finite().nonnegative();
const money = amount.max(1e12).multipleOf(0.01);
exports.billInput = zod_1.z.object({
    documentId: zod_1.z.uuid().optional(),
    correction: zod_1.z.object({ id: zod_1.z.uuid(), updatedAt: zod_1.z.iso.datetime(), reason: text(500) }).optional(),
    history: zod_1.z.array(zod_1.z.object({
        date: dateOnly, kind: zod_1.z.enum(['bill', 'payment']), amountKobo: zod_1.z.number().int().nonnegative().max(1e14)
    })).max(12).optional(),
    billNumber: text(80),
    accountNumber: text(80),
    meterNumber: text(80),
    billingPeriodStart: dateOnly,
    billingPeriodEnd: dateOnly,
    billingCycle: text(80),
    dueDate: zod_1.z.union([dateOnly, zod_1.z.literal(''), zod_1.z.null()]).optional().transform((value) => value || null),
    previousActualReadingKwh: amount,
    latestActualReadingKwh: amount,
    multiplier: zod_1.z.number().finite().positive(),
    billedUnitsKwh: amount,
    tariffNgnPerKwh: zod_1.z.number().finite().positive(),
    vatRatePercent: amount,
    energyChargeNgn: money,
    vatAmountNgn: money,
    currentBillNgn: money,
    paymentNgn: money,
    netArrearsNgn: zod_1.z.number().finite().max(1e12).min(-1e12).multipleOf(0.01),
    totalAmountDueNgn: zod_1.z.number().finite().max(1e12).min(-1e12).multipleOf(0.01),
    sourceReference: text(240),
    notes: zod_1.z.string().trim().max(1000).optional().default('')
}).superRefine((value, context) => {
    if (value.billingPeriodEnd < value.billingPeriodStart) {
        context.addIssue({ code: 'custom', path: ['billingPeriodEnd'], message: 'Billing period end must not precede the start.' });
    }
    if (value.latestActualReadingKwh < value.previousActualReadingKwh) {
        context.addIssue({ code: 'custom', path: ['latestActualReadingKwh'], message: 'Latest reading must not be below the previous reading.' });
    }
});
