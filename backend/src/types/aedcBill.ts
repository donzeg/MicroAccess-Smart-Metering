export interface BillHistory {
  date: string;
  kind: 'bill' | 'payment';
  amountKobo: number;
}

export interface AedcBillInput {
  documentId?: string;
  correction?: {id:string;updatedAt:string;reason:string};
  history?: BillHistory[];
  billNumber: string;
  accountNumber: string;
  meterNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  billingCycle: string;
  dueDate: string | null;
  previousActualReadingKwh: number;
  latestActualReadingKwh: number;
  multiplier: number;
  billedUnitsKwh: number;
  tariffNgnPerKwh: number;
  vatRatePercent: number;
  energyChargeNgn: number;
  vatAmountNgn: number;
  currentBillNgn: number;
  paymentNgn: number;
  netArrearsNgn: number;
  totalAmountDueNgn: number;
  sourceReference: string;
  notes: string;
}

export interface AedcBillRecord extends AedcBillInput {
  id: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AedcBillCheck {
  key: 'meter_units' | 'energy_charge' | 'vat' | 'current_bill' | 'amount_due';
  label: string;
  expected: number;
  recorded: number;
  variance: number;
  unit: 'kWh' | 'NGN';
  matched: boolean;
}

export interface AssessedAedcBill extends AedcBillRecord {
  validation: {
    status: 'matched' | 'review_required';
    checkedAt: string;
    checks: AedcBillCheck[];
  };
}

export interface AedcBillRepository {
  create: (record: AedcBillRecord) => Promise<AedcBillRecord>;
  list: (limit: number, id?: string) => Promise<AedcBillRecord[]>;
  latest: () => Promise<AedcBillRecord | null>;
}

export class AedcBillConflictError extends Error {
  constructor() {
    super('aedc_bill_already_recorded');
    this.name = 'AedcBillConflictError';
  }
}
