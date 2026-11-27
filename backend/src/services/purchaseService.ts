import { randomUUID } from 'node:crypto';
import type { CreditProvider } from './providerClient.js';
import type { PurchaseAuditLogRepository, PurchaseRepository } from '../repositories/interfaces.js';
import type {
  PaymentCallbackPayload,
  PurchaseReconciliationEvidence,
  PurchaseAuditLog,
  PurchaseAuditLogQuery,
  PurchaseListQuery,
  PurchaseRecord,
  PurchaseState
} from '../types/purchase.js';

export interface RetryPendingResult {
  attempted: number;
  credited: number;
  failed: number;
  failureReasons: Record<string, number>;
}

export interface ReconcileFailedResult {
  attempted: number;
  reconciled: number;
  stillFailed: number;
}

export interface ReconciliationTelemetrySnapshot {
  generatedAt: string;
  pendingRetry: {
    cycles: number;
    attempted: number;
    credited: number;
    failed: number;
    failureReasons: Record<string, number>;
  };
  failedReconciliation: {
    cycles: number;
    attempted: number;
    reconciled: number;
    stillFailed: number;
    stillFailedReasons: Record<string, number>;
  };
}

interface ReconciliationTelemetryState {
  updatedAt: string;
  pendingRetry: {
    cycles: number;
    attempted: number;
    credited: number;
    failed: number;
    failureReasons: Record<string, number>;
  };
  failedReconciliation: {
    cycles: number;
    attempted: number;
    reconciled: number;
    stillFailed: number;
    stillFailedReasons: Record<string, number>;
  };
}

export class PurchaseService {
  private readonly reconciliationTelemetry: ReconciliationTelemetryState = {
    updatedAt: new Date().toISOString(),
    pendingRetry: {
      cycles: 0,
      attempted: 0,
      credited: 0,
      failed: 0,
      failureReasons: {}
    },
    failedReconciliation: {
      cycles: 0,
      attempted: 0,
      reconciled: 0,
      stillFailed: 0,
      stillFailedReasons: {}
    }
  };

  constructor(
    private readonly providerClient: CreditProvider,
    private readonly purchaseRepository: PurchaseRepository,
    private readonly purchaseAuditLogRepository: PurchaseAuditLogRepository
  ) {}

  async initiate(customerId: string, amount: number, correlationId: string): Promise<PurchaseRecord> {
    const now = new Date().toISOString();
    const record: PurchaseRecord = {
      id: randomUUID(),
      customerId,
      amount,
      state: 'initiated',
      idempotencyKey: randomUUID(),
      providerReference: null,
      createdAt: now,
      updatedAt: now,
      transitions: [
        {
          state: 'initiated',
          at: now,
          correlationId,
          note: 'Purchase initiated by client request.'
        }
      ]
    };

    await this.purchaseRepository.create(record);
    await this.appendAudit({
      purchaseId: record.id,
      action: 'purchase_initiated',
      message: 'Purchase initiated by client request.',
      correlationId,
      metadata: {
        customerId,
        amount
      }
    });
    return record;
  }

  async markPaymentConfirmed(purchaseId: string, correlationId: string): Promise<PurchaseRecord> {
    const record = await this.mustGet(purchaseId);
    if (record.state !== 'initiated') {
      await this.appendAudit({
        purchaseId: record.id,
        action: 'payment_confirm_ignored',
        message: 'Payment confirmation skipped because purchase is not in initiated state.',
        correlationId,
        metadata: {
          currentState: record.state
        }
      });
      return record;
    }

    return this.transition(record, 'payment_confirmed_credit_pending', correlationId, 'Payment confirmed; awaiting provider credit.');
  }

  async creditViaProvider(purchaseId: string, correlationId: string): Promise<PurchaseRecord> {
    const record = await this.mustGet(purchaseId);
    if (record.state === 'credited' || record.state === 'reconciled') {
      await this.appendAudit({
        purchaseId: record.id,
        action: 'provider_credit_skipped',
        message: 'Provider credit skipped because purchase is already finalized.',
        correlationId,
        metadata: {
          currentState: record.state
        }
      });
      return record;
    }

    if (record.state !== 'payment_confirmed_credit_pending') {
      await this.appendAudit({
        purchaseId: record.id,
        action: 'provider_credit_blocked',
        message: 'Provider credit was blocked because payment is not confirmed and pending credit.',
        correlationId,
        metadata: { currentState: record.state }
      });
      return record;
    }

    await this.appendAudit({
      purchaseId: record.id,
      action: 'provider_credit_attempted',
      message: 'Attempting provider credit posting.',
      correlationId,
      metadata: {
        idempotencyKey: record.idempotencyKey,
        amount: record.amount
      }
    });

    const result = await this.providerClient.postCustomerCredit({
      customerId: record.customerId,
      amount: record.amount,
      idempotencyKey: record.idempotencyKey
    });

    if (result.status === 'success') {
      record.providerReference = result.providerReference;
      return this.transition(record, 'credited', correlationId, 'Provider credit succeeded.');
    }

    record.providerReference = result.providerReference;
    return this.transition(record, 'failed', correlationId, `Provider credit failed: ${result.reason ?? 'unknown_reason'}`);
  }

