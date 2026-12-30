"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const steamaReadingSyncWorker_js_1 = require("../../src/workers/steamaReadingSyncWorker.js");
(0, vitest_1.describe)('SteamaReadingSyncWorker', () => {
    (0, vitest_1.afterEach)(() => {
        vitest_1.vi.useRealTimers();
    });
    (0, vitest_1.it)('starts an immediate archive cycle and repeats on the configured interval', async () => {
        vitest_1.vi.useFakeTimers();
        const synchronizeArchive = vitest_1.vi.fn().mockResolvedValue({
            readingsObserved: 4,
            readingsStored: 4,
            statusesObserved: 2,
            statusesStored: 2
        });
        const worker = new steamaReadingSyncWorker_js_1.SteamaReadingSyncWorker({
            enabled: true,
            intervalMs: 1_000,
            maxIntervalMs: 8_000,
            service: { synchronizeArchive },
            logger: { info: vitest_1.vi.fn(), warn: vitest_1.vi.fn(), error: vitest_1.vi.fn() }
        });
        worker.start();
        await vitest_1.vi.advanceTimersByTimeAsync(0);
        (0, vitest_1.expect)(synchronizeArchive).toHaveBeenCalledTimes(1);
        await vitest_1.vi.advanceTimersByTimeAsync(1_000);
        (0, vitest_1.expect)(synchronizeArchive).toHaveBeenCalledTimes(2);
        worker.stop();
    });
    (0, vitest_1.it)('backs off after a provider failure and retries', async () => {
        vitest_1.vi.useFakeTimers();
        const synchronizeArchive = vitest_1.vi
            .fn()
            .mockRejectedValueOnce(new Error('provider_timeout'))
            .mockResolvedValueOnce({ readingsObserved: 0, readingsStored: 0, statusesObserved: 0, statusesStored: 0 });
        const logger = { info: vitest_1.vi.fn(), warn: vitest_1.vi.fn(), error: vitest_1.vi.fn() };
        const worker = new steamaReadingSyncWorker_js_1.SteamaReadingSyncWorker({
            enabled: true,
            intervalMs: 1_000,
            maxIntervalMs: 8_000,
            service: { synchronizeArchive },
            logger
        });
        worker.start();
        await vitest_1.vi.advanceTimersByTimeAsync(0);
        (0, vitest_1.expect)(synchronizeArchive).toHaveBeenCalledTimes(1);
        await vitest_1.vi.advanceTimersByTimeAsync(2_000);
        (0, vitest_1.expect)(synchronizeArchive).toHaveBeenCalledTimes(2);
        (0, vitest_1.expect)(logger.warn).toHaveBeenCalled();
        worker.stop();
    });
});
