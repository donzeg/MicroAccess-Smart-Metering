"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = require("node:crypto");
const vitest_1 = require("vitest");
const app_js_1 = require("../../src/app.js");
const canonicalJson_js_1 = require("../../src/utils/canonicalJson.js");
const callbackSecret = 'change-me-callback-secret';
const buildCallbackHeaders = (payload, callbackId = (0, node_crypto_1.randomUUID)()) => {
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
(0, vitest_1.describe)('MSM backend integration', () => {
    const app = (0, app_js_1.buildApp)();
    let token = '';
    let customerToken = '';
    (0, vitest_1.beforeAll)(async () => {
        await app.ready();
    });
    (0, vitest_1.beforeEach)(async () => {
        const loginResponse = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'admin',
                password: 'change-me'
            }
        });
        token = loginResponse.json().token;
        const customerLoginResponse = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'customer',
                password: 'change-me-customer',
                role: 'customer'
            }
        });
        customerToken = customerLoginResponse.json().token;
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('returns healthy status', async () => {
        const response = await app.inject({ method: 'GET', url: '/health' });
        (0, vitest_1.expect)(response.statusCode).toBe(200);
        (0, vitest_1.expect)(response.json()).toMatchObject({ status: 'ok' });
    });
    (0, vitest_1.it)('records and validates an AEDC supplier bill for management users', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/v1/aedc-bills',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                billNumber: 'AEDC-TEST-0001',
                accountNumber: 'AEDC-ACCOUNT-1',
                meterNumber: 'AEDC-METER-1',
                billingPeriodStart: '2026-10-01',
                billingPeriodEnd: '2026-11-01',
                billingCycle: 'November 2026',
                dueDate: '2026-11-18',
                previousActualReadingKwh: 140981,
                latestActualReadingKwh: 151214,
                multiplier: 1,
                billedUnitsKwh: 10233,
                tariffNgnPerKwh: 209.5,
                vatRatePercent: 7.5,
                energyChargeNgn: 2143813.5,
                vatAmountNgn: 160786.01,
                currentBillNgn: 2304599.51,
                paymentNgn: 1969771,
                netArrearsNgn: -0.34,
                totalAmountDueNgn: 2304599.17,
                sourceReference: 'integration-test',
                notes: ''
            }
        });
        (0, vitest_1.expect)(response.statusCode).toBe(201);
        (0, vitest_1.expect)(response.json()).toMatchObject({
            tariffNgnPerKwh: 209.5,
            validation: { status: 'matched' }
        });
        const listed = await app.inject({
            method: 'GET',
            url: '/api/v1/aedc-bills',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(listed.statusCode).toBe(200);
        (0, vitest_1.expect)(listed.json().bills).toHaveLength(1);
        const forbidden = await app.inject({
            method: 'GET',
            url: '/api/v1/aedc-bills',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(forbidden.statusCode).toBe(403);
    });
    (0, vitest_1.it)('blocks unauthorized mapping requests', async () => {
        const response = await app.inject({ method: 'GET', url: '/api/v1/customers/1622913/meters' });
        (0, vitest_1.expect)(response.statusCode).toBe(401);
    });
    (0, vitest_1.it)('runs purchase lifecycle to credited state', async () => {
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 5000 }
        });
        (0, vitest_1.expect)(initiated.statusCode).toBe(201);
        const purchaseId = initiated.json().id;
        const confirmed = await app.inject({
            method: 'POST',
            url: `/api/v1/purchases/${purchaseId}/payment-confirmed`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(confirmed.statusCode).toBe(200);
        const credited = await app.inject({
            method: 'POST',
            url: `/api/v1/purchases/${purchaseId}/credit-provider`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(credited.statusCode).toBe(200);
        (0, vitest_1.expect)(credited.json().state).toBe('credited');
    });
    (0, vitest_1.it)('processes callback, retries pending purchases, and exposes audit logs', async () => {
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 2500 }
        });
        const purchaseId = initiated.json().id;
        const callback = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers: {
                ...buildCallbackHeaders({
                    purchaseId,
                    status: 'confirmed'
                }),
                'x-correlation-id': 'corr-audit-query-target'
            },
            payload: {
                purchaseId,
                status: 'confirmed'
            }
        });
        (0, vitest_1.expect)(callback.statusCode).toBe(200);
        (0, vitest_1.expect)(callback.json().state).toBe('payment_confirmed_credit_pending');
        const retry = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/retry-pending',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                limit: 20
            }
        });
        (0, vitest_1.expect)(retry.statusCode).toBe(200);
        (0, vitest_1.expect)(retry.json().attempted).toBeGreaterThanOrEqual(1);
        const auditLogs = await app.inject({
            method: 'GET',
            url: `/api/v1/purchases/${purchaseId}/audit-logs?limit=50`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(auditLogs.statusCode).toBe(200);
        const payload = auditLogs.json();
        (0, vitest_1.expect)(payload.logs.length).toBeGreaterThan(0);
        (0, vitest_1.expect)(payload.logs.some((entry) => entry.action === 'payment_callback_received')).toBe(true);
        const filteredLogs = await app.inject({
            method: 'GET',
            url: '/api/v1/purchases/audit-logs?purchaseId=' +
                purchaseId +
                '&action=payment_callback_received&correlationId=corr-audit-query-target&limit=10&offset=0',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(filteredLogs.statusCode).toBe(200);
        const filteredPayload = filteredLogs.json();
        (0, vitest_1.expect)(filteredPayload.logs.length).toBeGreaterThan(0);
        for (const entry of filteredPayload.logs) {
            (0, vitest_1.expect)(entry.purchaseId).toBe(purchaseId);
            (0, vitest_1.expect)(entry.action).toBe('payment_callback_received');
            (0, vitest_1.expect)(entry.correlationId).toBe('corr-audit-query-target');
        }
        const customerFilteredLogs = await app.inject({
            method: 'GET',
            url: '/api/v1/purchases/audit-logs?limit=10',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerFilteredLogs.statusCode).toBe(403);
    });
    (0, vitest_1.it)('reconciles failed purchases in batch via management endpoint', async () => {
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 2600 }
        });
        (0, vitest_1.expect)(initiated.statusCode).toBe(201);
        const purchaseId = initiated.json().id;
        const callbackPayload = {
            purchaseId,
            status: 'failed'
        };
        const failedCallback = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers: buildCallbackHeaders(callbackPayload),
            payload: callbackPayload
        });
        (0, vitest_1.expect)(failedCallback.statusCode).toBe(200);
        (0, vitest_1.expect)(failedCallback.json().state).toBe('failed');
        const reconcileBatch = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/reconcile-failed',
            headers: { Authorization: `Bearer ${token}` },
            payload: { limit: 20 }
        });
        (0, vitest_1.expect)(reconcileBatch.statusCode).toBe(200);
        (0, vitest_1.expect)(reconcileBatch.json()).toMatchObject({
            attempted: vitest_1.expect.any(Number),
            reconciled: vitest_1.expect.any(Number),
            stillFailed: vitest_1.expect.any(Number)
        });
        (0, vitest_1.expect)(reconcileBatch.json().reconciled).toBe(0);
        (0, vitest_1.expect)(reconcileBatch.json().stillFailed).toBeGreaterThanOrEqual(1);
        const purchase = await app.inject({
            method: 'GET',
            url: `/api/v1/purchases/${purchaseId}`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(purchase.statusCode).toBe(200);
        (0, vitest_1.expect)(purchase.json().state).toBe('failed');
        const metricsResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/reconciliation-metrics',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(metricsResponse.statusCode).toBe(200);
        (0, vitest_1.expect)(metricsResponse.json()).toMatchObject({
            generatedAt: vitest_1.expect.any(String),
            pendingRetry: {
                cycles: vitest_1.expect.any(Number),
                attempted: vitest_1.expect.any(Number),
                credited: vitest_1.expect.any(Number),
                failed: vitest_1.expect.any(Number),
                failureReasons: vitest_1.expect.any(Object)
            },
            failedReconciliation: {
                cycles: vitest_1.expect.any(Number),
                attempted: vitest_1.expect.any(Number),
                reconciled: vitest_1.expect.any(Number),
                stillFailed: vitest_1.expect.any(Number),
                stillFailedReasons: vitest_1.expect.any(Object)
            }
        });
        (0, vitest_1.expect)(metricsResponse.json().failedReconciliation.reconciled).toBe(0);
        (0, vitest_1.expect)(metricsResponse.json().failedReconciliation.stillFailed).toBeGreaterThanOrEqual(1);
        const customerMetricsResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/reconciliation-metrics',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerMetricsResponse.statusCode).toBe(403);
    });
    (0, vitest_1.it)('prevents customer from initiating purchase for another customer id', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${customerToken}` },
            payload: { customerId: '1622914', amount: 1200 }
        });
        (0, vitest_1.expect)(response.statusCode).toBe(403);
    });
    (0, vitest_1.it)('allows customer to initiate own purchase and blocks management-only endpoints', async () => {
        const ownPurchase = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${customerToken}` },
            payload: { customerId: '1622913', amount: 1200 }
        });
        (0, vitest_1.expect)(ownPurchase.statusCode).toBe(201);
        const retryPending = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/retry-pending',
            headers: { Authorization: `Bearer ${customerToken}` },
            payload: { limit: 5 }
        });
        (0, vitest_1.expect)(retryPending.statusCode).toBe(403);
    });
    (0, vitest_1.it)('prevents customer from reading another customer mapping', async () => {
        const response = await app.inject({
            method: 'GET',
            url: '/api/v1/customers/1622914/meters',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(response.statusCode).toBe(403);
    });
    (0, vitest_1.it)('rejects callback with invalid signature', async () => {
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 1800 }
        });
        const purchaseId = initiated.json().id;
        const headers = buildCallbackHeaders({
            purchaseId,
            status: 'confirmed'
        });
        const response = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers: {
                ...headers,
                'x-callback-signature': 'invalid'
            },
            payload: {
                purchaseId,
                status: 'confirmed'
            }
        });
        (0, vitest_1.expect)(response.statusCode).toBe(401);
    });
    (0, vitest_1.it)('rejects replayed callback id', async () => {
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 2200 }
        });
        const purchaseId = initiated.json().id;
        const payload = {
            purchaseId,
            status: 'confirmed'
        };
        const headers = buildCallbackHeaders(payload, 'callback-replay-id');
        const first = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers,
            payload
        });
        (0, vitest_1.expect)(first.statusCode).toBe(200);
        const replay = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers,
            payload
        });
        (0, vitest_1.expect)(replay.statusCode).toBe(401);
    });
    (0, vitest_1.it)('exposes rate-limit metrics to management only', async () => {
        const managementResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/rate-limit-metrics',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(managementResponse.statusCode).toBe(200);
        const metricsPayload = managementResponse.json();
        const expectedPolicies = ['auth_login', 'purchases_initiate', 'callback', 'management_ops', 'reads'];
        for (const policy of expectedPolicies) {
            const metrics = metricsPayload.policies[policy];
            (0, vitest_1.expect)(typeof metrics?.allowed).toBe('number');
            (0, vitest_1.expect)(typeof metrics?.blocked).toBe('number');
            (0, vitest_1.expect)(metrics.lastBlockedAt === null || typeof metrics.lastBlockedAt === 'string').toBe(true);
        }
        const customerResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/rate-limit-metrics',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerResponse.statusCode).toBe(403);
    });
    (0, vitest_1.it)('exports transaction and reconciliation reports for management', async () => {
        const creditedInitiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 4100 }
        });
        (0, vitest_1.expect)(creditedInitiated.statusCode).toBe(201);
        const creditedPurchaseId = creditedInitiated.json().id;
        const paymentConfirmed = await app.inject({
            method: 'POST',
            url: `/api/v1/purchases/${creditedPurchaseId}/payment-confirmed`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(paymentConfirmed.statusCode).toBe(200);
        const credited = await app.inject({
            method: 'POST',
            url: `/api/v1/purchases/${creditedPurchaseId}/credit-provider`,
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(credited.statusCode).toBe(200);
        (0, vitest_1.expect)(credited.json().state).toBe('credited');
        const failedInitiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 4200 }
        });
        (0, vitest_1.expect)(failedInitiated.statusCode).toBe(201);
        const failedPurchaseId = failedInitiated.json().id;
        const failedPayload = {
            purchaseId: failedPurchaseId,
            status: 'failed'
        };
        const failedCallback = await app.inject({
            method: 'POST',
            url: '/api/v1/payments/callback',
            headers: buildCallbackHeaders(failedPayload, `${failedPurchaseId}-export-failed`),
            payload: failedPayload
        });
        (0, vitest_1.expect)(failedCallback.statusCode).toBe(200);
        (0, vitest_1.expect)(failedCallback.json().state).toBe('failed');
        const transactionExport = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/exports/transactions?customerId=1622913&states=credited,failed&limit=50&offset=0&format=json',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(transactionExport.statusCode).toBe(200);
        (0, vitest_1.expect)(transactionExport.json()).toMatchObject({
            summary: {
                count: vitest_1.expect.any(Number),
                totalAmount: vitest_1.expect.any(Number),
                stateCounts: vitest_1.expect.any(Object)
            },
            rows: vitest_1.expect.any(Array)
        });
        const transactionRows = transactionExport.json().rows;
        (0, vitest_1.expect)(transactionRows.length).toBeGreaterThanOrEqual(2);
        (0, vitest_1.expect)(transactionRows.every((row) => ['credited', 'failed'].includes(row.state))).toBe(true);
        const reconciliationExportCsv = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/exports/reconciliation?states=failed,reconciled&limit=50&offset=0&format=csv',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(reconciliationExportCsv.statusCode).toBe(200);
        (0, vitest_1.expect)(reconciliationExportCsv.headers['content-type']).toContain('text/csv');
        (0, vitest_1.expect)(reconciliationExportCsv.body).toContain('purchaseId,customerId,amount,state,reconciliationStatus');
        const customerExportAttempt = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/exports/transactions?limit=10',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerExportAttempt.statusCode).toBe(403);
    });
    (0, vitest_1.it)('supports meter reading ingestion and aggregation with customer meter ownership checks', async () => {
        const ingestOne = await app.inject({
            method: 'POST',
            url: '/api/v1/meters/meter-abuja-001/readings',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                readingKwh: 13.4,
                source: 'manual',
                recordedAt: '2026-07-08T09:00:00.000Z'
            }
        });
        (0, vitest_1.expect)(ingestOne.statusCode).toBe(201);
        (0, vitest_1.expect)(ingestOne.json()).toMatchObject({
            meterId: 'meter-abuja-001',
            readingKwh: 13.4,
            source: 'manual'
        });
        const ingestTwo = await app.inject({
            method: 'POST',
            url: '/api/v1/meters/meter-abuja-001/readings',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                readingKwh: 10.2,
                source: 'sync',
                recordedAt: '2026-07-08T12:00:00.000Z'
            }
        });
        (0, vitest_1.expect)(ingestTwo.statusCode).toBe(201);
        const customerReadOwnMeter = await app.inject({
            method: 'GET',
            url: '/api/v1/meters/meter-abuja-001/readings?limit=20',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerReadOwnMeter.statusCode).toBe(200);
        (0, vitest_1.expect)(customerReadOwnMeter.json().count).toBeGreaterThanOrEqual(2);
        const customerReadForeignMeter = await app.inject({
            method: 'GET',
            url: '/api/v1/meters/meter-abuja-003/readings?limit=20',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerReadForeignMeter.statusCode).toBe(403);
        const customerAggregateOwnMeter = await app.inject({
            method: 'GET',
            url: '/api/v1/meters/meter-abuja-001/readings/aggregates?bucket=day&fromRecordedAt=2026-07-08T00:00:00.000Z&toRecordedAt=2026-07-08T23:59:59.000Z',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerAggregateOwnMeter.statusCode).toBe(200);
        (0, vitest_1.expect)(customerAggregateOwnMeter.json()).toMatchObject({
            meterId: 'meter-abuja-001',
            bucket: 'day',
            rows: vitest_1.expect.any(Array)
        });
        (0, vitest_1.expect)(customerAggregateOwnMeter.json().rows.length).toBeGreaterThanOrEqual(1);
        const customerIngestAttempt = await app.inject({
            method: 'POST',
            url: '/api/v1/meters/meter-abuja-001/readings',
            headers: { Authorization: `Bearer ${customerToken}` },
            payload: {
                readingKwh: 8.8,
                source: 'manual'
            }
        });
        (0, vitest_1.expect)(customerIngestAttempt.statusCode).toBe(403);
    });
    (0, vitest_1.it)('exposes management meter analytics summary and top-consumer views', async () => {
        const ingestMeterOne = await app.inject({
            method: 'POST',
            url: '/api/v1/meters/meter-abuja-001/readings',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                readingKwh: 20.1,
                source: 'manual',
                recordedAt: '2026-07-08T13:00:00.000Z'
            }
        });
        (0, vitest_1.expect)(ingestMeterOne.statusCode).toBe(201);
        const ingestMeterTwo = await app.inject({
            method: 'POST',
            url: '/api/v1/meters/meter-abuja-002/readings',
            headers: { Authorization: `Bearer ${token}` },
            payload: {
                readingKwh: 6.4,
                source: 'manual',
                recordedAt: '2026-07-08T13:10:00.000Z'
            }
        });
        (0, vitest_1.expect)(ingestMeterTwo.statusCode).toBe(201);
        const summaryResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/meters/analytics/summary?customerId=1622913',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(summaryResponse.statusCode).toBe(200);
        (0, vitest_1.expect)(summaryResponse.json()).toMatchObject({
            summary: {
                meterCount: vitest_1.expect.any(Number),
                totalReadings: vitest_1.expect.any(Number),
                totalKwh: vitest_1.expect.any(Number),
                meters: vitest_1.expect.any(Array)
            }
        });
        (0, vitest_1.expect)(summaryResponse.json().summary.meterCount).toBeGreaterThanOrEqual(1);
        const topConsumersResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/meters/analytics/top-consumers?customerId=1622913&limit=2',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(topConsumersResponse.statusCode).toBe(200);
        const topConsumerRows = topConsumersResponse.json().rows;
        (0, vitest_1.expect)(topConsumerRows.length).toBeGreaterThanOrEqual(1);
        (0, vitest_1.expect)(topConsumerRows[0].totalKwh).toBeGreaterThanOrEqual(topConsumerRows[topConsumerRows.length - 1].totalKwh);
        const customerSummaryAttempt = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/meters/analytics/summary',
            headers: { Authorization: `Bearer ${customerToken}` }
        });
        (0, vitest_1.expect)(customerSummaryAttempt.statusCode).toBe(403);
    });
});
(0, vitest_1.describe)('MSM backend rate limiting integration', () => {
    const app = (0, app_js_1.buildApp)();
    (0, vitest_1.beforeAll)(async () => {
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('returns 429 when auth login limit is exceeded', async () => {
        let throttledResponse = null;
        for (let index = 0; index < 60; index += 1) {
            const response = await app.inject({
                method: 'POST',
                url: '/api/v1/auth/login',
                payload: {
                    username: `wrong-${index}`,
                    password: 'bad-password'
                }
            });
            if (response.statusCode === 429) {
                throttledResponse = response;
                break;
            }
        }
        (0, vitest_1.expect)(throttledResponse).not.toBeNull();
        (0, vitest_1.expect)(throttledResponse?.statusCode).toBe(429);
        (0, vitest_1.expect)(throttledResponse?.headers['retry-after']).toBeDefined();
        (0, vitest_1.expect)(throttledResponse?.json()).toMatchObject({
            message: 'Too many requests',
            policy: 'auth_login'
        });
    });
});
(0, vitest_1.describe)('MSM purchase initiation rate limiting integration', () => {
    const app = (0, app_js_1.buildApp)();
    (0, vitest_1.beforeAll)(async () => {
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('returns 429 when purchase initiation limit is exceeded', async () => {
        const login = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'admin',
                password: 'change-me'
            }
        });
        (0, vitest_1.expect)(login.statusCode).toBe(200);
        const token = login.json().token;
        let throttledResponse = null;
        for (let index = 0; index < 70; index += 1) {
            const response = await app.inject({
                method: 'POST',
                url: '/api/v1/purchases/initiate',
                headers: { Authorization: `Bearer ${token}` },
                payload: {
                    customerId: '1622913',
                    amount: 500 + index
                }
            });
            if (response.statusCode === 429) {
                throttledResponse = response;
                break;
            }
        }
        (0, vitest_1.expect)(throttledResponse).not.toBeNull();
        (0, vitest_1.expect)(throttledResponse?.statusCode).toBe(429);
        (0, vitest_1.expect)(throttledResponse?.json()).toMatchObject({
            message: 'Too many requests',
            policy: 'purchases_initiate'
        });
    });
});
(0, vitest_1.describe)('MSM management operations rate limiting integration', () => {
    const app = (0, app_js_1.buildApp)();
    (0, vitest_1.beforeAll)(async () => {
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('returns 429 when management operation limit is exceeded', async () => {
        const login = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'admin',
                password: 'change-me'
            }
        });
        (0, vitest_1.expect)(login.statusCode).toBe(200);
        const token = login.json().token;
        let throttledResponse = null;
        for (let index = 0; index < 140; index += 1) {
            const response = await app.inject({
                method: 'POST',
                url: '/api/v1/purchases/retry-pending',
                headers: { Authorization: `Bearer ${token}` },
                payload: { limit: 1 }
            });
            if (response.statusCode === 429) {
                throttledResponse = response;
                break;
            }
        }
        (0, vitest_1.expect)(throttledResponse).not.toBeNull();
        (0, vitest_1.expect)(throttledResponse?.statusCode).toBe(429);
        (0, vitest_1.expect)(throttledResponse?.json()).toMatchObject({
            message: 'Too many requests',
            policy: 'management_ops'
        });
    });
});
(0, vitest_1.describe)('MSM callback rate limiting integration', () => {
    const app = (0, app_js_1.buildApp)();
    (0, vitest_1.beforeAll)(async () => {
        await app.ready();
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
    });
    (0, vitest_1.it)('returns 429 with retry-after and increments callback blocked telemetry', async () => {
        const login = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'admin',
                password: 'change-me'
            }
        });
        (0, vitest_1.expect)(login.statusCode).toBe(200);
        const token = login.json().token;
        const initiated = await app.inject({
            method: 'POST',
            url: '/api/v1/purchases/initiate',
            headers: { Authorization: `Bearer ${token}` },
            payload: { customerId: '1622913', amount: 3000 }
        });
        (0, vitest_1.expect)(initiated.statusCode).toBe(201);
        const purchaseId = initiated.json().id;
        let throttledResponse = null;
        for (let index = 0; index < 140; index += 1) {
            const callbackPayload = {
                purchaseId,
                status: 'confirmed'
            };
            const response = await app.inject({
                method: 'POST',
                url: '/api/v1/payments/callback',
                headers: buildCallbackHeaders(callbackPayload, `callback-burst-${index}`),
                payload: callbackPayload
            });
            if (response.statusCode === 429) {
                throttledResponse = response;
                break;
            }
        }
        (0, vitest_1.expect)(throttledResponse).not.toBeNull();
        (0, vitest_1.expect)(throttledResponse?.statusCode).toBe(429);
        (0, vitest_1.expect)(Number(throttledResponse?.headers['retry-after'] ?? '0')).toBeGreaterThan(0);
        (0, vitest_1.expect)(throttledResponse?.json()).toMatchObject({
            message: 'Too many requests',
            policy: 'callback'
        });
        const metricsResponse = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/rate-limit-metrics',
            headers: { Authorization: `Bearer ${token}` }
        });
        (0, vitest_1.expect)(metricsResponse.statusCode).toBe(200);
        const metricsPayload = metricsResponse.json();
        (0, vitest_1.expect)(metricsPayload.policies.callback.blocked).toBeGreaterThanOrEqual(1);
        (0, vitest_1.expect)(metricsPayload.policies.callback.lastBlockedAt === null ||
            typeof metricsPayload.policies.callback.lastBlockedAt === 'string').toBe(true);
    });
});