  async processPaymentCallback(payload: PaymentCallbackPayload, correlationId: string): Promise<PurchaseRecord> {
    const record = await this.mustGet(payload.purchaseId);

    await this.appendAudit({
      purchaseId: record.id,
      action: 'payment_callback_received',
      message: 'Payment callback received from payment provider.',
      correlationId,
      metadata: {
        callbackStatus: payload.status,
        callbackAmount: payload.amount ?? null,
        callbackProviderReference: payload.providerReference ?? null
      }
    });

    if (record.state === 'credited' || record.state === 'reconciled') {
      await this.appendAudit({
        purchaseId: record.id,
        action: 'terminal_callback_ignored',
        message: 'A later payment callback was recorded but could not downgrade a finalized purchase.',
        correlationId,
        metadata: { currentState: record.state, callbackStatus: payload.status }
      });
      return record;
    }

    if (payload.amount !== undefined && Math.abs(payload.amount - record.amount) > 0.000001) {
      return this.transition(record, 'failed', correlationId, 'Payment callback amount did not match the initiated purchase.');
    }

    if (payload.providerReference) record.providerReference = payload.providerReference;

    if (payload.status === 'failed') {
      return this.transition(record, 'failed', correlationId, 'Payment callback marked the payment as failed.');
    }

    return this.markPaymentConfirmed(record.id, correlationId);
  }

  async retryPendingCredits(limit: number, correlationId: string): Promise<RetryPendingResult> {
    const pendingPurchases = await this.purchaseRepository.listByState('payment_confirmed_credit_pending', limit);

    const result: RetryPendingResult = {
      attempted: pendingPurchases.length,
      credited: 0,
      failed: 0,
      failureReasons: {}
    };

    for (const purchase of pendingPurchases) {
      const updated = await this.creditViaProvider(purchase.id, correlationId);
      if (updated.state === 'credited') {
        result.credited += 1;
      } else if (updated.state === 'failed') {
        result.failed += 1;
        const reason = this.extractFailureReason(updated);
        result.failureReasons[reason] = (result.failureReasons[reason] ?? 0) + 1;
      }
    }

    this.reconciliationTelemetry.pendingRetry.cycles += 1;
    this.reconciliationTelemetry.pendingRetry.attempted += result.attempted;
    this.reconciliationTelemetry.pendingRetry.credited += result.credited;
    this.reconciliationTelemetry.pendingRetry.failed += result.failed;
    for (const [reason, count] of Object.entries(result.failureReasons)) {
      this.reconciliationTelemetry.pendingRetry.failureReasons[reason] =
        (this.reconciliationTelemetry.pendingRetry.failureReasons[reason] ?? 0) + count;
    }
    this.reconciliationTelemetry.updatedAt = new Date().toISOString();

    return result;
  }

  private extractFailureReason(record: PurchaseRecord): string {
    const transition = record.transitions[record.transitions.length - 1];
    const note = transition?.note ?? '';
    const prefix = 'Provider credit failed: ';
    if (note.startsWith(prefix) && note.length > prefix.length) {
      return note.slice(prefix.length).trim();
    }

    return 'unknown_reason';
  }

  async reconcile(
    purchaseId: string,
    correlationId: string,
    evidence: PurchaseReconciliationEvidence
  ): Promise<PurchaseRecord> {
    const record = await this.mustGet(purchaseId);
    if (record.state !== 'failed') {
      await this.appendAudit({
        purchaseId: record.id,
        action: 'reconcile_skipped',
        message: 'Reconciliation skipped because purchase is not in failed state.',
        correlationId,
        metadata: {
          currentState: record.state
        }
      });
      return record;
    }

    record.providerReference = evidence.providerReference;
    await this.appendAudit({
      purchaseId: record.id,
      action: 'reconciliation_evidence_recorded',
      message: 'Authoritative provider evidence was recorded for reconciliation.',
      correlationId,
      metadata: {
        providerStatus: evidence.providerStatus,
        providerReference: evidence.providerReference,
        observedAt: evidence.observedAt,
        source: evidence.source,
        note: evidence.note
      }
    });
    return this.transition(record, 'reconciled', correlationId, 'Provider evidence confirmed that the failed local purchase was credited.');
  }

