"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
(0, vitest_1.describe)('Phase 1 read-only safety mode', () => {
    let app;
    let managementToken = '';
    const previousMode = process.env.MSM_OPERATION_MODE;
    const previousStorageMode = process.env.STORAGE_MODE;
    (0, vitest_1.beforeAll)(async () => {
        process.env.MSM_OPERATION_MODE = 'phase1_read_only';
        process.env.STORAGE_MODE = 'in_memory';
        vitest_1.vi.resetModules();
        const module = await import('../../src/app.js');
        app = module.buildApp();
        await app.ready();
        const login = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'admin',
                password: 'change-me'
            }
        });
        (0, vitest_1.expect)(login.statusCode).toBe(200);
        managementToken = login.json().token;
    });
    (0, vitest_1.afterAll)(async () => {
        await app.close();
        if (previousMode === undefined) {
            delete process.env.MSM_OPERATION_MODE;
        }
        else {
            process.env.MSM_OPERATION_MODE = previousMode;
        }
        if (previousStorageMode === undefined) {
            delete process.env.STORAGE_MODE;
        }
        else {
            process.env.STORAGE_MODE = previousStorageMode;
        }
    });
    (0, vitest_1.it)('reports read-only capabilities without enabling provider mutations', async () => {
        const health = await app.inject({ method: 'GET', url: '/health' });
        (0, vitest_1.expect)(health.statusCode).toBe(200);
        (0, vitest_1.expect)(health.json()).toMatchObject({
            operationMode: 'phase1_read_only',
            providerMutationsEnabled: false
        });
        const capabilities = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/runtime-capabilities',
            headers: { Authorization: `Bearer ${managementToken}` }
        });
        (0, vitest_1.expect)(capabilities.statusCode).toBe(200);
        (0, vitest_1.expect)(capabilities.json()).toMatchObject({
            operationMode: 'phase1_read_only',
            customerSelfServiceEnabled: false,
            providerCreditEnabled: false,
            providerDirectivesEnabled: false
        });
    });
    (0, vitest_1.it)('does not register legacy payment, provider-credit or manual-reading routes', async () => {
        const requests = [
            { method: 'POST', url: '/api/v1/purchases/initiate', payload: { customerId: 'test', amount: 1 } },
            {
                method: 'POST',
                url: '/api/v1/purchases/00000000-0000-4000-8000-000000000000/credit-provider',
                payload: {}
            },
            { method: 'POST', url: '/api/v1/meters/test/readings', payload: { readingKwh: 1 } }
        ];
        for (const request of requests) {
            const response = await app.inject({
                ...request,
                headers: { Authorization: `Bearer ${managementToken}` }
            });
            (0, vitest_1.expect)(response.statusCode).toBe(404);
        }
    });
    (0, vitest_1.it)('keeps the live operations route explicit when provider credentials are not configured', async () => {
        const response = await app.inject({
            method: 'GET',
            url: '/api/v1/ops/steama/overview',
            headers: { Authorization: `Bearer ${managementToken}` }
        });
        (0, vitest_1.expect)(response.statusCode).toBe(503);
        (0, vitest_1.expect)(response.json()).toEqual({
            code: 'provider_not_configured',
            message: 'The SteamaCo read-only integration has not been configured.'
        });
    });
    (0, vitest_1.it)('keeps customer self-service disabled', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/login',
            payload: {
                username: 'customer',
                password: 'change-me-customer',
                role: 'customer'
            }
        });
        (0, vitest_1.expect)(response.statusCode).toBe(403);
    });
});
