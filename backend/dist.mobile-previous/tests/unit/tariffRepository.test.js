"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const inMemoryTariffRepository_js_1 = require("../../src/repositories/inMemoryTariffRepository.js");
(0, vitest_1.describe)('InMemoryTariffRepository', () => {
    (0, vitest_1.it)('retains an effective-dated history when the provider tariff changes', async () => {
        const repository = new inMemoryTariffRepository_js_1.InMemoryTariffRepository();
        const bootstrap = await repository.ensureBootstrap({
            scopeKey: 'na-aka-hub',
            tariffBand: 'A',
            retailNgnPerKwh: 209.5,
            effectiveFrom: '2025-12-31T23:00:00.000Z',
            observedAt: '2026-11-15T08:00:00.000Z'
        });
        const confirmed = await repository.observeProviderTariff({
            scopeKey: 'na-aka-hub',
            tariffBand: 'A',
            retailNgnPerKwh: 209.5,
            providerCustomerCount: 20,
            observedAt: '2026-11-15T08:05:00.000Z'
        });
        const changed = await repository.observeProviderTariff({
            scopeKey: 'na-aka-hub',
            tariffBand: 'A',
            retailNgnPerKwh: 250,
            providerCustomerCount: 20,
            observedAt: '2026-12-01T00:00:00.000Z'
        });
        const versions = await repository.listForRange('na-aka-hub', '2026-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');
        (0, vitest_1.expect)(confirmed.id).toBe(bootstrap.id);
        (0, vitest_1.expect)(confirmed.providerCustomerCount).toBe(20);
        (0, vitest_1.expect)(changed).toMatchObject({ retailNgnPerKwh: 250, source: 'steama_observation' });
        (0, vitest_1.expect)(versions).toHaveLength(2);
        (0, vitest_1.expect)(versions[0]).toMatchObject({
            retailNgnPerKwh: 209.5,
            effectiveFrom: '2025-12-31T23:00:00.000Z',
            effectiveTo: '2026-12-01T00:00:00.000Z'
        });
        (0, vitest_1.expect)(await repository.getCurrent('na-aka-hub')).toMatchObject({ retailNgnPerKwh: 250 });
    });
});
