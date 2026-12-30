"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const inMemoryPurchaseAuditLogRepository_js_1 = require("../../src/repositories/inMemoryPurchaseAuditLogRepository.js");
const inMemoryPurchaseRepository_js_1 = require("../../src/repositories/inMemoryPurchaseRepository.js");
const providerClient_js_1 = require("../../src/services/providerClient.js");
const purchaseService_js_1 = require("../../src/services/purchaseService.js");
class AlwaysFailProvider {
    async postCustomerCredit() {
        return {
            status: 'failed',
            providerReference: 'provider-failed-ref',
            reason: 'provider_unavailable'
        };
    }
}
(0, vitest_1.describe)('PurchaseService', () => {
    (0, vitest_1.it)('moves purchase to credited when provider credit succeeds', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const initiated = await service.initiate('1622913', 5000, 'corr-1');
        const initiatedState = initiated.state;
        const pending = await service.markPaymentConfirmed(initiated.id, 'corr-2');
        const pendingState = pending.state;
        const credited = await service.creditViaProvider(initiated.id, 'corr-3');
        (0, vitest_1.expect)(initiatedState).toBe('initiated');
        (0, vitest_1.expect)(pendingState).toBe('payment_confirmed_credit_pending');
        (0, vitest_1.expect)(credited.state).toBe('credited');
        (0, vitest_1.expect)(credited.providerReference).toBeTruthy();
        (0, vitest_1.expect)(credited.transitions).toHaveLength(3);
    });
    (0, vitest_1.it)('uses idempotency result when provider endpoint is retried', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        await service.markPaymentConfirmed(purchase.id, 'corr-2');
        const first = await service.creditViaProvider(purchase.id, 'corr-3');
        const second = await service.creditViaProvider(purchase.id, 'corr-4');
        (0, vitest_1.expect)(second.state).toBe('credited');
        (0, vitest_1.expect)(second.providerReference).toBe(first.providerReference);
    });
    (0, vitest_1.it)('processes payment callback and keeps purchase pending until retry credit', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        const callbackResult = await service.processPaymentCallback({
            purchaseId: purchase.id,
            status: 'confirmed'
        }, 'corr-2');
        (0, vitest_1.expect)(callbackResult.state).toBe('payment_confirmed_credit_pending');
        const retryResult = await service.retryPendingCredits(10, 'corr-3');
        (0, vitest_1.expect)(retryResult.attempted).toBe(1);
        (0, vitest_1.expect)(retryResult.credited).toBe(1);
        (0, vitest_1.expect)(retryResult.failureReasons).toEqual({});
        const finalRecord = await service.getById(purchase.id);
        (0, vitest_1.expect)(finalRecord.state).toBe('credited');
    });
    (0, vitest_1.it)('aggregates failure reasons when retrying pending credits', async () => {
        const service = new purchaseService_js_1.PurchaseService(new AlwaysFailProvider(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        await service.markPaymentConfirmed(purchase.id, 'corr-2');
        const retryResult = await service.retryPendingCredits(10, 'corr-3');
        (0, vitest_1.expect)(retryResult.attempted).toBe(1);
        (0, vitest_1.expect)(retryResult.credited).toBe(0);
        (0, vitest_1.expect)(retryResult.failed).toBe(1);
        (0, vitest_1.expect)(retryResult.failureReasons).toEqual({ provider_unavailable: 1 });
    });
    (0, vitest_1.it)('does not call the provider before payment has been confirmed', async () => {
        const provider = new providerClient_js_1.ProviderClient();
        const postCustomerCredit = vitest_1.vi.spyOn(provider, 'postCustomerCredit');
        const service = new purchaseService_js_1.PurchaseService(provider, new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        const result = await service.creditViaProvider(purchase.id, 'corr-2');
        (0, vitest_1.expect)(result.state).toBe('initiated');
        (0, vitest_1.expect)(postCustomerCredit).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('does not allow a late callback to downgrade a finalized credit', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        await service.markPaymentConfirmed(purchase.id, 'corr-2');
        await service.creditViaProvider(purchase.id, 'corr-3');
        const result = await service.processPaymentCallback({ purchaseId: purchase.id, status: 'failed' }, 'corr-4');
        (0, vitest_1.expect)(result.state).toBe('credited');
    });
    (0, vitest_1.it)('fails a purchase when the callback amount does not match', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        const result = await service.processPaymentCallback({ purchaseId: purchase.id, status: 'confirmed', amount: 4900 }, 'corr-2');
        (0, vitest_1.expect)(result.state).toBe('failed');
        (0, vitest_1.expect)(result.transitions.at(-1)?.note).toContain('did not match');
    });
    (0, vitest_1.it)('keeps failed purchases unresolved in batch mode until provider evidence is supplied', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        await service.processPaymentCallback({
            purchaseId: purchase.id,
            status: 'failed'
        }, 'corr-2');
        const reconcileResult = await service.reconcileFailedPurchases(10, 'corr-3');
        (0, vitest_1.expect)(reconcileResult.attempted).toBe(1);
        (0, vitest_1.expect)(reconcileResult.reconciled).toBe(0);
        (0, vitest_1.expect)(reconcileResult.stillFailed).toBe(1);
        const updated = await service.getById(purchase.id);
        (0, vitest_1.expect)(updated.state).toBe('failed');
    });
    (0, vitest_1.it)('reconciles only when authoritative provider evidence is supplied', async () => {
        const service = new purchaseService_js_1.PurchaseService(new providerClient_js_1.ProviderClient(), new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository(), new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository());
        const purchase = await service.initiate('1622913', 5000, 'corr-1');
        await service.processPaymentCallback({ purchaseId: purchase.id, status: 'failed' }, 'corr-2');
        const result = await service.reconcile(purchase.id, 'corr-3', {
            providerStatus: 'credited',
            providerReference: 'steama-transaction-123',
            observedAt: '2026-11-27T08:00:00.000Z',
            source: 'provider_transaction',
            note: 'Matched against the tenant PAY transaction feed.'
        });
        (0, vitest_1.expect)(result.state).toBe('reconciled');
        (0, vitest_1.expect)(result.providerReference).toBe('steama-transaction-123');
    });
});
