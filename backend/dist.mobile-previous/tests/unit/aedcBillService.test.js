"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const inMemoryAedcBillRepository_js_1 = require("../../src/repositories/inMemoryAedcBillRepository.js");
const aedcOcr_js_1 = require("../../src/services/aedcOcr.js");
const aedcInput_js_1 = require("../../src/services/aedcInput.js");
const aedcBillService_js_1 = require("../../src/services/aedcBillService.js");
const aedcBill_js_1 = require("../../src/types/aedcBill.js");
const novemberBill = {
    billNumber: '0000078',
    accountNumber: '722945450',
    meterNumber: '200400184918',
    billingPeriodStart: '2026-10-01',
    billingPeriodEnd: '2026-11-01',
    billingCycle: 'November 2026',
    dueDate: '2026-11-18',
    previousActualReadingKwh: 140981,
    latestActualReadingKwh: 151214,
    multiplier: 1,
    billedUnitsKwh: 10233,
    tariffNgnPerKwh: 209.5,
    vatRatePercent: 7.5,
    energyChargeNgn: 2143813.5,
    vatAmountNgn: 160786.01,
    currentBillNgn: 2304599.51,
    paymentNgn: 1969771,
    netArrearsNgn: -0.34,
    totalAmountDueNgn: 2304599.17,
    sourceReference: 'AEDC November 2026 physical bill',
    notes: ''
};
(0, vitest_1.describe)('AedcBillService', () => {
    (0, vitest_1.it)('preserves the source bill and matches all five arithmetic checks', async () => {
        const service = new aedcBillService_js_1.AedcBillService(new inMemoryAedcBillRepository_js_1.InMemoryAedcBillRepository());
        const bill = await service.record(novemberBill, 'management:test');
        (0, vitest_1.expect)(bill.tariffNgnPerKwh).toBe(209.5);
        (0, vitest_1.expect)(bill.paymentNgn).toBe(1969771);
        (0, vitest_1.expect)(bill.validation.status).toBe('matched');
        (0, vitest_1.expect)(bill.validation.checks).toHaveLength(5);
        (0, vitest_1.expect)(bill.validation.checks.every((check) => check.matched)).toBe(true);
    });
    (0, vitest_1.it)('flags a source value variance without rewriting the recorded value', async () => {
        const service = new aedcBillService_js_1.AedcBillService(new inMemoryAedcBillRepository_js_1.InMemoryAedcBillRepository());
        const bill = await service.record({ ...novemberBill, totalAmountDueNgn: 2304600 }, 'management:test');
        (0, vitest_1.expect)(bill.totalAmountDueNgn).toBe(2304600);
        (0, vitest_1.expect)(bill.validation.status).toBe('review_required');
        (0, vitest_1.expect)(bill.validation.checks.find((check) => check.key === 'amount_due')).toMatchObject({
            matched: false,
            variance: 0.83
        });
    });
    (0, vitest_1.it)('prevents the same account and bill number from being recorded twice', async () => {
        const service = new aedcBillService_js_1.AedcBillService(new inMemoryAedcBillRepository_js_1.InMemoryAedcBillRepository());
        await service.record(novemberBill, 'management:test');
        await (0, vitest_1.expect)(service.record(novemberBill, 'management:test')).rejects.toBeInstanceOf(aedcBill_js_1.AedcBillConflictError);
    });
});
(0, vitest_1.describe)('AEDC invoice review', () => {
    (0, vitest_1.it)('keeps the credit, invoice and printed payment history distinct', () => {
        const parsed = (0, aedcOcr_js_1.parseInvoice)('Electricity Bill Number 0000078\nBilling Range 01/10/2026 - 01/11/2026\nBilling Cycle November 2026\n' +
            'Due Date 18/11/2026\nCurrent Bill N2,304,599.51\nPayment N1,969,771.00\nNet Arrears N-0.34\nTotal Amount Due N2,304,599.17', '200400184918 722945450', '151214.0 140981.0 1.0 10233.0\nElectricity bill 10233.0 kWh 209.50 N2,143,813.50\nVAT 7.5% of Electricity bill 0.075 N160,786.01', '4/11/2026 N2,304,599.51 23/10/2026 N1,969,771.00');
        const invoice = aedcInput_js_1.billInput.parse({ ...parsed.bill, sourceReference: novemberBill.sourceReference, history: parsed.history });
        (0, vitest_1.expect)(invoice).toMatchObject(novemberBill);
        (0, vitest_1.expect)(invoice.history).toEqual([
            { kind: 'bill', date: '2026-11-04', amountKobo: 230459951 },
            { kind: 'payment', date: '2026-10-23', amountKobo: 196977100 }
        ]);
    });
    (0, vitest_1.it)('requires review of missing amounts instead of saving them as zero', () => {
        (0, vitest_1.expect)(aedcInput_js_1.billInput.safeParse({ ...novemberBill, totalAmountDueNgn: null }).success).toBe(false);
        (0, vitest_1.expect)(aedcInput_js_1.billInput.safeParse({ ...novemberBill, paymentNgn: '' }).success).toBe(false);
        (0, vitest_1.expect)(aedcInput_js_1.billInput.safeParse({ ...novemberBill, paymentNgn: 0 }).success).toBe(true);
    });
});