  async reconcileFailedPurchases(limit: number, correlationId: string): Promise<ReconcileFailedResult> {
    const failedPurchases = await this.purchaseRepository.listByState('failed', limit);

    const result: ReconcileFailedResult = {
      attempted: failedPurchases.length,
      reconciled: 0,
      stillFailed: 0
    };

    for (const purchase of failedPurchases) {
      await this.appendAudit({
        purchaseId: purchase.id,
        action: 'reconciliation_deferred',
        message: 'Automated reconciliation left the purchase failed because no authoritative provider evidence was supplied.',
        correlationId,
        metadata: { currentState: purchase.state }
      });
      result.stillFailed += 1;
      this.reconciliationTelemetry.failedReconciliation.stillFailedReasons['provider_evidence_required'] =
        (this.reconciliationTelemetry.failedReconciliation.stillFailedReasons['provider_evidence_required'] ?? 0) + 1;
    }

    this.reconciliationTelemetry.failedReconciliation.cycles += 1;
    this.reconciliationTelemetry.failedReconciliation.attempted += result.attempted;
    this.reconciliationTelemetry.failedReconciliation.reconciled += result.reconciled;
    this.reconciliationTelemetry.failedReconciliation.stillFailed += result.stillFailed;
    this.reconciliationTelemetry.updatedAt = new Date().toISOString();

    return result;
  }

  getReconciliationTelemetrySnapshot(): ReconciliationTelemetrySnapshot {
    return {
      generatedAt: this.reconciliationTelemetry.updatedAt,
      pendingRetry: {
        cycles: this.reconciliationTelemetry.pendingRetry.cycles,
        attempted: this.reconciliationTelemetry.pendingRetry.attempted,
        credited: this.reconciliationTelemetry.pendingRetry.credited,
        failed: this.reconciliationTelemetry.pendingRetry.failed,
        failureReasons: { ...this.reconciliationTelemetry.pendingRetry.failureReasons }
      },
      failedReconciliation: {
        cycles: this.reconciliationTelemetry.failedReconciliation.cycles,
        attempted: this.reconciliationTelemetry.failedReconciliation.attempted,
        reconciled: this.reconciliationTelemetry.failedReconciliation.reconciled,
        stillFailed: this.reconciliationTelemetry.failedReconciliation.stillFailed,
        stillFailedReasons: { ...this.reconciliationTelemetry.failedReconciliation.stillFailedReasons }
      }
    };
  }

  async getById(purchaseId: string): Promise<PurchaseRecord> {
    return this.mustGet(purchaseId);
  }

  async getAuditLogs(purchaseId: string, limit = 100): Promise<PurchaseAuditLog[]> {
    return this.purchaseAuditLogRepository.listByPurchaseId(purchaseId, limit);
  }

  async queryAuditLogs(query: PurchaseAuditLogQuery): Promise<PurchaseAuditLog[]> {
    return this.purchaseAuditLogRepository.list(query);
  }

  async listPurchases(query: PurchaseListQuery): Promise<PurchaseRecord[]> {
    return this.purchaseRepository.list(query);
  }

  private async mustGet(purchaseId: string): Promise<PurchaseRecord> {
    const record = await this.purchaseRepository.getById(purchaseId);
    if (!record) {
      throw new Error('purchase_not_found');
    }
    return record;
  }

  private async transition(record: PurchaseRecord, state: PurchaseState, correlationId: string, note: string): Promise<PurchaseRecord> {
    const now = new Date().toISOString();
    record.state = state;
    record.updatedAt = now;
    record.transitions.push({
      state,
      at: now,
      correlationId,
      note
    });

    await this.purchaseRepository.update(record);
    await this.appendAudit({
      purchaseId: record.id,
      action: `state_transition_${state}`,
      message: note,
      correlationId,
      metadata: {
        state,
        providerReference: record.providerReference
      }
    });
    return record;
  }

  private async appendAudit(entry: Omit<PurchaseAuditLog, 'id' | 'createdAt'>): Promise<void> {
    await this.purchaseAuditLogRepository.append({
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...entry
    });
  }
}
