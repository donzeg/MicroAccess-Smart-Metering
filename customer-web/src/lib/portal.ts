export const purchaseStates = {
  awaiting_payment: 'Awaiting payment',
  payment_reported: 'Payment reported',
  payment_closed: 'Payment closed',
  payment_review: 'Payment needs review',
  paid: 'Payment confirmed · Credit pending',
  posting: 'Payment confirmed · Credit pending',
  credit_review: 'Payment confirmed · Credit under review',
  credited: 'Credit applied',
  refund_hold: 'Refund under review'
} as const;

export const historyStatuses = {
  awaiting_payment: 'Awaiting payment', payment_reported: 'Payment reported', payment_review: 'Payment needs review',
  confirmed: 'Payment confirmed · Credit pending', credit_review: 'Payment confirmed · Credit under review',
  credited: 'Credit applied', payment_closed: 'Payment closed', refund_hold: 'Refund under review'
};

export const awaitingCustomer = (order: Order) => order.state === 'awaiting_payment' || order.transferCorrection === true;
export const pendingPurchase = (order: Order) => !['credited', 'payment_closed', 'refund_hold'].includes(order.state);

export const timestamp = (value: string) => new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short'
}).format(new Date(value)) + ' WAT';

export interface Meter {
  digitalNumber: string;
  customerName: string;
}

export interface Order extends Meter {
  id: string;
  reference: string;
  amountKobo: number;
  tariffKobo: number;
  state: keyof typeof purchaseStates;
  method: 'manual_transfer' | 'paystack';
  bankAccount?: { bankName: string; accountName: string; accountNumber: string } | null;
  payUrl: string | null;
  instruction: string | null;
  transferCorrection?: boolean;
  refund?: { bank_returned_at: string | null; reversed_at: string | null } | null;
  paidAt: string | null;
  creditedAt: string | null;
  paymentReportedAt: string | null;
  transferReference: string | null;
  balanceAfter: string | null;
  createdAt: string;
}

export const naira = (kobo: number) => new Intl.NumberFormat('en-NG', {
  style: 'currency', currency: 'NGN'
}).format(kobo / 100);

export const units = (kobo: number, tariffKobo: number) =>
  new Intl.NumberFormat('en-NG', { maximumFractionDigits: 2 }).format(kobo / tariffKobo);

export interface AssignedMeter extends Meter {
  active: boolean;
  meterEnding?: string;
  lowBalanceKobo?: number | null;
  occupancyFrom: string;
  occupancyTo: string | null;
}

export function meterLabel(meters: AssignedMeter[], digitalNumber: string) {
  const meter = meters.find(item => item.digitalNumber === digitalNumber);
  if (!meter?.meterEnding) return digitalNumber;
  const suffix = '•••• ' + meter.meterEnding;
  return meters.some(item => item.digitalNumber !== digitalNumber && item.meterEnding === meter.meterEnding)
    ? suffix + ' · ' + digitalNumber
    : suffix;
}

export interface Activity {
  range?: { from: string; to: string };
  balance: { amount: number | null; units: number | null; unitsSource: string; tariff: number | null; retrievedAt: string; sourceAvailable: boolean } | null;
  latestReading: string | null;
  thresholdKobo: number | null;
  lastTopUp: { timestamp: string; amount: number } | null;
  statementStatus: 'available' | 'last_available' | 'unavailable';
  coverage: { from: string | null; to: string | null; readingCount: number } | null;
  usage: { period: string; kwh: number | null; readings: number; partial: boolean }[];
  statement: { timestamp: string; description: string; amount: number; accountBalance: number | null; purchaseReference: string | null }[];
  orders: Order[];
}

export interface MeterOverview {
  digitalNumber: string;
  balance: Activity['balance'];
  openOrder: Order | null;
  announcements: { title: string; message: string; publishedAt: string; caseId: string | null }[];
  lastPurchase: Order | null;
}

export interface PurchaseHistory {
  orders: Order[];
  page: number;
  hasMore: boolean;
}

export interface PurchaseFilters {
  meter: string;
  status: string;
  reference: string;
  from: string;
  to: string;
}

export const reportViews = [
  { key: 'usage', label: 'Usage reports' },
  { key: 'statements', label: 'Statements' },
  { key: 'receipts', label: 'Receipts' }
] as const;
export type ReportView = typeof reportViews[number]['key'];

export interface ReceiptList {
  range: { from: string; to: string };
  orders: Order[];
}

export interface Inbox {
  preferences: { optional_email: boolean; monthly_summary: boolean };
  notices: { id: string; title: string; message: string; href: string | null; read_at: string | null; created_at: string }[];
}
export interface SupportCase {
  id: string; digital_number: string; order_id: string | null; subject: string;
  status: 'open' | 'waiting_customer' | 'resolved'; updated_at: string;
}
export interface SupportMessage {
  id: string; from_staff: boolean; file_type: string | null; message: string; created_at: string;
}
export const caseStatus = { open: 'Open', waiting_customer: 'Waiting for your reply', resolved: 'Resolved' } as const;
