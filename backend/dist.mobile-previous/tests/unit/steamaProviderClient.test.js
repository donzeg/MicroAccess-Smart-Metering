"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const providerClient_js_1 = require("../../src/services/providerClient.js");
const options = {
    baseUrl: 'https://api.steama.test',
    tokenPath: '/token-auth/',
    username: 'tenant-user',
    password: 'tenant-password',
    timeoutMs: 5_000,
    requestsPerSecond: 1000
};
(0, vitest_1.describe)('SteamaProviderClient', () => {
    (0, vitest_1.afterEach)(() => vitest_1.vi.unstubAllGlobals());
    (0, vitest_1.it)('posts a PAY transaction using the documented amount and reference fields', async () => {
        const fetchMock = vitest_1.vi.fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'secret-token' }), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'transaction-42' }), { status: 201 }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        const client = new providerClient_js_1.SteamaProviderClient(options);
        const result = await client.postCustomerCredit({ customerId: 'customer 1', amount: 250.5, idempotencyKey: 'MSM-TEST-001' });
        (0, vitest_1.expect)(result).toMatchObject({ status: 'success', providerReference: 'transaction-42' });
        (0, vitest_1.expect)(fetchMock).toHaveBeenNthCalledWith(2, 'https://api.steama.test/customers/customer%201/transactions/', vitest_1.expect.objectContaining({
            method: 'POST',
            headers: vitest_1.expect.objectContaining({ 'Idempotency-Key': 'MSM-TEST-001' }),
            body: JSON.stringify({ amount: '250.50', category: 'PAY', reference: 'MSM-TEST-001' })
        }));
    });
    (0, vitest_1.it)('marks a server failure as uncertain so it is reconciled before retry', async () => {
        const fetchMock = vitest_1.vi.fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'secret-token' }), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'temporarily unavailable' }), { status: 503 }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        const result = await new providerClient_js_1.SteamaProviderClient(options).postCustomerCredit({
            customerId: 'customer-1', amount: 100, idempotencyKey: 'MSM-TEST-002'
        });
        (0, vitest_1.expect)(result.status).toBe('failed');
        (0, vitest_1.expect)(result.reason).toContain('credit_uncertain:http_503');
    });
});
