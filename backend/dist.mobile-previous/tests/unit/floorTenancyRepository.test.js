"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const inMemoryFloorTenancyRepository_js_1 = require("../../src/repositories/inMemoryFloorTenancyRepository.js");
(0, vitest_1.describe)('InMemoryFloorTenancyRepository', () => {
    (0, vitest_1.it)('lets an effective-dated management record replace a provisional provider snapshot', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-12T10:00:00Z'));
        try {
            const repository = new inMemoryFloorTenancyRepository_js_1.InMemoryFloorTenancyRepository();
            await repository.observeProviderPosition({
                providerCustomerId: '100',
                siteKey: 'na-aka-hub',
                floorKey: 'fifth-floor',
                floorLevel: 5,
                positionLabel: 'Fifth Floor · Unit 01',
                providerPositionName: '5th Floor -01',
                mappingEvidence: 'structured_name',
                providerTenantName: 'MicroAccess Corporate Office',
                observedAt: '2026-11-12T09:00:00.000Z'
            });
            const timeline = await repository.recordManagementTenancy({
                providerCustomerId: '100',
                tenantName: 'MicroAccess Corporate Office',
                effectiveFrom: '2026-05-01T00:00:00.000Z',
                evidenceReference: 'signed_lease_2026',
                actorReference: 'sadiq.yusuf'
            });
            (0, vitest_1.expect)(timeline.currentTenantName).toBe('MicroAccess Corporate Office');
            (0, vitest_1.expect)(timeline.currentTenantSource).toBe('management_record');
            (0, vitest_1.expect)(timeline.historyTrackedFrom).toBe('2026-05-01T00:00:00.000Z');
            (0, vitest_1.expect)(timeline.tenancies).toHaveLength(1);
            (0, vitest_1.expect)(timeline.tenancies[0]).toMatchObject({
                source: 'management_record',
                evidenceReference: 'signed_lease_2026',
                effectiveTo: null
            });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('automatically records a later SteamaCo name even when an older local correction exists', async () => {
        const repository = new inMemoryFloorTenancyRepository_js_1.InMemoryFloorTenancyRepository();
        const observation = {
            providerCustomerId: '100',
            siteKey: 'na-aka-hub',
            floorKey: 'fifth-floor',
            floorLevel: 5,
            positionLabel: 'Fifth Floor · Unit 01',
            providerPositionName: '5th Floor -01',
            mappingEvidence: 'structured_name',
            providerTenantName: 'Original Tenant',
            observedAt: '2026-11-12T09:00:00.000Z'
        };
        await repository.observeProviderPosition(observation);
        await repository.recordManagementTenancy({
            providerCustomerId: '100',
            tenantName: 'Approved Tenant',
            effectiveFrom: '2026-11-01T00:00:00.000Z',
            evidenceReference: 'management_confirmation',
            actorReference: 'operator'
        });
        const timeline = await repository.observeProviderPosition({
            ...observation,
            providerTenantName: 'Different Provider Name',
            observedAt: '2026-11-13T09:00:00.000Z'
        });
        (0, vitest_1.expect)(timeline.currentTenantName).toBe('Different Provider Name');
        (0, vitest_1.expect)(timeline.currentTenantSource).toBe('provider_snapshot');
        (0, vitest_1.expect)(timeline.providerTenantName).toBe('Different Provider Name');
        (0, vitest_1.expect)(timeline.providerDrift).toBe(false);
        (0, vitest_1.expect)(timeline.tenancies).toHaveLength(2);
        (0, vitest_1.expect)(timeline.tenancies[0]).toMatchObject({
            tenantName: 'Approved Tenant',
            source: 'management_record',
            effectiveTo: '2026-11-13T09:00:00.000Z'
        });
        (0, vitest_1.expect)(timeline.tenancies[1]).toMatchObject({
            tenantName: 'Different Provider Name',
            source: 'provider_snapshot',
            effectiveFrom: '2026-11-13T09:00:00.000Z',
            effectiveTo: null
        });
    });
});
