import { describe, expect, it, vi } from 'vitest';

import { InMemoryPurchaseAuditLogRepository } from '../../src/repositories/inMemoryPurchaseAuditLogRepository.js';
import { InMemoryPurchaseRepository } from '../../src/repositories/inMemoryPurchaseRepository.js';
import { ProviderClient } from '../../src/services/providerClient.js';
import { PurchaseService } from '../../src/services/purchaseService.js';

class AlwaysFailProvider {
  async postCustomerCredit(): Promise<{
    status: 'failed';
    providerReference: string;
    reason: string;
  }> {
    return {
      status: 'failed',
      providerReference: 'provider-failed-ref',
      reason: 'provider_unavailable'
    };
  }
}

describe('PurchaseService', () => {
  it('moves purchase to credited when provider credit succeeds', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const initiated = await service.initiate('1622913', 5000, 'corr-1');
    const initiatedState = initiated.state;
    const pending = await service.markPaymentConfirmed(initiated.id, 'corr-2');
    const pendingState = pending.state;
    const credited = await service.creditViaProvider(initiated.id, 'corr-3');

    expect(initiatedState).toBe('initiated');
    expect(pendingState).toBe('payment_confirmed_credit_pending');
    expect(credited.state).toBe('credited');
    expect(credited.providerReference).toBeTruthy();
    expect(credited.transitions).toHaveLength(3);
  });

  it('uses idempotency result when provider endpoint is retried', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    await service.markPaymentConfirmed(purchase.id, 'corr-2');

    const first = await service.creditViaProvider(purchase.id, 'corr-3');
    const second = await service.creditViaProvider(purchase.id, 'corr-4');

    expect(second.state).toBe('credited');
    expect(second.providerReference).toBe(first.providerReference);
  });

  it('processes payment callback and keeps purchase pending until retry credit', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    const callbackResult = await service.processPaymentCallback(
      {
        purchaseId: purchase.id,
        status: 'confirmed'
      },
      'corr-2'
    );

    expect(callbackResult.state).toBe('payment_confirmed_credit_pending');

    const retryResult = await service.retryPendingCredits(10, 'corr-3');
    expect(retryResult.attempted).toBe(1);
    expect(retryResult.credited).toBe(1);
    expect(retryResult.failureReasons).toEqual({});

    const finalRecord = await service.getById(purchase.id);
    expect(finalRecord.state).toBe('credited');
  });

  it('aggregates failure reasons when retrying pending credits', async () => {
    const service = new PurchaseService(
      new AlwaysFailProvider(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    await service.markPaymentConfirmed(purchase.id, 'corr-2');

    const retryResult = await service.retryPendingCredits(10, 'corr-3');

    expect(retryResult.attempted).toBe(1);
    expect(retryResult.credited).toBe(0);
    expect(retryResult.failed).toBe(1);
    expect(retryResult.failureReasons).toEqual({ provider_unavailable: 1 });
  });

  it('does not call the provider before payment has been confirmed', async () => {
    const provider = new ProviderClient();
    const postCustomerCredit = vi.spyOn(provider, 'postCustomerCredit');
    const service = new PurchaseService(
      provider,
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    const result = await service.creditViaProvider(purchase.id, 'corr-2');

    expect(result.state).toBe('initiated');
    expect(postCustomerCredit).not.toHaveBeenCalled();
  });

  it('does not allow a late callback to downgrade a finalized credit', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    await service.markPaymentConfirmed(purchase.id, 'corr-2');
    await service.creditViaProvider(purchase.id, 'corr-3');
    const result = await service.processPaymentCallback({ purchaseId: purchase.id, status: 'failed' }, 'corr-4');

    expect(result.state).toBe('credited');
  });

  it('fails a purchase when the callback amount does not match', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    const result = await service.processPaymentCallback(
      { purchaseId: purchase.id, status: 'confirmed', amount: 4900 },
      'corr-2'
    );

    expect(result.state).toBe('failed');
    expect(result.transitions.at(-1)?.note).toContain('did not match');
  });

  it('keeps failed purchases unresolved in batch mode until provider evidence is supplied', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );

    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    await service.processPaymentCallback(
      {
        purchaseId: purchase.id,
        status: 'failed'
      },
      'corr-2'
    );

    const reconcileResult = await service.reconcileFailedPurchases(10, 'corr-3');

    expect(reconcileResult.attempted).toBe(1);
    expect(reconcileResult.reconciled).toBe(0);
    expect(reconcileResult.stillFailed).toBe(1);

    const updated = await service.getById(purchase.id);
    expect(updated.state).toBe('failed');
  });

  it('reconciles only when authoritative provider evidence is supplied', async () => {
    const service = new PurchaseService(
      new ProviderClient(),
      new InMemoryPurchaseRepository(),
      new InMemoryPurchaseAuditLogRepository()
    );
    const purchase = await service.initiate('1622913', 5000, 'corr-1');
    await service.processPaymentCallback({ purchaseId: purchase.id, status: 'failed' }, 'corr-2');

    const result = await service.reconcile(purchase.id, 'corr-3', {
      providerStatus: 'credited',
      providerReference: 'steama-transaction-123',
      observedAt: '2026-11-27T08:00:00.000Z',
      source: 'provider_transaction',
      note: 'Matched against the tenant PAY transaction feed.'
    });

    expect(result.state).toBe('reconciled');
    expect(result.providerReference).toBe('steama-transaction-123');
  });
});
