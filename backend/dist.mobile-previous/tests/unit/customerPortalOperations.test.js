"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const finance_js_1 = require("../../src/customerPortal/finance.js");
const meterViews_js_1 = require("../../src/customerPortal/meterViews.js");
const orders_js_1 = require("../../src/customerPortal/orders.js");
(0, vitest_1.describe)('customer portal banking and usage boundaries', () => {
    (0, vitest_1.it)('normalizes references, retains quoted names and rejects conflicting duplicate deposits', () => {
        const header = 'Date,Reference,Amount,Sender\n';
        const row = '2026-12-04,NIP-123456,2000.50,"Tenant, Ltd"';
        (0, vitest_1.expect)((0, finance_js_1.parseBankCredits)(header + row + '\n' + row)).toEqual([
            { date: '2026-12-04', reference: 'NIP123456', amountKobo: 200050, sender: 'Tenant, Ltd' }
        ]);
        (0, vitest_1.expect)(() => (0, finance_js_1.parseBankCredits)(header + row + '\n' + row.replace('2000.50', '2000.00'))).toThrow(/Conflicting deposits/);
        (0, vitest_1.expect)(() => (0, finance_js_1.parseBankCredits)(header + row.replace('2000.50', '-5'))).toThrow(/Invalid deposit/);
        (0, vitest_1.expect)((0, meterViews_js_1.csv)([['=1+1', -50]])).toBe('"\'=1+1","-50"\r\n');
    });
    (0, vitest_1.it)('distinguishes outgoing AEDC transfers from bank deposits', () => {
        const debit = 'Date,Reference,Amount,Beneficiary\n2026-11-18,AEDC-123456,2304599.17,AEDC';
        (0, vitest_1.expect)((0, finance_js_1.parseBankCredits)(debit, true)).toEqual([
            { date: '2026-11-18', reference: 'AEDC123456', amountKobo: 230459917, sender: 'AEDC' }
        ]);
        (0, vitest_1.expect)(() => (0, finance_js_1.parseBankCredits)(debit)).toThrow(/Sender/);
        (0, vitest_1.expect)(() => (0, finance_js_1.parseBankCredits)(debit.replace('2304599.17', '-2304599.17'), true)).toThrow(/Invalid debit/);
    });
    (0, vitest_1.it)('retains the vendor reference for staff and uses MicroAccess wording in customer purchases', () => {
        const order = {
            customer_name: 'Meter at MicroAccess', provider_transaction_id: 'vendor-reference-0001',
            customer_instruction: 'Steama-Co is checking the credit.'
        };
        (0, vitest_1.expect)((0, orders_js_1.orderView)(order).providerTransactionId).toBe('vendor-reference-0001');
        (0, vitest_1.expect)((0, orders_js_1.customerOrderView)(order)).not.toHaveProperty('providerTransactionId');
        (0, vitest_1.expect)((0, orders_js_1.customerOrderView)(order).instruction).toBe('MicroAccess is checking the credit.');
    });
    (0, vitest_1.it)('excludes intervals before move-in, after move-out and after stale readings', () => {
        const meter = {
            meter_number: '123456', provider_customer_id: '2',
            occupancy_from: new Date('2026-11-21T10:00:00Z'), occupancy_to: new Date('2026-11-21T15:00:00Z')
        };
        const readings = ['09:30', '10:00', '10:30', '14:00', '15:00'].map(time => ({
            timestamp: '2026-11-21T' + time + ':00.000Z', meterNumber: '123456', customerId: '2', usageKwh: 1.5, anomalous: false
        }));
        const result = (0, meterViews_js_1.usageWithin)({ readings }, meter, Date.parse('2026-11-20'), Date.parse('2026-11-23'), 'day');
        (0, vitest_1.expect)(result).toEqual([{ period: '2026-11-21', kwh: 1.5, readings: 3, partial: true }]);
    });
});
