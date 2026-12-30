"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const steamaReadOnlyClient_js_1 = require("../../src/services/steamaReadOnlyClient.js");
const buildClient = () => new steamaReadOnlyClient_js_1.SteamaReadOnlyClient({
    baseUrl: 'https://api.steama.co',
    tokenPath: '/get-token/',
    username: 'service-user',
    password: 'service-password',
    timeoutMs: 5_000,
    requestsPerSecond: 1_000,
    tokenTtlMs: 60_000
});
(0, vitest_1.afterEach)(() => {
    vitest_1.vi.unstubAllGlobals();
});
(0, vitest_1.describe)('SteamaReadOnlyClient', () => {
    (0, vitest_1.it)('authenticates internally and sends an authorized GET with encoded query values', async () => {
        const fetchMock = vitest_1.vi
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'secret-token' }), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ count: 31 }), { status: 200 }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        const result = await buildClient().request({
            path: '/meters/',
            query: { site: 'Abuja plaza', active: true }
        });
        (0, vitest_1.expect)(result).toEqual({ count: 31 });
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledTimes(2);
        (0, vitest_1.expect)(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' });
        (0, vitest_1.expect)(String(fetchMock.mock.calls[1][0])).toBe('https://api.steama.co/meters/?site=Abuja+plaza&active=true');
        (0, vitest_1.expect)(fetchMock.mock.calls[1][1]).toMatchObject({
            method: 'GET',
            headers: {
                Authorization: 'Token secret-token',
                Accept: 'application/json'
            }
        });
    });
    (0, vitest_1.it)('blocks mutation methods before authentication or a network call', async () => {
        const fetchMock = vitest_1.vi.fn();
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        const client = buildClient();
        await (0, vitest_1.expect)(client.request({ method: 'POST', path: '/customers/' })).rejects.toMatchObject({
            code: 'method_not_allowed'
        });
        (0, vitest_1.expect)(fetchMock).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('blocks absolute and cross-origin paths before authentication', async () => {
        const fetchMock = vitest_1.vi.fn();
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, vitest_1.expect)(buildClient().request({ path: 'https://example.com/meters/' })).rejects.toBeInstanceOf(steamaReadOnlyClient_js_1.SteamaReadOnlyError);
        (0, vitest_1.expect)(fetchMock).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('refreshes a rejected token once and does not expose provider response content in the error', async () => {
        const fetchMock = vitest_1.vi
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'first-token' }), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired secret details' }), { status: 401 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'second-token' }), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'private upstream content' }), { status: 503 }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        let thrown;
        try {
            await buildClient().request({ path: '/meters/' });
        }
        catch (error) {
            thrown = error;
        }
        (0, vitest_1.expect)(thrown).toMatchObject({
            code: 'provider_http_error',
            status: 503,
            requestPath: '/meters/'
        });
        (0, vitest_1.expect)(String(thrown)).not.toContain('private upstream content');
        (0, vitest_1.expect)(String(thrown)).not.toContain('expired secret details');
    });
    (0, vitest_1.it)('retries a rate-limited read with bounded backoff', async () => {
        const fetchMock = vitest_1.vi
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'secret-token' }), { status: 200 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'slow down' }), { status: 429 }))
            .mockResolvedValueOnce(new Response(JSON.stringify({ count: 31 }), { status: 200 }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        const result = await buildClient().request({ path: '/meters/' });
        (0, vitest_1.expect)(result).toEqual({ count: 31 });
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledTimes(3);
    });
});
