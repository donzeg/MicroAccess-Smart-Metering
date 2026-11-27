import { describe, expect, it } from 'vitest';

import { InMemoryAedcBillRepository } from '../../src/repositories/inMemoryAedcBillRepository.js';
import { AedcBillService } from '../../src/services/aedcBillService.js';
import { AedcBillConflictError, type AedcBillInput } from '../../src/types/aedcBill.js';

const novemberBill: AedcBillInput = {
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

describe('AedcBillService', () => {
  it('preserves the source bill and matches all five arithmetic checks', async () => {
    const service = new AedcBillService(new InMemoryAedcBillRepository());
    const bill = await service.record(novemberBill, 'management:test');

    expect(bill.tariffNgnPerKwh).toBe(209.5);
    expect(bill.paymentNgn).toBe(1969771);
    expect(bill.validation.status).toBe('matched');
    expect(bill.validation.checks).toHaveLength(5);
    expect(bill.validation.checks.every((check) => check.matched)).toBe(true);
  });

  it('flags a source value variance without rewriting the recorded value', async () => {
    const service = new AedcBillService(new InMemoryAedcBillRepository());
    const bill = await service.record({ ...novemberBill, totalAmountDueNgn: 2304600 }, 'management:test');

    expect(bill.totalAmountDueNgn).toBe(2304600);
    expect(bill.validation.status).toBe('review_required');
    expect(bill.validation.checks.find((check) => check.key === 'amount_due')).toMatchObject({
      matched: false,
      variance: 0.83
    });
  });

  it('prevents the same account and bill number from being recorded twice', async () => {
    const service = new AedcBillService(new InMemoryAedcBillRepository());
    await service.record(novemberBill, 'management:test');
    await expect(service.record(novemberBill, 'management:test')).rejects.toBeInstanceOf(AedcBillConflictError);
  });
});
