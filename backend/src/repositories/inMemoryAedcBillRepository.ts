import type { AedcBillRecord, AedcBillRepository } from '../types/aedcBill.js';
import { AedcBillConflictError } from '../types/aedcBill.js';

const clone = (record: AedcBillRecord): AedcBillRecord => ({ ...record });

export class InMemoryAedcBillRepository implements AedcBillRepository {
  private readonly records: AedcBillRecord[] = [];

  async create(record: AedcBillRecord): Promise<AedcBillRecord> {
    if (this.records.some(
      (existing) => existing.accountNumber === record.accountNumber && existing.billNumber === record.billNumber
    )) {
      throw new AedcBillConflictError();
    }
    this.records.push(clone(record));
    return clone(record);
  }

  async list(limit: number, id?: string): Promise<AedcBillRecord[]> {
    return this.records
      .filter(record => !id || record.id === id)
      .sort((left, right) => right.billingPeriodEnd.localeCompare(left.billingPeriodEnd))
      .slice(0, limit)
      .map(clone);
  }

  async latest(): Promise<AedcBillRecord | null> {
    return (await this.list(1))[0] ?? null;
  }
}
