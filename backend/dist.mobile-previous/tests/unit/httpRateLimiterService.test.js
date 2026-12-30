"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const httpRateLimiterService_js_1 = require("../../src/services/httpRateLimiterService.js");
(0, vitest_1.describe)('HttpRateLimiterService', () => {
    (0, vitest_1.it)('allows requests within fixed window limit and rejects excess', () => {
        const service = new httpRateLimiterService_js_1.HttpRateLimiterService();
        const first = service.consume('k', 2, 60000);
        const second = service.consume('k', 2, 60000);
        const third = service.consume('k', 2, 60000);
        (0, vitest_1.expect)(first.allowed).toBe(true);
        (0, vitest_1.expect)(second.allowed).toBe(true);
        (0, vitest_1.expect)(third.allowed).toBe(false);
        (0, vitest_1.expect)(third.retryAfterSeconds).toBeGreaterThan(0);
    });
    (0, vitest_1.it)('resets counter after window elapsed', () => {
        const nowSpy = vitest_1.vi.spyOn(Date, 'now');
        nowSpy.mockReturnValue(1000);
        const service = new httpRateLimiterService_js_1.HttpRateLimiterService();
        service.consume('k', 1, 1000);
        nowSpy.mockReturnValue(2100);
        const nextWindow = service.consume('k', 1, 1000);
        (0, vitest_1.expect)(nextWindow.allowed).toBe(true);
        nowSpy.mockRestore();
    });
});
