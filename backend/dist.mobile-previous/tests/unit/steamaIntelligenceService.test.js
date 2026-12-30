"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const steamaIntelligenceService_js_1 = require("../../src/services/steamaIntelligenceService.js");
const overview = {
    dataSource: { retrievedAt: '2026-11-27T08:00:00.000Z' },
    meters: [
        {
            providerId: 'meter-1', meterNumber: '0308000187515', name: 'Solar meter', customerName: null,
            assigned: false, operationalRole: 'solar_source', connectivity: 'offline', lastReadingAt: null,
            latestReadingKwh: null, communicationMethod: '', simProvider: ''
        }
    ],
    customers: [
        {
            providerId: 'customer-1', displayName: 'Controlled test customer', accountBalance: 2500
        }
    ],
    warnings: []
};
(0, vitest_1.describe)('SteamaIntelligenceService', () => {
    (0, vitest_1.it)('assembles a read-only capability snapshot without issuing provider writes', async () => {
        const request = vitest_1.vi.fn(async ({ path }) => {
            if (path === '/my-account/')
                return { company_obj: { name: 'MicroAccess' }, can_read: true, can_create: false };
            if (path === '/sites/')
                return { results: [{ id: 'site-1', name: 'Na-Aka Hub' }] };
            if (path === '/alerts/')
                return { results: [{ id: 'alert-1', name: 'Offline meter' }] };
            if (path === '/reports/')
                return { results: [{ id: 'report-1', name: 'Meter report' }] };
            if (path.includes('availability-hours') || path.includes('/sites/site-1/') || path.startsWith('/stats/')) {
                return { results: [{ timestamp: '2026-11-27T00:00:00.000Z', value: 1 }] };
            }
            return { results: [] };
        });
        const operations = { getOverview: vitest_1.vi.fn().mockResolvedValue(overview) };
        const requester = { request };
        const service = new steamaIntelligenceService_js_1.SteamaIntelligenceService(requester, operations, 60_000);
        const result = await service.getSnapshot(true, 30);
        (0, vitest_1.expect)(result.scope.companyName).toBe('MicroAccess');
        (0, vitest_1.expect)(result.summary.providerAlerts).toBe(1);
        (0, vitest_1.expect)(result.summary.providerReports).toBe(1);
        (0, vitest_1.expect)(result.onboarding.needsAttention).toBe(1);
        (0, vitest_1.expect)(result.writeReadiness.providerWritesEnabled).toBe(false);
        (0, vitest_1.expect)(request).toHaveBeenCalled();
        (0, vitest_1.expect)(request.mock.calls.every(([call]) => !['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(call.method ?? 'GET')))).toBe(true);
    });
    (0, vitest_1.it)('keeps each evidence window separate and shares concurrent requests for the same window', async () => {
        const operations = { getOverview: vitest_1.vi.fn().mockResolvedValue(overview) };
        const request = vitest_1.vi.fn().mockResolvedValue({ results: [] });
        const service = new steamaIntelligenceService_js_1.SteamaIntelligenceService({ request }, operations, 60_000);
        const [weekly, concurrent] = await Promise.all([service.getSnapshot(false, 7), service.getSnapshot(false, 7)]);
        const quarterly = await service.getSnapshot(false, 90);
        const cached = await service.getSnapshot(false, 7);
        const windowLength = ({ from, to }) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
        (0, vitest_1.expect)(concurrent).toBe(weekly);
        (0, vitest_1.expect)(windowLength(weekly.dataSource.range)).toBe(7);
        (0, vitest_1.expect)(windowLength(quarterly.dataSource.range)).toBe(90);
        (0, vitest_1.expect)(cached.dataSource).toMatchObject({ range: weekly.dataSource.range, cached: true });
        (0, vitest_1.expect)(operations.getOverview).toHaveBeenCalledTimes(2);
    });
    (0, vitest_1.it)('prepares but never executes a controlled payment test', async () => {
        const operations = { getOverview: vitest_1.vi.fn().mockResolvedValue(overview) };
        const service = new steamaIntelligenceService_js_1.SteamaIntelligenceService({ request: vitest_1.vi.fn() }, operations);
        const result = await service.preparePaymentTest({
            customerId: 'customer-1',
            amountNgn: 500,
            reference: 'MSM-TEST-20261127-001',
            expectedStartingBalanceNgn: 2500,
            approvalReference: 'MD approval 2026-11-27'
        });
        (0, vitest_1.expect)(result.executable).toBe(false);
        (0, vitest_1.expect)(result.readyForApproval).toBe(true);
        (0, vitest_1.expect)(result.requestPreview).toEqual({
            method: 'POST',
            path: '/customers/customer-1/transactions/',
            body: { amount: '500.00', category: 'PAY', reference: 'MSM-TEST-20261127-001' }
        });
    });
});
