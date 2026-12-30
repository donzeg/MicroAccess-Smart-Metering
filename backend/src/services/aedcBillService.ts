import { randomUUID } from 'node:crypto';

import type {
  AedcBillCheck,
  AedcBillInput,
  AedcBillRecord,
  AedcBillRepository,
  AssessedAedcBill
} from '../types/aedcBill.js';

const round = (value: number, decimalPlaces: number): number => {
  const factor = 10 ** decimalPlaces;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

const check = (
  key: AedcBillCheck['key'],
  label: string,
  expected: number,
  recorded: number,
  unit: AedcBillCheck['unit']
): AedcBillCheck => {
  const decimalPlaces = unit === 'NGN' ? 2 : 3;
  const variance = round(recorded - expected, decimalPlaces);
  const tolerance = unit === 'NGN' ? 0.01 : 0.001;
  return {
    key,
    label,
    expected: round(expected, decimalPlaces),
    recorded: round(recorded, decimalPlaces),
    variance,
    unit,
    matched: Math.abs(variance) <= tolerance
  };
};

export const assessAedcBill = (record: AedcBillRecord, checkedAt = new Date().toISOString()): AssessedAedcBill => {
  const calculatedUnits = (record.latestActualReadingKwh - record.previousActualReadingKwh) * record.multiplier;
  const calculatedEnergyCharge = record.billedUnitsKwh * record.tariffNgnPerKwh;
  const calculatedVat = record.energyChargeNgn * (record.vatRatePercent / 100);
  const calculatedCurrentBill = record.energyChargeNgn + record.vatAmountNgn;
  const calculatedAmountDue = record.currentBillNgn + record.netArrearsNgn;
  const checks: AedcBillCheck[] = [
    check('meter_units', 'Meter readings to billed units', calculatedUnits, record.billedUnitsKwh, 'kWh'),
    check('energy_charge', 'Billed units at stated tariff', calculatedEnergyCharge, record.energyChargeNgn, 'NGN'),
    check('vat', 'VAT on energy charge', calculatedVat, record.vatAmountNgn, 'NGN'),
    check('current_bill', 'Energy charge plus VAT', calculatedCurrentBill, record.currentBillNgn, 'NGN'),
    check('amount_due', 'Current bill plus net arrears', calculatedAmountDue, record.totalAmountDueNgn, 'NGN')
  ];

  return {
    ...record,
    validation: {
      status: checks.every((item) => item.matched) ? 'matched' : 'review_required',
      checkedAt,
      checks
    }
  };
};

export class AedcBillService {
  constructor(private readonly repository: AedcBillRepository) {}

  async record(input: AedcBillInput, actorReference: string): Promise<AssessedAedcBill> {
    const now = new Date().toISOString();
    const record = await this.repository.create({
      id: randomUUID(),
      ...input,
      recordedBy: actorReference,
      createdAt: now,
      updatedAt: now
    });
    return assessAedcBill(record, now);
  }

  async list(limit = 24, id?: string): Promise<AssessedAedcBill[]> {
    const checkedAt = new Date().toISOString();
    return (await this.repository.list(limit, id)).map((record) => assessAedcBill(record, checkedAt));
  }

  async latest(): Promise<AssessedAedcBill | null> {
    const record = await this.repository.latest();
    return record ? assessAedcBill(record) : null;
  }
}
