import type { Pool } from 'pg';

import type { AedcBillRecord, AedcBillRepository } from '../types/aedcBill.js';
import { AedcBillConflictError } from '../types/aedcBill.js';

interface AedcBillRow {
  id: string;
  bill_number: string;
  account_number: string;
  meter_number: string;
  billing_period_start: string | Date;
  billing_period_end: string | Date;
  billing_cycle: string;
  due_date: string | Date | null;
  previous_actual_reading_kwh: string;
  latest_actual_reading_kwh: string;
  multiplier: string;
  billed_units_kwh: string;
  tariff_ngn_per_kwh: string;
  vat_rate_percent: string;
  energy_charge_ngn: string;
  vat_amount_ngn: string;
  current_bill_ngn: string;
  payment_ngn: string;
  net_arrears_ngn: string;
  total_amount_due_ngn: string;
  source_reference: string;
  notes: string;
  recorded_by: string;
  created_at: Date;
  updated_at: Date;
}

const dateOnly = (value: string | Date): string =>
  typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10);

const fromRow = (row: AedcBillRow): AedcBillRecord => ({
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

export class PgAedcBillRepository implements AedcBillRepository {
  constructor(private readonly pool: Pool) {}

  async create(record: AedcBillRecord): Promise<AedcBillRecord> {
    try {
      const result = await this.pool.query<AedcBillRow>(
        `INSERT INTO aedc_bills (${columns})
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
         RETURNING ${columns}`,
        [
          record.id, record.billNumber, record.accountNumber, record.meterNumber,
          record.billingPeriodStart, record.billingPeriodEnd, record.billingCycle, record.dueDate,
          record.previousActualReadingKwh, record.latestActualReadingKwh, record.multiplier,
          record.billedUnitsKwh, record.tariffNgnPerKwh, record.vatRatePercent,
          record.energyChargeNgn, record.vatAmountNgn, record.currentBillNgn, record.paymentNgn,
          record.netArrearsNgn, record.totalAmountDueNgn, record.sourceReference, record.notes,
          record.recordedBy, record.createdAt, record.updatedAt
        ]
      );
      return fromRow(result.rows[0]);
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new AedcBillConflictError();
      }
      throw error;
    }
  }

  async list(limit: number): Promise<AedcBillRecord[]> {
    const result = await this.pool.query<AedcBillRow>(
      `SELECT ${columns} FROM aedc_bills
       ORDER BY billing_period_end DESC, created_at DESC LIMIT $1`,
      [limit]
    );
    return result.rows.map(fromRow);
  }

  async latest(): Promise<AedcBillRecord | null> {
    return (await this.list(1))[0] ?? null;
  }
}
