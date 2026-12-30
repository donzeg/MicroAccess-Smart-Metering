"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const pendingCreditRetryWorker_js_1 = require("../../src/workers/pendingCreditRetryWorker.js");
(0, vitest_1.describe)('PendingCreditRetryWorker', () => {
    (0, vitest_1.afterEach)(() => {
        vitest_1.vi.useRealTimers();
    });
    (0, vitest_1.it)('runs retry cycles on schedule when enabled', async () => {
        vitest_1.vi.useFakeTimers();
        const retryPendingCredits = vitest_1.vi.fn().mockResolvedValue({ attempted: 1, credited: 1, failed: 0, failureReasons: {} });
        const logger = {
            info: vitest_1.vi.fn(),
            warn: vitest_1.vi.fn(),
            error: vitest_1.vi.fn()
        };
        const worker = new pendingCreditRetryWorker_js_1.PendingCreditRetryWorker({
            enabled: true,
            intervalMs: 1000,
            batchLimit: 10,
            maxConsecutiveFailures: 3,
            backoffMultiplier: 2,
            maxIntervalMs: 8000,
            purchaseService: { retryPendingCredits },
            logger
        });
        worker.start();
        await vitest_1.vi.advanceTimersByTimeAsync(1000);
        (0, vitest_1.expect)(retryPendingCredits).toHaveBeenCalledTimes(1);
        worker.stop();
    });
    (0, vitest_1.it)('applies backoff when retry cycle fails', async () => {
        vitest_1.vi.useFakeTimers();
        const retryPendingCredits = vitest_1.vi
            .fn()
            .mockRejectedValueOnce(new Error('first_failure'))
            .mockResolvedValueOnce({ attempted: 0, credited: 0, failed: 0, failureReasons: {} });
        const logger = {
            info: vitest_1.vi.fn(),
            warn: vitest_1.vi.fn(),
            error: vitest_1.vi.fn()
        };
        const worker = new pendingCreditRetryWorker_js_1.PendingCreditRetryWorker({
            enabled: true,
            intervalMs: 1000,
            batchLimit: 10,
            maxConsecutiveFailures: 2,
            backoffMultiplier: 2,
            maxIntervalMs: 8000,
            purchaseService: { retryPendingCredits },
            logger
        });
        worker.start();
        await vitest_1.vi.advanceTimersByTimeAsync(1000);
        (0, vitest_1.expect)(retryPendingCredits).toHaveBeenCalledTimes(1);
        await vitest_1.vi.advanceTimersByTimeAsync(2000);
        (0, vitest_1.expect)(retryPendingCredits).toHaveBeenCalledTimes(2);
        (0, vitest_1.expect)(logger.warn).toHaveBeenCalled();
        worker.stop();
    });
});
