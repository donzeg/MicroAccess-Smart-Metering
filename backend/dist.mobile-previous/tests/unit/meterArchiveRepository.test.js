"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const inMemoryMeterArchiveRepository_js_1 = require("../../src/repositories/inMemoryMeterArchiveRepository.js");
(0, vitest_1.describe)('InMemoryMeterArchiveRepository', () => {
    (0, vitest_1.it)('retains old readings idempotently and combines register and interval sources', async () => {
        const repository = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
        const timestamp = '2026-06-01T10:00:00.000Z';
        await repository.upsertReadings([
            {
                source: 'utility_reading',
                intervalStart: '2026-06-01T09:00:00.000Z',
                timestamp,
                readingKwh: 1200,
                usageKwh: 7,
                anomalous: false,
                meterId: '1',
                meterNumber: 'MTR-001',
                customerId: '10',
                customerName: 'Ground Floor -01 Tenant'
            },
            {
                source: 'meter_directive',
                intervalStart: '2026-06-01T09:00:00.000Z',
                timestamp,
                readingKwh: null,
                usageKwh: 8,
                anomalous: false,
                meterId: '1',
                meterNumber: 'MTR-001',
                customerId: '10',
                customerName: 'Ground Floor -01 Tenant'
            }
        ]);
        await repository.upsertReadings([
            {
                source: 'utility_reading',
                intervalStart: '2026-06-01T09:00:00.000Z',
                timestamp,
                readingKwh: 1200,
                usageKwh: 7,
                anomalous: false,
                meterId: '1',
                meterNumber: 'MTR-001',
                customerId: '10',
                customerName: 'Ground Floor -01 Tenant'
            }
        ]);
        await (0, vitest_1.expect)(repository.listMeterReadings('1')).resolves.toEqual([
            vitest_1.expect.objectContaining({ timestamp, readingKwh: 1200, usageKwh: 8 })
        ]);
        await (0, vitest_1.expect)(repository.latestUsageRecordedAt('1')).resolves.toBe(timestamp);
        await (0, vitest_1.expect)(repository.listRegisterReadings('1', '2026-06-02T00:00:00.000Z', '2026-06-03T00:00:00.000Z')).resolves.toEqual([{ timestamp, readingKwh: 1200, anomalous: false }]);
        await (0, vitest_1.expect)(repository.getSyncStatus(true)).resolves.toMatchObject({ totalArchivedReadings: 2 });
    });
    (0, vitest_1.it)('retains the latest successful operational snapshot independently from provider availability', async () => {
        const repository = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
        const retrievedAt = '2026-11-13T21:00:00.000Z';
        await repository.saveOperationalSnapshot('overview', { totalMeters: 31 }, retrievedAt);
        await (0, vitest_1.expect)(repository.getOperationalSnapshot('overview')).resolves.toEqual({
            value: { totalMeters: 31 },
            retrievedAt
        });
    });
    (0, vitest_1.it)('retains normalized provider transactions idempotently for long-term reporting', async () => {
        const repository = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
        const transaction = {
            providerId: 'uch-101',
            timestamp: '2026-11-14T08:03:00.000Z',
            category: 'UCH',
            amount: -1218,
            accountBalance: -2436,
            customerId: '1638023',
            meterNumber: '0179250930999',
            reference: 'provider-ledger-entry'
        };
        await repository.upsertTransactions([transaction]);
        await repository.upsertTransactions([transaction]);
        await (0, vitest_1.expect)(repository.listTransactions('UCH', '2026-11-14T00:00:00.000Z', '2026-11-15T00:00:00.000Z')).resolves.toEqual([transaction]);
        await (0, vitest_1.expect)(repository.latestTransactionAt('UCH')).resolves.toBe(transaction.timestamp);
        await (0, vitest_1.expect)(repository.getTransactionSyncCursor('UCH')).resolves.toBeNull();
        await repository.saveTransactionSyncCursor('UCH', '2026-11-14T09:00:00.000Z');
        await (0, vitest_1.expect)(repository.getTransactionSyncCursor('UCH')).resolves.toBe('2026-11-14T09:00:00.000Z');
        await (0, vitest_1.expect)(repository.getSyncStatus(true)).resolves.toMatchObject({ totalArchivedTransactions: 1 });
    });
});
