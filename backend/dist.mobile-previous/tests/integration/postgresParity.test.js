"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = require("node:crypto");
const vitest_1 = require("vitest");
const canonicalJson_js_1 = require("../../src/utils/canonicalJson.js");
const callbackSecret = 'change-me-callback-secret';
const postgresUrl = process.env.TEST_POSTGRES_URL;
const describeWhenPostgres = postgresUrl ? vitest_1.describe : vitest_1.describe.skip;
const buildCallbackHeaders = (payload, callbackId) => {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = (0, node_crypto_1.createHmac)('sha256', callbackSecret)
        .update(`${timestamp}.${callbackId}.${(0, canonicalJson_js_1.canonicalStringify)(payload)}`)
        .digest('hex');
    return {
        'x-callback-id': callbackId,
        'x-callback-timestamp': timestamp,
        'x-callback-signature': signature
    };
};
describeWhenPostgres('MSM postgres parity integration', () => {
    let app;
    (0, vitest_1.beforeAll)(async () => {
        process.env.STORAGE_MODE = 'postgres';
        process.env.DATABASE_URL = postgresUrl;
        process.env.RETRY_WORKER_ENABLED = 'false';
        process.env.STEAMA_ENABLED = 'false';
        vitest_1.vi.resetModules();
        const module = await import('../../src/app.js');
        app = module.buildApp();
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('runs core purchase lifecycle and reconciliation flows against postgres storage', async () => {
        const loginResponse = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'admin',
                password: 'change-me'
            }
        });
        (0, vitest_1.expect)(loginResponse.statusCode).toBe(200);
        const token = loginResponse.json().token;
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 3100 }
        });
        (0, vitest_1.expect)(initiated.statusCode).toBe(201);
        const purchaseId = initiated.json().id;
        const confirmedPayload = {
            purchaseId,
            status: 'confirmed'
        };
        const callbackConfirmed = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers: {
                ...buildCallbackHeaders(confirmedPayload, `${purchaseId}-confirmed`),
                'x-correlation-id': 'postgres-parity-callback-correlation'
            },
            payload: confirmedPayload
        });
        (0, vitest_1.expect)(callbackConfirmed.statusCode).toBe(200);
        (0, vitest_1.expect)(callbackConfirmed.json().state).toBe('payment_confirmed_credit_pending');
        const retryPending = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/retry-pending',
            headers: { Authorization: `Bearer ${token}` },
            payload: { limit: 20 }
        });
        (0, vitest_1.expect)(retryPending.statusCode).toBe(200);
        (0, vitest_1.expect)(retryPending.json()).toMatchObject({
            attempted: vitest_1.expect.any(Number),
            credited: vitest_1.expect.any(Number),
            failed: vitest_1.expect.any(Number),
            failureReasons: vitest_1.expect.any(Object)
        });
        const purchaseRead = await app.inject({
            method: 'GET',
            url: `/api/v1/purchases/${purchaseId}`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(purchaseRead.statusCode).toBe(200);
        (0, vitest_1.expect)(purchaseRead.json().state).toBe('credited');
        const failedInitiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 3200 }
        });
        (0, vitest_1.expect)(failedInitiated.statusCode).toBe(201);
        const failedPurchaseId = failedInitiated.json().id;
        const failedPayload = {
            purchaseId: failedPurchaseId,
            status: 'failed'
        };
        const callbackFailed = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers: buildCallbackHeaders(failedPayload, `${failedPurchaseId}-failed`),
            payload: failedPayload
        });
        (0, vitest_1.expect)(callbackFailed.statusCode).toBe(200);
        (0, vitest_1.expect)(callbackFailed.json().state).toBe('failed');
        const reconcileBatch = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/reconcile-failed',
            headers: { Authorization: `Bearer ${token}` },
            payload: { limit: 20 }
        });
        (0, vitest_1.expect)(reconcileBatch.statusCode).toBe(200);
        (0, vitest_1.expect)(reconcileBatch.json()).toMatchObject({ reconciled: 0, stillFailed: 1 });
        const reconciled = await app.inject({
            method: 'POST',
            url: `/api/v1/purchases/${failedPurchaseId}/reconcile`,
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                providerStatus: 'credited',
                providerReference: 'postgres-parity-provider-transaction',
                observedAt: new Date().toISOString(),
                source: 'provider_transaction',
                note: 'Matched against the isolated provider transaction evidence.'
            }
        });
        (0, vitest_1.expect)(reconciled.statusCode).toBe(200);
        (0, vitest_1.expect)(reconciled.json().state).toBe('reconciled');
        const filteredAuditLogs = await app.inject({
            method: 'GET',
            url: '/api/v1/purchases/audit-logs?purchaseId=' +
                purchaseId +
                '&action=payment_callback_received&correlationId=postgres-parity-callback-correlation&limit=10&offset=0',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(filteredAuditLogs.statusCode).toBe(200);
        (0, vitest_1.expect)(filteredAuditLogs.json()).toMatchObject({
            logs: [
                {
                    purchaseId,
                    action: 'payment_callback_received',
                    correlationId: 'postgres-parity-callback-correlation'
                }
            ]
        });
        const metricsResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/reconciliation-metrics',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(metricsResponse.statusCode).toBe(200);
        (0, vitest_1.expect)(metricsResponse.json()).toMatchObject({
            pendingRetry: {
                attempted: vitest_1.expect.any(Number)
            },
            failedReconciliation: {
                reconciled: vitest_1.expect.any(Number)
            }
        });
        const transactionExport = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/exports/transactions?states=credited,reconciled&limit=20&offset=0&format=json',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(transactionExport.statusCode).toBe(200);
        (0, vitest_1.expect)(transactionExport.json()).toMatchObject({
            summary: {
                count: vitest_1.expect.any(Number),
                totalAmount: vitest_1.expect.any(Number)
            },
            rows: vitest_1.expect.any(Array)
        });
        const reconciliationExportCsv = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/exports/reconciliation?states=failed,reconciled&limit=20&offset=0&format=csv',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(reconciliationExportCsv.statusCode).toBe(200);
        (0, vitest_1.expect)(reconciliationExportCsv.headers['content-type']).toContain('text/csv');
        (0, vitest_1.expect)(reconciliationExportCsv.body).toContain('reconciliationStatus');
        const ingestedMeterReading = await app.inject({
            method: 'POST',
            url: '/api/v1/meters/meter-abuja-001/readings',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                readingKwh: 14.7,
                source: 'manual',
                recordedAt: '2026-07-08T10:00:00.000Z'
            }
        });
        (0, vitest_1.expect)(ingestedMeterReading.statusCode).toBe(201);
        const meterReadings = await app.inject({
            method: 'GET',
            url: '/api/v1/meters/meter-abuja-001/readings?limit=20',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(meterReadings.statusCode).toBe(200);
        (0, vitest_1.expect)(meterReadings.json()).toMatchObject({
            meterId: 'meter-abuja-001',
            rows: vitest_1.expect.any(Array)
        });
        const meterAggregates = await app.inject({
            method: 'GET',
            url: '/api/v1/meters/meter-abuja-001/readings/aggregates?bucket=day&fromRecordedAt=2026-07-08T00:00:00.000Z&toRecordedAt=2026-07-08T23:59:59.000Z',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(meterAggregates.statusCode).toBe(200);
        (0, vitest_1.expect)(meterAggregates.json()).toMatchObject({
            meterId: 'meter-abuja-001',
            bucket: 'day',
            rows: vitest_1.expect.any(Array)
        });
        const analyticsSummary = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/meters/analytics/summary?customerId=1622913',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(analyticsSummary.statusCode).toBe(200);
        (0, vitest_1.expect)(analyticsSummary.json()).toMatchObject({
            summary: {
                meterCount: vitest_1.expect.any(Number),
                totalReadings: vitest_1.expect.any(Number),
                totalKwh: vitest_1.expect.any(Number),
                meters: vitest_1.expect.any(Array)
            }
        });
        const topConsumers = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/meters/analytics/top-consumers?customerId=1622913&limit=2',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(topConsumers.statusCode).toBe(200);
        (0, vitest_1.expect)(topConsumers.json()).toMatchObject({
            rows: vitest_1.expect.any(Array)
        });
    });
});
