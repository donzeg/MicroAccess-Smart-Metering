export type PurchaseState =
  | 'initiated'
  | 'payment_confirmed_credit_pending'
  | 'credited'
  | 'failed'
  | 'reconciled';

export interface PurchaseTransition {
  state: PurchaseState;
  at: string;
  correlationId: string;
  note: string;
}

export interface PurchaseRecord {
  id: string;
  customerId: string;
  amount: number;
  state: PurchaseState;
  idempotencyKey: string;
  providerReference: string | null;
  createdAt: string;
  updatedAt: string;
  transitions: PurchaseTransition[];
}

export interface PurchaseAuditLog {
  id: string;
  purchaseId: string;
  action: string;
  message: string;
  correlationId: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface PurchaseAuditLogQuery {
  purchaseId?: string;
  action?: string;
  correlationId?: string;
  fromCreatedAt?: string;
  toCreatedAt?: string;
  limit: number;
  offset: number;
}

export interface PurchaseListQuery {
  customerId?: string;
  states?: PurchaseState[];
  fromCreatedAt?: string;
  toCreatedAt?: string;
  limit: number;
  offset: number;
}

export interface PaymentCallbackPayload {
  purchaseId: string;
  status: 'confirmed' | 'failed';
  amount?: number;
  providerReference?: string;
}

export interface PurchaseReconciliationEvidence {
  providerStatus: 'credited';
  providerReference: string;
  observedAt: string;
  source: 'provider_transaction' | 'provider_confirmation';
  note: string;
}
