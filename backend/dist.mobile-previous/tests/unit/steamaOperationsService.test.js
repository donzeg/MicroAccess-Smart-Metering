"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const inMemoryMeterArchiveRepository_js_1 = require("../../src/repositories/inMemoryMeterArchiveRepository.js");
const inMemoryTariffRepository_js_1 = require("../../src/repositories/inMemoryTariffRepository.js");
const steamaOperationsService_js_1 = require("../../src/services/steamaOperationsService.js");
(0, vitest_1.describe)('SteamaOperationsService', () => {
    (0, vitest_1.it)('returns the newest signed kW readings for the two site sources and preserves the timestamp on provider failure', async () => {
        const now = vitest_1.vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-05T10:30:00Z'));
        let failGrid = false;
        const request = vitest_1.vi.fn().mockImplementation(async ({ path }) => {
            if (path === '/meters/')
                return { results: [
                        { id: 10, reference: 'GRID-10', name: 'Grid bulk', site_name: 'Na-Aka Hub' },
                        { id: 11, reference: 'SOLAR-11', name: 'Solar bulk', site_name: 'Na-Aka Hub' },
                        { id: 12, reference: 'GRID-12', name: 'Grid bulk', site_name: 'Another site' },
                        { id: 13, reference: 'GEN-13', name: 'Generator bulk', site_name: 'Na-Aka Hub' }
                    ] };
            if (path === '/meters/10/metrics/PACT/readings/') {
                if (failGrid)
                    throw new Error('temporarily unavailable');
                return { results: [
                        { timestamp: '2026-12-05T10:25:00Z', reading: '5400' },
                        { timestamp: '2026-12-05T10:20:00Z', reading: 0 },
                        { timestamp: '2026-12-05T11:00:00Z', reading: 9000 }
                    ] };
            }
            if (path === '/meters/11/metrics/PACT/readings/')
                return [
                    { timestamp: '2026-12-05T10:24:00Z', reading: -35 }
                ];
            return { results: [] };
        });
        try {
            const service = new steamaOperationsService_js_1.SteamaOperationsService({ request });
            const power = await service.getSourcePower();
            (0, vitest_1.expect)(power.readings.map(({ sample }) => sample)).toEqual([
                { measuredAt: '2026-12-05T10:25:00.000Z', powerKw: 5.4 },
                { measuredAt: '2026-12-05T10:24:00.000Z', powerKw: -0.035 }
            ]);
            await service.getSourcePower();
            (0, vitest_1.expect)(request.mock.calls.filter(([entry]) => entry.path.includes('/metrics/'))).toHaveLength(2);
            now.mockReturnValue(Date.parse('2026-12-05T10:31:00Z'));
            failGrid = true;
            const after = await service.getSourcePower();
            (0, vitest_1.expect)(after.readings[0]).toMatchObject({ status: 'unavailable', sample: power.readings[0].sample });
        }
        finally {
            now.mockRestore();
        }
    });
    (0, vitest_1.it)('archives five-minute source readings, sums complete hours and excludes partial hours from matched readings', async () => {
        const now = vitest_1.vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-05T04:30:00Z'));
        const start = Date.parse('2026-12-05T00:00:00Z');
        const readings = Array.from({ length: 23 }, (_, index) => ({
            timestamp: new Date(start + (index + 1) * 300_000 + 10_000).toISOString(),
            data: { usage_amount: 0.125 }
        }));
        const prior = { timestamp: '2026-12-05T00:00:05Z', data: { usage_amount: 4 } };
        const duplicate = { timestamp: '2026-12-05T00:05:01Z', data: { usage_amount: 99 } };
        const request = vitest_1.vi.fn().mockImplementation(async ({ path }) => {
            if (path === '/meters/')
                return { results: [
                        { id: 10, reference: '0308000187523', name: 'Grid bulk', site_name: 'Na-Aka Hub' }
                    ] };
            if (path === '/meters/10/directives/')
                return { results: [prior, duplicate, ...readings] };
            return { results: [] };
        });
        try {
            const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
            await archive.upsertReadings(Array.from({ length: 25 }, (_, index) => ({
                meterId: '10', meterNumber: '0308000187523', customerId: null, customerName: null,
                timestamp: new Date(start + index * 300_000 + 10_000).toISOString(), intervalStart: null,
                readingKwh: 100 + index * 0.125, usageKwh: null, anomalous: false, source: 'utility_reading'
            })));
            const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                meterArchiveRepository: archive, gridSourceIncludesGenerator: false,
                sourceReadingCadences: [{ meterNumber: '0308000187523', minutes: 5, from: '2026-12-05T00:00:00Z' }]
            });
            const result = await service.getEnergyMix('hourly', true, { from: '2026-12-05', to: '2026-12-05' });
            const hour = (from) => result.hourlyProfile?.find(row => row.from === from);
            (0, vitest_1.expect)(hour('2026-12-04T23:00:00.000Z')?.gridKwh).toBe(4);
            (0, vitest_1.expect)(hour('2026-12-05T00:00:00.000Z')?.gridKwh).toBe(1.5);
            (0, vitest_1.expect)(hour('2026-12-05T01:00:00.000Z')?.gridKwh).toBeNull();
            (0, vitest_1.expect)(result.summary.gridKwh).toBe(7);
            (0, vitest_1.expect)(result.summary.registerRecoveredKwh).toBe(0.12);
            const stored = await archive.listUsageIntervals('10', new Date(start).toISOString(), new Date(start + 3_600_000).toISOString());
            (0, vitest_1.expect)(stored).toHaveLength(12);
            (0, vitest_1.expect)(stored.every(row => row.usageKwh === 0.125)).toBe(true);
            const intervals = await service.getSourceIntervals();
            (0, vitest_1.expect)(intervals.meters[0]).toMatchObject({ status: 'available', interval: {
                    from: '2026-12-05T00:00:00.000Z', to: '2026-12-05T01:00:00.000Z', kwh: 1.5, sharedSupply: false
                } });
        }
        finally {
            now.mockRestore();
        }
    });
    (0, vitest_1.it)('keeps each bulk meter interval separate and distinguishes zero, missing data and outages', async () => {
        const now = vitest_1.vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-05T10:30:00Z'));
        const request = vitest_1.vi.fn().mockImplementation(async ({ path }) => {
            if (path === '/meters/')
                return { results: [
                        { id: 10, reference: 'GRID-10', name: 'Grid bulk' },
                        { id: 11, reference: 'GRID-11', name: 'Grid bulk' },
                        { id: 12, reference: 'GEN-12', name: 'Generator bulk' },
                        { id: 13, reference: 'SOLAR-13', name: 'Solar bulk' },
                        { id: 14, reference: 'BULK-14', name: 'Distribution bulk' }
                    ] };
            if (path === '/meters/10/directives/')
                return { results: [
                        { timestamp: '2026-12-05T11:00:02Z', data: { usage_amount: 10 } },
                        { timestamp: '2026-12-05T10:00:02Z', data: { usage_amount: 0 } }
                    ] };
            if (path === '/meters/11/directives/')
                return { results: [
                        { timestamp: '2026-12-05T09:00:02Z', data: { usage_amount: 2.5 } }
                    ] };
            if (path === '/meters/13/directives/')
                throw new Error('provider unavailable');
            if (path === '/meters/14/directives/')
                return { results: [
                        { timestamp: '2026-12-05T10:00:02Z', data: { usage_amount: 9 } }
                    ] };
            return { results: [] };
        });
        try {
            const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, { dedicatedGridFrom: '2026-12-05T09:00:00Z' });
            const intervals = await service.getSourceIntervals();
            (0, vitest_1.expect)(intervals.to).toBe('2026-12-05T10:00:00.000Z');
            (0, vitest_1.expect)(intervals.meters).toEqual(vitest_1.expect.arrayContaining([
                vitest_1.expect.objectContaining({ providerId: '10', status: 'available', interval: {
                        from: '2026-12-05T09:00:00.000Z', to: '2026-12-05T10:00:00.000Z', kwh: 0, sharedSupply: false
                    } }),
                vitest_1.expect.objectContaining({ providerId: '11', status: 'available', interval: {
                        from: '2026-12-05T08:00:00.000Z', to: '2026-12-05T09:00:00.000Z', kwh: 2.5, sharedSupply: true
                    } }),
                vitest_1.expect.objectContaining({ providerId: '12', status: 'missing', interval: null }),
                vitest_1.expect.objectContaining({ providerId: '13', status: 'unavailable', interval: null }),
                vitest_1.expect.objectContaining({ providerId: '14', status: 'available', interval: vitest_1.expect.objectContaining({ kwh: 9 }) })
            ]));
            (0, vitest_1.expect)(await service.getSourceIntervals()).toBe(intervals);
        }
        finally {
            now.mockRestore();
        }
    });
    (0, vitest_1.it)('normalizes live provider records without treating relay state as connectivity', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/') {
                return Promise.resolve({
                    count: 3,
                    results: [
                        {
                            id: 1,
                            reference: '0308000187515',
                            meter_type: 100,
                            meter_type_name: 'DS3100',
                            offline_duration_status: 'Online',
                            connection_is_on: false,
                            latest_meter_reading: '31370.25',
                            customer: 10,
                            customer_name: 'Solar source',
                            communication_method_name: 'GPRS',
                            sim_card_network_provider_name: 'Jersey Telecom',
                            critical_error_reported: false,
                            lid_tamper_detection_reported: false
                        },
                        {
                            id: 2,
                            reference: '0179250930205',
                            meter_type_name: 'DS3600',
                            offline_duration_status: 'Offline (9 days)',
                            connection_is_on: true
                        },
                        {
                            id: 3,
                            reference: '0179250930189',
                            meter_type_name: 'DS3600',
                            offline_duration_status: 'Never Online'
                        }
                    ]
                });
            }
            if (path === '/customers/') {
                return Promise.resolve({
                    count: 2,
                    results: [
                        { id: 10, first_name: 'Solar', last_name: 'Source', meters_url: '/customers/10/meters/' },
                        { id: 11, first_name: 'Unassigned', last_name: 'Account' }
                    ]
                });
            }
            return Promise.resolve({ count: 1, results: [{ id: 20, name: 'Na-Aka Hub' }] });
        });
        const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000);
        const overview = await service.getOverview();
        (0, vitest_1.expect)(overview.summary).toMatchObject({
            totalMeters: 3,
            onlineMeters: 1,
            neverOnlineMeters: 1,
            assignedMeters: 1,
            unassignedMeters: 2,
            totalCustomers: 2,
            customersWithoutMeter: 1,
            totalSites: 1
        });
        (0, vitest_1.expect)(overview.meters[0]).toMatchObject({
            operationalRole: 'solar_source',
            connectivity: 'online',
            relayOn: false,
            latestReadingKwh: 31370.25,
            model: 'DS3100',
            communicationMethod: 'GPRS',
            simProvider: 'Jersey Telecom',
            criticalError: false,
            lidTamper: false
        });
        (0, vitest_1.expect)(overview.customers[0].assignedMeterNumber).toBe('0308000187515');
        (0, vitest_1.expect)(overview.meters[1]).toMatchObject({
            operationalRole: 'customer_load',
            roleEvidence: 'model_rule',
            connectivity: 'offline',
            freshnessBucket: 'eight_to_fourteen_days',
            relayOn: true
        });
        (0, vitest_1.expect)(overview.exceptions.map((item) => item.key)).toContain('never_online');
    });
    (0, vitest_1.it)('caches the overview and only refreshes when requested', async () => {
        const request = vitest_1.vi.fn().mockResolvedValue({ count: 0, results: [] });
        const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000);
        await service.getOverview();
        const cached = await service.getOverview();
        await service.getOverview(true);
        (0, vitest_1.expect)(cached.dataSource.cached).toBe(true);
        (0, vitest_1.expect)(request).toHaveBeenCalledTimes(8);
    });
    (0, vitest_1.it)('supplements the meter register with the newest cumulative reading from the reading window', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/') {
                return Promise.resolve({
                    count: 2,
                    results: [
                        { id: 1, reference: '0308000187515', name: 'Solar meter', offline_duration_status: 'Online' },
                        { id: 2, reference: 'MTR-NO-READING', name: 'Customer meter', offline_duration_status: 'Online' }
                    ]
                });
            }
            if (path === '/customers/')
                return Promise.resolve({ count: 0, results: [] });
            if (path === '/sites/')
                return Promise.resolve({ count: 1, results: [{ id: 20 }] });
            if (path === '/sites/20/utilities/')
                return Promise.resolve({ count: 1, results: [{ id: 5 }] });
            if (path === '/sites/20/utilities/5/readings/') {
                return Promise.resolve({
                    count: 3,
                    results: [
                        { timestamp: '2026-11-13T19:00:00Z', meter: 1, meter_reference: '0308000187515', reading: 31817, usage_amount: 27 },
                        { timestamp: '2026-11-13T20:00:00Z', meter: 1, meter_reference: '0308000187515', reading: 31822, usage_amount: 5 },
                        { timestamp: '2026-11-13T21:00:00Z', meter: 1, meter_reference: '0308000187515', reading: 31822, usage_amount: 0 }
                    ]
                });
            }
            throw new Error(`unexpected_path:${path}`);
        });
        const overview = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getOverview();
        (0, vitest_1.expect)(overview.meters[0].latestReadingKwh).toBe(31822);
        (0, vitest_1.expect)(overview.meters[1].latestReadingKwh).toBeNull();
        (0, vitest_1.expect)(overview.warnings).not.toContain('meter_readings_unavailable');
    });
    (0, vitest_1.it)('keeps the meter register available when the optional reading window cannot be loaded', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/') {
                return Promise.resolve({ count: 1, results: [{ id: 1, reference: 'MTR-001', offline_duration_status: 'Online' }] });
            }
            if (path === '/customers/')
                return Promise.resolve({ count: 0, results: [] });
            if (path === '/sites/')
                return Promise.reject(new Error('provider_sites_unavailable'));
            throw new Error(`unexpected_path:${path}`);
        });
        const overview = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getOverview();
        (0, vitest_1.expect)(overview.meters[0].latestReadingKwh).toBeNull();
        (0, vitest_1.expect)(overview.warnings).toContain('meter_readings_unavailable');
    });
    (0, vitest_1.it)('reconciles a customer-side meter assignment when the meter omits its customer', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/') {
                return Promise.resolve({
                    count: 1,
                    results: [
                        {
                            id: 1,
                            reference: '0179250930205',
                            meter_type_name: 'DS3600',
                            offline_duration_status: 'Online'
                        }
                    ]
                });
            }
            if (path === '/customers/') {
                return Promise.resolve({
                    count: 1,
                    results: [
                        {
                            id: 10,
                            first_name: '5th Floor -01',
                            last_name: 'Tenant Account',
                            meter_number: '017925093 0205'
                        }
                    ]
                });
            }
            return Promise.resolve({ count: 1, results: [{ id: 20, name: 'Na-Aka Hub' }] });
        });
        const overview = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getOverview();
        (0, vitest_1.expect)(overview.meters[0]).toMatchObject({
            customerId: '10',
            customerName: '5th Floor -01 Tenant Account',
            assigned: true,
            operationalRole: 'customer_load',
            roleEvidence: 'model_rule'
        });
        (0, vitest_1.expect)(overview.summary).toMatchObject({ assignedMeters: 1, unassignedMeters: 0 });
        (0, vitest_1.expect)(overview.exceptions.map((item) => item.key)).not.toContain('unassigned_meters');
    });
    (0, vitest_1.it)('builds dated meter history from the provider utility reading window', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/1/') {
                return Promise.resolve({ id: 1, reference: 'MTR-001', name: 'Grid source', meter_type_name: 'DS3100' });
            }
            if (path === '/sites/')
                return Promise.resolve({ results: [{ id: 20 }] });
            if (path === '/sites/20/utilities/')
                return Promise.resolve([{ id: 1 }]);
            if (path === '/sites/20/utilities/1/readings/') {
                return Promise.resolve([
                    { timestamp: '2026-11-01T00:00:00Z', meter: 1, meter_reference: 'MTR-001', reading: 100, usage_amount: 0 },
                    { timestamp: '2026-11-01T01:00:00Z', meter: 1, meter_reference: 'MTR-001', reading: 105, usage_amount: 5 }
                ]);
            }
            throw new Error(`unexpected_path:${path}`);
        });
        const history = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getMeterHistory('1');
        (0, vitest_1.expect)(history.coverage).toMatchObject({ readingCount: 2, from: '2026-11-01T00:00:00.000Z', to: '2026-11-01T01:00:00.000Z' });
        (0, vitest_1.expect)(history.summary).toMatchObject({ firstReadingKwh: 100, latestReadingKwh: 105, registerChangeKwh: 5, intervalUsageKwh: 5, anomalyCount: 0 });
    });
    (0, vitest_1.it)('serves retained meter history from the local archive without depending on provider retention', async () => {
        const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
        await archive.upsertReadings([
            {
                source: 'utility_reading',
                intervalStart: '2026-05-01T09:00:00.000Z',
                timestamp: '2026-05-01T10:00:00.000Z',
                readingKwh: 1000,
                usageKwh: 12,
                anomalous: false,
                meterId: '1',
                meterNumber: 'MTR-001',
                customerId: null,
                customerName: null
            }
        ]);
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/1/') {
                return Promise.resolve({ id: 1, reference: 'MTR-001', name: 'Source meter', meter_type_name: 'DS3100' });
            }
            throw new Error(`unexpected_path:${path}`);
        });
        const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
            meterArchiveRepository: archive,
            meterArchiveSyncEnabled: true
        });
        const history = await service.getMeterHistory('1');
        (0, vitest_1.expect)(history.dataSource).toMatchObject({ mode: 'local_archive', scope: 'local_historical_archive' });
        (0, vitest_1.expect)(history.coverage).toMatchObject({ readingCount: 1, from: '2026-05-01T10:00:00.000Z' });
        (0, vitest_1.expect)(history.summary).toMatchObject({ firstReadingKwh: 1000, latestReadingKwh: 1000, intervalUsageKwh: 12 });
        (0, vitest_1.expect)(request).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('serves the last retained operational view without waiting for the provider', async () => {
        const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
        const liveRequest = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/') {
                return Promise.resolve({
                    count: 1,
                    results: [{ id: 1, reference: 'MTR-001', offline_duration_status: 'Online' }]
                });
            }
            return Promise.resolve({ count: 0, results: [] });
        });
        const liveService = new steamaOperationsService_js_1.SteamaOperationsService({ request: liveRequest }, 60_000, {
            meterArchiveRepository: archive
        });
        await liveService.getOverview();
        const unavailableRequest = vitest_1.vi.fn().mockRejectedValue(new Error('provider_unavailable'));
        const restartedService = new steamaOperationsService_js_1.SteamaOperationsService({ request: unavailableRequest }, 60_000, {
            meterArchiveRepository: archive
        });
        const retained = await restartedService.getOverview();
        (0, vitest_1.expect)(retained.summary.totalMeters).toBe(1);
        (0, vitest_1.expect)(retained.dataSource.cached).toBe(true);
        (0, vitest_1.expect)(unavailableRequest).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('coalesces concurrent overview requests into one provider refresh', async () => {
        const request = vitest_1.vi.fn().mockImplementation(async () => {
            await new Promise((resolve) => setTimeout(resolve, 10));
            return { count: 0, results: [] };
        });
        const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000);
        const [first, second, third] = await Promise.all([
            service.getOverview(),
            service.getOverview(),
            service.getOverview()
        ]);
        (0, vitest_1.expect)(first.summary.totalMeters).toBe(0);
        (0, vitest_1.expect)(second.summary.totalMeters).toBe(0);
        (0, vitest_1.expect)(third.summary.totalMeters).toBe(0);
        (0, vitest_1.expect)(request).toHaveBeenCalledTimes(4);
    });
    (0, vitest_1.it)('keeps monetary customer ledger data separate from energy balances', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/customers/10/')
                return Promise.resolve({ id: 10, first_name: 'Grid', last_name: 'Account', account_balance: -2000, energy_balance: 12 });
            if (path === '/customers/10/balances/')
                return Promise.resolve([{ timestamp: '2026-11-01T00:00:00Z', account_balance: -2000 }]);
            if (path === '/customers/10/transactions/')
                return Promise.resolve([
                    { id: 1, timestamp: '2026-11-01T00:00:00Z', category: 'UCH', amount: -2500, account_balance: -2500 },
                    { id: 2, timestamp: '2026-11-01T01:00:00Z', category: 'PAY', amount: 500, account_balance: -2000 }
                ]);
            if (path === '/customers/10/meters/')
                return Promise.resolve([{ id: 1, reference: 'MTR-001', name: 'Grid meter' }]);
            throw new Error(`unexpected_path:${path}`);
        });
        const customer = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getCustomer('10');
        (0, vitest_1.expect)(customer).toMatchObject({ accountBalance: -2000, energyBalanceKwh: 12, assignedMeterNumber: 'MTR-001' });
        (0, vitest_1.expect)(customer.transactionSummary).toMatchObject({ retrievedCount: 2, totalAmount: -2000, usageChargeAmount: -2500, paymentAmount: 500 });
        (0, vitest_1.expect)(customer.warnings.join(' ')).toContain('negative account balance');
    });
    (0, vitest_1.it)('refreshes stale customer data and identifies the last balance when the provider fails', async () => {
        vitest_1.vi.useFakeTimers();
        try {
            vitest_1.vi.setSystemTime(new Date('2026-12-04T07:00:00Z'));
            let balance = 211_025.37;
            const request = vitest_1.vi.fn().mockImplementation(async ({ path }) => path === '/customers/10/' ? { id: 10, account_balance: balance } : []);
            const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                meterArchiveRepository: new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository()
            });
            (0, vitest_1.expect)((await service.getCustomer('10')).dataSource.status).toBe('live');
            balance = 201_449.12;
            (0, vitest_1.expect)((await service.getCustomer('10')).accountBalance).toBe(211_025.37);
            vitest_1.vi.setSystemTime(new Date('2026-12-04T07:02:00Z'));
            (0, vitest_1.expect)(await service.getCustomer('10')).toMatchObject({
                accountBalance: 201_449.12,
                dataSource: { status: 'live', retrievedAt: '2026-12-04T07:02:00.000Z' }
            });
            balance = 201_000;
            (0, vitest_1.expect)((await service.getCustomer('10', true)).accountBalance).toBe(201_000);
            request.mockRejectedValue(new Error('provider_unreachable'));
            (0, vitest_1.expect)(await service.getCustomer('10', true)).toMatchObject({
                accountBalance: 201_000,
                dataSource: { status: 'provider_unavailable', retrievedAt: '2026-12-04T07:02:00.000Z' }
            });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('derives a usable kWh balance from a positive Naira balance when the provider returns zero kWh', async () => {
        const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
            if (path === '/meters/')
                return Promise.resolve({ count: 0, results: [] });
            if (path === '/customers/') {
                return Promise.resolve({
                    count: 1,
                    results: [{
                            id: 10,
                            first_name: '5th Floor -01',
                            last_name: 'MicroAccess Corporate Office',
                            account_balance: 217781.54,
                            energy_balance: 0,
                            energy_price: 209.5,
                            service_based_tariff: 'A'
                        }]
                });
            }
            if (path === '/sites/')
                return Promise.resolve({ count: 0, results: [] });
            throw new Error(`unexpected_path:${path}`);
        });
        const overview = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
            retailTariffNgnPerKwh: 209.5,
            tariffEffectiveFrom: '2025-12-31T23:00:00.000Z'
        }).getOverview();
        (0, vitest_1.expect)(overview.customers[0]).toMatchObject({
            accountBalance: 217781.54,
            providerEnergyBalanceKwh: 0,
            energyBalanceKwh: 1039.53,
            energyBalanceSource: 'derived_from_monetary_balance',
            energyBalanceRateNgnPerKwh: 209.5,
            tariffMismatch: false
        });
    });
    (0, vitest_1.it)('values each interval with the tariff effective when that energy was consumed', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-12T10:15:00Z'));
        try {
            const tariffRepository = new inMemoryTariffRepository_js_1.InMemoryTariffRepository();
            await tariffRepository.ensureBootstrap({
                scopeKey: 'na-aka-hub',
                tariffBand: 'A',
                retailNgnPerKwh: 209.5,
                effectiveFrom: '2026-11-12T00:00:00.000Z',
                observedAt: '2026-11-12T00:00:00.000Z'
            });
            await tariffRepository.observeProviderTariff({
                scopeKey: 'na-aka-hub',
                tariffBand: 'A',
                retailNgnPerKwh: 250,
                providerCustomerCount: 20,
                observedAt: '2026-11-12T09:00:00.000Z'
            });
            const request = vitest_1.vi.fn().mockImplementation(({ path, query }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{ id: 1, reference: 'SOLAR', name: 'Solar source', offline_duration_status: 'Online' }]
                    });
                }
                if (path === '/customers/' || path === '/sites/')
                    return Promise.resolve({ count: 0, results: [] });
                if (path === '/meters/1/directives/') {
                    return Promise.resolve({
                        count: 2,
                        results: [
                            { timestamp: '2026-11-12T09:00:00Z', data: JSON.stringify({ usage_amount: 10 }) },
                            { timestamp: '2026-11-12T10:00:00Z', data: JSON.stringify({ usage_amount: 10 }) }
                        ]
                    });
                }
                if (path === '/transactions/' && (query?.category === 'UCH' || query?.category === 'PAY')) {
                    return Promise.resolve({ count: 0, results: [] });
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, { tariffRepository }).getRevenueAnalysis('hourly');
            (0, vitest_1.expect)(result.summary).toMatchObject({
                totalKwh: 20,
                accruedEnergyRevenueNgn: 4595,
                solarAccruedRevenueNgn: 4595
            });
            (0, vitest_1.expect)(result.tariff).toMatchObject({
                retailNgnPerKwh: 250,
                versionsApplied: 2,
                status: 'provider_synchronized'
            });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('totals each source independently while keeping pair comparisons time-matched', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-12T09:15:00Z'));
        try {
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 2,
                        results: [
                            {
                                id: 1,
                                reference: 'SOLAR-001',
                                name: 'Solar meter',
                                customer: 10,
                                customer_name: 'Power room solar source',
                                offline_duration_status: 'Online'
                            },
                            {
                                id: 2,
                                reference: 'GRID-001',
                                name: 'Grid meter',
                                customer: 11,
                                customer_name: 'Power room grid source',
                                offline_duration_status: 'Online'
                            }
                        ]
                    });
                }
                if (path === '/customers/')
                    return Promise.resolve({ count: 2, results: [] });
                if (path === '/sites/')
                    return Promise.resolve({ count: 1, results: [] });
                if (path === '/meters/1/directives/') {
                    return Promise.resolve({
                        count: 2,
                        results: [
                            { timestamp: '2026-11-12T08:00:10Z', data: JSON.stringify({ usage_amount: 90 }) },
                            { timestamp: '2026-11-12T07:00:10Z', data: JSON.stringify({ usage_amount: 50 }) }
                        ]
                    });
                }
                if (path === '/meters/2/directives/') {
                    return Promise.resolve({
                        count: 1,
                        results: [
                            { timestamp: '2026-11-12T08:00:20Z', data: JSON.stringify({ usage_amount: 10 }) }
                        ]
                    });
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getEnergyMix('hourly');
            (0, vitest_1.expect)(result.summary).toMatchObject({
                solarKwh: 140,
                gridKwh: 10,
                totalKwh: 150,
                solarPercent: 93.3,
                gridPercent: 6.7,
                targetStatus: 'within_target',
                generatorConfigured: false,
                generatorKwh: 0,
                matchedIntervals: 1,
                expectedIntervals: 24
            });
            (0, vitest_1.expect)(result.summary.solarVsGrid).toMatchObject({
                configured: true,
                available: true,
                solarKwh: 90,
                companionKwh: 10,
                totalKwh: 100,
                solarPercent: 90,
                companionPercent: 10,
                matchedActiveIntervals: 1,
                companionActiveIntervals: 1,
                coveragePercent: 100,
                targetStatus: 'within_target'
            });
            (0, vitest_1.expect)(result.summary.solarVsGenerator).toMatchObject({
                configured: false,
                available: false,
                solarPercent: null,
                companionPercent: null,
                targetStatus: 'no_data'
            });
            (0, vitest_1.expect)(result.sourceTopology).toMatchObject({
                gridSourceIncludesGenerator: true,
                generatorSeparatelyMetered: false,
                sharedSupplyLabel: 'AEDC / generator supply'
            });
            (0, vitest_1.expect)(result.sourceMeters).toHaveLength(2);
            (0, vitest_1.expect)(result.buckets.find((bucket) => bucket.totalKwh === 100)).toMatchObject({
                solarKwh: 90,
                gridKwh: 10,
                matchedIntervals: 1
            });
            (0, vitest_1.expect)(result.hourlyProfile?.at(-3)).toMatchObject({
                solarKwh: 50, gridKwh: null, generatorKwh: null
            });
            (0, vitest_1.expect)(result.hourlyProfile?.at(-2)).toMatchObject({
                from: '2026-11-12T07:00:00.000Z',
                to: '2026-11-12T08:00:00.000Z',
                solarKwh: 90,
                gridKwh: 10,
                generatorKwh: null
            });
            (0, vitest_1.expect)(result.hourlyProfile?.at(-1)).toMatchObject({ solarKwh: null, gridKwh: null });
            (0, vitest_1.expect)(result.summary.totalKwh).toBe(150);
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('tracks a relocated generator independently without adding its readings to shared supply', async () => {
        vitest_1.vi.useFakeTimers();
        try {
            vitest_1.vi.setSystemTime(new Date('2026-12-04T10:15:00Z'));
            let reporting = false;
            const readings = (entries) => entries.map(([timestamp, usage_amount]) => ({ timestamp, data: { usage_amount } }));
            const request = vitest_1.vi.fn().mockImplementation(async ({ path }) => {
                if (path === '/meters/')
                    return [
                        { id: 1, reference: '1001', name: 'Solar meter' },
                        { id: 2, reference: '1002', name: 'Grid meter' },
                        { id: 3, reference: '1003', name: 'GEN Bulk Meter', latest_meter_reading_timestamp: reporting
                                ? '2026-12-04T10:00:00Z' : '2026-12-04T07:01:00Z' }
                    ];
                if (path === '/customers/' || path === '/sites/')
                    return [];
                if (path === '/meters/1/directives/')
                    return readings([['2026-12-03T12:00:00Z', 50], ['2026-12-04T10:00:00Z', 7]]);
                if (path === '/meters/2/directives/')
                    return readings([['2026-12-03T12:00:00Z', 70], ['2026-12-04T10:00:00Z', 11]]);
                if (path === '/meters/3/directives/') {
                    const older = ['2026-12-04T07:01:00Z', 300];
                    return readings(reporting
                        ? [older, ['2026-12-04T09:00:00Z', 200], ['2026-12-04T10:00:00Z', 5]]
                        : [older]);
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
            const storeRegister = (timestamp, readingKwh) => archive.upsertReadings([{
                    timestamp, readingKwh, meterId: '3', meterNumber: '1003', source: 'utility_reading',
                    intervalStart: null, usageKwh: null, anomalous: false, customerId: null, customerName: null
                }]);
            await storeRegister('2026-12-04T07:01:00.000Z', 500);
            const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                meterArchiveRepository: archive,
                commissioningEpochAt: '2026-12-03T23:00:00.000Z',
                relocatedGenerator: { meterNumber: '1003', effectiveFrom: '2026-12-04T07:02:00Z' }
            });
            const range = { from: '2026-12-04', to: '2026-12-04' };
            const waiting = await service.getEnergyMix('hourly', true, range);
            (0, vitest_1.expect)(waiting.sourceTopology.generatorMeterStatus).toBe('awaiting_first_reading');
            (0, vitest_1.expect)(waiting.hourlyProfile?.at(-1)?.generatorKwh).toBeNull();
            const dedicated = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                meterArchiveRepository: archive,
                dedicatedGridFrom: '2026-12-03T23:00:00Z',
                relocatedGenerator: { meterNumber: '1003', effectiveFrom: '2026-12-04T07:02:00Z' }
            });
            const dedicatedWaiting = await dedicated.getEnergyMix('hourly', true, range);
            (0, vitest_1.expect)(dedicatedWaiting.sourceTopology).toMatchObject({
                gridSourceIncludesGenerator: false, sharedSupplyLabel: 'AEDC grid', generatorMeterStatus: 'awaiting_first_reading'
            });
            (0, vitest_1.expect)(dedicatedWaiting.summary).toMatchObject({ totalKwh: 18, matchedIntervals: 1 });
            reporting = true;
            await storeRegister('2026-12-04T09:00:00.000Z', 700);
            const result = await service.getEnergyMix('hourly', true, range);
            (0, vitest_1.expect)(result.sourceTopology).toMatchObject({
                gridSourceIncludesGenerator: true, generatorMeterStatus: 'reporting'
            });
            (0, vitest_1.expect)(result.sourceMeters.find((meter) => meter.providerId === '3')).toMatchObject({
                role: 'generator_source', observedIntervals: 1, recordedUsageKwh: 5, registerRecoveredKwh: 0
            });
            (0, vitest_1.expect)(result.hourlyProfile?.at(-2)?.generatorKwh).toBeNull();
            (0, vitest_1.expect)(result.hourlyProfile?.at(-1)).toMatchObject({ solarKwh: 7, gridKwh: 11, generatorKwh: 5 });
            (0, vitest_1.expect)(result.summary).toMatchObject({
                totalKwh: 18, generatorKwh: 0, matchedIntervals: 1,
                solarVsGenerator: { solarKwh: 7, companionKwh: 5, totalKwh: 12 }
            });
            const mixed = await dedicated.getEnergyMix('daily', true, { from: '2026-12-03', to: '2026-12-04' });
            (0, vitest_1.expect)(mixed.sourceTopology).toMatchObject({
                gridSourceIncludesGenerator: false, sharedSupplyLabel: 'Conventional supply'
            });
            (0, vitest_1.expect)(mixed.summary).toMatchObject({
                totalKwh: 143, gridKwh: 81, generatorKwh: 5,
                solarVsGrid: { companionKwh: 11, solarKwh: 7 },
                solarVsGenerator: { companionKwh: 5, solarKwh: 7 }
            });
            const historic = await dedicated.getEnergyMix('daily', true, { from: '2026-12-03', to: '2026-12-03' });
            (0, vitest_1.expect)(historic.sourceTopology.gridSourceIncludesGenerator).toBe(true);
            (0, vitest_1.expect)(historic.summary).toMatchObject({ totalKwh: 120, generatorKwh: 0 });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('includes a configured generator and honours a custom Lagos date range', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-12T09:15:00Z'));
        try {
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 3,
                        results: [
                            { id: 1, reference: 'SOLAR', name: 'Solar source', offline_duration_status: 'Online' },
                            { id: 2, reference: 'GRID', name: 'Grid source', offline_duration_status: 'Online' },
                            { id: 3, reference: 'GEN', name: 'Generator source', offline_duration_status: 'Online' }
                        ]
                    });
                }
                if (path === '/customers/' || path === '/sites/')
                    return Promise.resolve({ count: 0, results: [] });
                if (path.match(/^\/meters\/[123]\/directives\/$/)) {
                    const usageByMeter = path.includes('/1/')
                        ? [90, 60]
                        : path.includes('/2/')
                            ? [10, 0]
                            : [0, 40];
                    return Promise.resolve({
                        count: 2,
                        results: [
                            { timestamp: '2026-11-10T08:00:00Z', data: JSON.stringify({ usage_amount: usageByMeter[0] }) },
                            { timestamp: '2026-11-10T09:00:00Z', data: JSON.stringify({ usage_amount: usageByMeter[1] }) }
                        ]
                    });
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                gridSourceIncludesGenerator: false
            }).getEnergyMix('daily', false, { from: '2026-11-10', to: '2026-11-10' });
            (0, vitest_1.expect)(result.range).toMatchObject({
                from: '2026-11-09T23:00:00.000Z',
                to: '2026-11-10T23:00:00.000Z',
                timezone: 'Africa/Lagos'
            });
            (0, vitest_1.expect)(result.buckets).toHaveLength(1);
            (0, vitest_1.expect)(result.hourlyProfile).toHaveLength(24);
            (0, vitest_1.expect)(result.hourlyProfile?.slice(8, 11)).toEqual([
                { from: '2026-11-10T07:00:00.000Z', to: '2026-11-10T08:00:00.000Z', solarKwh: 90, gridKwh: 10, generatorKwh: 0 },
                { from: '2026-11-10T08:00:00.000Z', to: '2026-11-10T09:00:00.000Z', solarKwh: 60, gridKwh: 0, generatorKwh: 40 },
                { from: '2026-11-10T09:00:00.000Z', to: '2026-11-10T10:00:00.000Z', solarKwh: null, gridKwh: null, generatorKwh: null }
            ]);
            (0, vitest_1.expect)(result.summary).toMatchObject({
                solarKwh: 150,
                gridKwh: 10,
                generatorKwh: 40,
                totalKwh: 200,
                solarPercent: 75,
                gridPercent: 5,
                generatorPercent: 20,
                generatorConfigured: true,
                generatorActiveIntervals: 1,
                estimatedGeneratorRuntimeHours: 1,
                matchedIntervals: 2,
                expectedIntervals: 24
            });
            (0, vitest_1.expect)(result.summary.solarVsGrid).toMatchObject({
                available: true,
                solarKwh: 90,
                companionKwh: 10,
                solarPercent: 90,
                companionPercent: 10,
                matchedActiveIntervals: 1,
                targetStatus: 'within_target'
            });
            (0, vitest_1.expect)(result.summary.solarVsGenerator).toMatchObject({
                configured: true,
                available: true,
                solarKwh: 60,
                companionKwh: 40,
                solarPercent: 60,
                companionPercent: 40,
                matchedActiveIntervals: 1,
                targetStatus: 'below_target'
            });
            (0, vitest_1.expect)(result.sourceTopology).toMatchObject({
                gridSourceIncludesGenerator: false,
                generatorSeparatelyMetered: true,
                sharedSupplyLabel: 'AEDC grid',
                externalAedcReconciliation: 'ready_for_md_meter_comparison'
            });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('returns a valid empty Today window before the first Lagos hour is complete', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-27T23:22:00Z'));
        try {
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 2,
                        results: [
                            { id: 1, reference: 'SOLAR', name: 'Solar source', offline_duration_status: 'Online' },
                            { id: 2, reference: 'GRID', name: 'Grid source', offline_duration_status: 'Online' }
                        ]
                    });
                }
                if (path === '/customers/' || path === '/sites/')
                    return Promise.resolve({ count: 0, results: [] });
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000).getEnergyMix('hourly', false, { from: '2026-11-28', to: '2026-11-28' });
            (0, vitest_1.expect)(result.range).toEqual({
                from: '2026-11-27T23:00:00.000Z',
                to: '2026-11-27T23:00:00.000Z',
                timezone: 'Africa/Lagos'
            });
            (0, vitest_1.expect)(result.summary).toMatchObject({
                totalKwh: 0,
                expectedIntervals: 0,
                matchedIntervals: 0,
                targetStatus: 'no_data'
            });
            (0, vitest_1.expect)(result.sourceMeters).toHaveLength(2);
            (0, vitest_1.expect)(result.buckets).toEqual([]);
            (0, vitest_1.expect)(result.hourlyProfile).toEqual([]);
            (0, vitest_1.expect)(result.warnings[0]).toContain('No completed hourly interval exists yet');
            (0, vitest_1.expect)(request).not.toHaveBeenCalledWith(vitest_1.expect.objectContaining({ path: '/meters/1/directives/' }));
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('allocates only customer-load usage charges and excludes source-account debits', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-12T09:15:00Z'));
        try {
            const request = vitest_1.vi.fn().mockImplementation(({ path, query }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 3,
                        results: [
                            { id: 1, reference: 'SOLAR', name: 'Solar source', customer: 10, offline_duration_status: 'Online' },
                            { id: 2, reference: 'GRID', name: 'Grid source', customer: 20, offline_duration_status: 'Online' },
                            { id: 3, reference: 'LOAD', name: 'Customer load', customer: 30, offline_duration_status: 'Online' }
                        ]
                    });
                }
                if (path === '/customers/') {
                    return Promise.resolve({
                        count: 3,
                        results: [
                            { id: 10, first_name: 'Power Room', last_name: 'Solar meter' },
                            { id: 20, first_name: 'Power Room', last_name: 'Grid meter' },
                            { id: 30, first_name: 'Ground Floor - 01', last_name: 'Tenant' }
                        ]
                    });
                }
                if (path === '/sites/')
                    return Promise.resolve({ count: 0, results: [] });
                if (path === '/meters/1/directives/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{ timestamp: '2026-11-12T08:00:10Z', data: JSON.stringify({ usage_amount: 90 }) }]
                    });
                }
                if (path === '/meters/2/directives/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{ timestamp: '2026-11-12T08:00:20Z', data: JSON.stringify({ usage_amount: 10 }) }]
                    });
                }
                if (path === '/transactions/' && query?.category === 'UCH') {
                    return Promise.resolve({
                        count: 2,
                        results: [
                            { id: 10, timestamp: '2026-11-12T08:03:00Z', category: 'UCH', amount: -20950, customer_id: 30 },
                            { id: 11, timestamp: '2026-11-12T08:04:00Z', category: 'UCH', amount: -500, customer_id: 10 }
                        ]
                    });
                }
                if (path === '/transactions/' && query?.category === 'PAY') {
                    return Promise.resolve({ count: 0, results: [] });
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, { retailTariffNgnPerKwh: 209.5 }).getRevenueAnalysis('hourly');
            (0, vitest_1.expect)(result.summary).toMatchObject({
                customerUsageChargeNgn: 20950,
                usageChargeTransactions: 1,
                recordedPaymentNgn: null,
                paymentTransactions: 0,
                collectionsAvailable: false,
                energyValueNgn: 20950,
                accruedEnergyRevenueNgn: 20950,
                solarAccruedRevenueNgn: 18855,
                sharedSupplyAccruedRevenueNgn: 2095,
                generatorAccruedRevenueNgn: 0,
                solarAttributedChargeNgn: 18855,
                gridAttributedChargeNgn: 2095,
                generatorAttributedChargeNgn: 0,
                solarEnergyValueNgn: 18855,
                gridEnergyValueNgn: 2095
            });
            (0, vitest_1.expect)(result.sourceTopology).toEqual({
                gridSourceIncludesGenerator: true,
                generatorSeparatelyMetered: false,
                generatorMeterStatus: 'unconfigured',
                sharedSupplyLabel: 'AEDC / generator supply',
                state: 'shared_aedc_generator_meter',
                externalAedcReconciliation: 'unavailable_while_shared'
            });
            (0, vitest_1.expect)(result.summary).toMatchObject({
                sourceAccountChargeNgn: 500,
                sourceAccountTransactions: 1,
                solarSourceAccountChargeNgn: 500,
                excludedUsageChargeNgn: 500,
                unclassifiedUsageChargeNgn: 0
            });
            (0, vitest_1.expect)(result.warnings.join(' ')).toContain('actual cash collections are unavailable');
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('uses cumulative source registers for YTD energy and Band A revenue when interval history is incomplete', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-14T23:32:00Z'));
        try {
            const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
            await archive.upsertReadings([
                {
                    source: 'utility_reading',
                    intervalStart: '2026-11-06T09:00:00.000Z',
                    timestamp: '2026-11-06T10:00:00.000Z',
                    readingKwh: 30_000,
                    usageKwh: 1_000,
                    anomalous: false,
                    meterId: '1',
                    meterNumber: '0308000187515',
                    customerId: '10',
                    customerName: 'Power room solar source'
                },
                {
                    source: 'utility_reading',
                    intervalStart: '2026-11-14T21:00:00.000Z',
                    timestamp: '2026-11-14T22:00:00.000Z',
                    readingKwh: 31_881,
                    usageKwh: 1_881,
                    anomalous: false,
                    meterId: '1',
                    meterNumber: '0308000187515',
                    customerId: '10',
                    customerName: 'Power room solar source'
                },
                {
                    source: 'utility_reading',
                    intervalStart: '2026-11-06T09:00:00.000Z',
                    timestamp: '2026-11-06T10:00:00.000Z',
                    readingKwh: 17_000,
                    usageKwh: 500,
                    anomalous: false,
                    meterId: '2',
                    meterNumber: '0308000187523',
                    customerId: '11',
                    customerName: 'Power room grid source'
                },
                {
                    source: 'utility_reading',
                    intervalStart: '2026-11-14T21:00:00.000Z',
                    timestamp: '2026-11-14T22:00:00.000Z',
                    readingKwh: 17_969,
                    usageKwh: 969,
                    anomalous: false,
                    meterId: '2',
                    meterNumber: '0308000187523',
                    customerId: '11',
                    customerName: 'Power room grid source'
                }
            ]);
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 2,
                        results: [
                            {
                                id: 1,
                                reference: '0308000187515',
                                name: 'Solar meter',
                                customer: 10,
                                customer_name: 'Power room solar source',
                                latest_meter_reading: 31_881,
                                latest_meter_reading_timestamp: '2026-11-14T22:00:00.000Z',
                                offline_duration_status: 'Online'
                            },
                            {
                                id: 2,
                                reference: '0308000187523',
                                name: 'GRID meter',
                                customer: 11,
                                customer_name: 'Power room grid source',
                                latest_meter_reading: 17_969,
                                latest_meter_reading_timestamp: '2026-11-14T22:00:00.000Z',
                                offline_duration_status: 'Online'
                            }
                        ]
                    });
                }
                if (path === '/customers/' || path === '/sites/' || path === '/transactions/') {
                    return Promise.resolve({ count: 0, results: [] });
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const service = new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                retailTariffNgnPerKwh: 209.5,
                meterArchiveRepository: archive,
                meterRegisterBaselines: [
                    { meterNumber: '0308000187515', readingKwh: 0, effectiveAt: '2025-12-31T23:00:00.000Z' },
                    { meterNumber: '0308000187523', readingKwh: 0, effectiveAt: '2025-12-31T23:00:00.000Z' }
                ]
            });
            const customRange = { from: '2026-01-01', to: '2026-11-14' };
            const energy = await service.getEnergyMix('monthly', false, customRange);
            const revenue = await service.getRevenueAnalysis('monthly', false, customRange);
            (0, vitest_1.expect)(energy.summary).toMatchObject({
                solarKwh: 31_881,
                gridKwh: 17_969,
                totalKwh: 49_850,
                registerRecoveredKwh: 45_500,
                registerRecoveryEvents: 2
            });
            (0, vitest_1.expect)(revenue.summary).toMatchObject({
                solarKwh: 31_881,
                gridKwh: 17_969,
                totalKwh: 49_850,
                accruedEnergyRevenueNgn: 10_443_575,
                solarAccruedRevenueNgn: 6_679_069.5,
                sharedSupplyAccruedRevenueNgn: 3_764_505.5
            });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('classifies Na-Aka Hub positions and totals only assigned customer-meter interval usage', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-12T09:15:00Z'));
        try {
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 3,
                        results: [
                            { id: 1, reference: 'LOAD-1', meter_type_name: 'DS3600', customer: 10, customer_name: 'F07 Na-aka Hub', offline_duration_status: 'Online' },
                            { id: 2, reference: 'LOAD-2', meter_type_name: 'DS3100', customer: 11, customer_name: '3rd Floor - 01 - 04 BOI', offline_duration_status: 'Offline (2 days)' },
                            { id: 3, reference: 'SOLAR', meter_type_name: 'DS3100', customer: 12, customer_name: 'Power Room Solar meter', offline_duration_status: 'Online' }
                        ]
                    });
                }
                if (path === '/customers/') {
                    return Promise.resolve({
                        count: 4,
                        results: [
                            { id: 10, first_name: 'F07', last_name: 'Na-aka Hub' },
                            { id: 11, first_name: '3rd Floor - 01 - 04', last_name: 'BOI' },
                            { id: 12, first_name: 'Power Room', last_name: 'Solar meter' },
                            { id: 13, first_name: 'G01', last_name: 'Na-aka Hub' }
                        ]
                    });
                }
                if (path === '/sites/')
                    return Promise.resolve({ count: 1, results: [{ id: 20, name: 'Na-Aka Hub' }] });
                if (path === '/meters/1/directives/') {
                    return Promise.resolve({ count: 1, results: [{ timestamp: '2026-11-12T08:00:00Z', data: JSON.stringify({ usage_amount: 3 }) }] });
                }
                if (path === '/meters/2/directives/') {
                    return Promise.resolve({ count: 1, results: [{ timestamp: '2026-11-12T08:00:00Z', data: JSON.stringify({ usage_amount: 10 }) }] });
                }
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, { retailTariffNgnPerKwh: 209.5 }).getFloorAnalysis('hourly');
            (0, vitest_1.expect)(result.summary).toMatchObject({
                totalPositions: 3,
                classifiedPositions: 3,
                unclassifiedPositions: 0,
                meteredPositions: 2,
                reportingPositions: 2,
                totalMeters: 2,
                totalUsageKwh: 13,
                estimatedValueNgn: 2723.5,
                observedIntervals: 2,
                expectedIntervals: 48
            });
            (0, vitest_1.expect)(result.floors.find((floor) => floor.key === 'first-floor')).toMatchObject({
                positionCount: 1,
                usageKwh: 3
            });
            (0, vitest_1.expect)(result.floors.find((floor) => floor.key === 'third-floor')).toMatchObject({
                positionCount: 1,
                usageKwh: 10
            });
            (0, vitest_1.expect)(result.positions.find((position) => position.customerId === '10')).toMatchObject({
                floorKey: 'first-floor',
                mappingEvidence: 'legacy_code',
                occupancyStatus: 'estate_placeholder'
            });
            (0, vitest_1.expect)(result.positions.some((position) => position.tenantName === 'Solar meter')).toBe(false);
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('uses the shared 2026 commissioning epoch to include a customer meter cumulative register', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-15T08:15:00Z'));
        try {
            const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
            await archive.upsertReadings([{
                    source: 'utility_reading',
                    intervalStart: '2026-11-08T07:00:00.000Z',
                    timestamp: '2026-11-08T08:01:00.000Z',
                    readingKwh: 1_745.95,
                    usageKwh: 44.66,
                    anomalous: false,
                    meterId: '258980',
                    meterNumber: '0179250930429',
                    customerId: '1638023',
                    customerName: '5th Floor -01 MicroAccess Corporate Office'
                }]);
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{
                                id: 258980,
                                reference: '0179250930429',
                                meter_type_name: 'DS3600',
                                customer: 1638023,
                                customer_name: '5th Floor -01 MicroAccess Corporate Office',
                                latest_meter_reading: 1_745.95,
                                latest_meter_reading_timestamp: '2026-11-08T08:01:00.000Z',
                                offline_duration_status: 'Offline (6 days)'
                            }]
                    });
                }
                if (path === '/customers/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{
                                id: 1638023,
                                first_name: '5th Floor -01',
                                last_name: 'MicroAccess Corporate Office',
                                energy_price: 209.5,
                                service_based_tariff: 'A'
                            }]
                    });
                }
                if (path === '/sites/')
                    return Promise.resolve({ count: 1, results: [{ id: 20, name: 'Na-Aka Hub' }] });
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                retailTariffNgnPerKwh: 209.5,
                tariffEffectiveFrom: '2025-12-31T23:00:00.000Z',
                commissioningEpochAt: '2025-12-31T23:00:00.000Z',
                meterArchiveRepository: archive
            }).getFloorAnalysis('monthly');
            (0, vitest_1.expect)(result.summary).toMatchObject({
                totalUsageKwh: 1_745.95,
                registerRecoveredKwh: 1_701.29,
                estimatedValueNgn: 365_776.53
            });
            (0, vitest_1.expect)(result.floors.find((floor) => floor.key === 'fifth-floor')).toMatchObject({
                usageKwh: 1_745.95,
                registerRecoveredKwh: 1_701.29
            });
            (0, vitest_1.expect)(result.positions.find((position) => position.customerId === '1638023')).toMatchObject({
                usageKwh: 1_745.95,
                registerRecoveredKwh: 1_701.29,
                observedIntervals: 1
            });
            (0, vitest_1.expect)(request).not.toHaveBeenCalledWith(vitest_1.expect.objectContaining({ path: '/meters/258980/directives/' }));
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
    (0, vitest_1.it)('reports prepaid customer-meter usage with cumulative-register recovery and effective tariff value', async () => {
        vitest_1.vi.useFakeTimers();
        vitest_1.vi.setSystemTime(new Date('2026-11-15T08:15:00Z'));
        try {
            const archive = new inMemoryMeterArchiveRepository_js_1.InMemoryMeterArchiveRepository();
            await archive.upsertReadings([{
                    source: 'utility_reading',
                    intervalStart: '2026-11-08T07:00:00.000Z',
                    timestamp: '2026-11-08T08:01:00.000Z',
                    readingKwh: 1_745.95,
                    usageKwh: 44.66,
                    anomalous: false,
                    meterId: '258980',
                    meterNumber: '0179250930429',
                    customerId: '1638023',
                    customerName: '5th Floor -01 MicroAccess Corporate Office'
                }]);
            const request = vitest_1.vi.fn().mockImplementation(({ path }) => {
                if (path === '/meters/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{
                                id: 258980,
                                reference: '0179250930429',
                                meter_type_name: 'DS3600',
                                customer: 1638023,
                                customer_name: '5th Floor -01 MicroAccess Corporate Office',
                                latest_meter_reading: 1_745.95,
                                latest_meter_reading_timestamp: '2026-11-08T08:01:00.000Z',
                                offline_duration_status: 'Offline (6 days)'
                            }]
                    });
                }
                if (path === '/customers/') {
                    return Promise.resolve({
                        count: 1,
                        results: [{
                                id: 1638023,
                                first_name: '5th Floor -01',
                                last_name: 'MicroAccess Corporate Office',
                                energy_price: 209.5,
                                service_based_tariff: 'A'
                            }]
                    });
                }
                if (path === '/sites/')
                    return Promise.resolve({ count: 1, results: [{ id: 20, name: 'Na-Aka Hub' }] });
                throw new Error(`unexpected_path:${path}`);
            });
            const result = await new steamaOperationsService_js_1.SteamaOperationsService({ request }, 60_000, {
                retailTariffNgnPerKwh: 209.5,
                tariffEffectiveFrom: '2025-12-31T23:00:00.000Z',
                commissioningEpochAt: '2025-12-31T23:00:00.000Z',
                meterArchiveRepository: archive
            }).getMeterUsageReport('customer_load', [], false, { from: '2026-01-01', to: '2026-11-15' });
            (0, vitest_1.expect)(result.summary).toMatchObject({
                aggregateComparable: true,
                meterCount: 1,
                reportingMeterCount: 1,
                recordedUsageKwh: 44.66,
                registerRecoveredKwh: 1_701.29,
                totalUsageKwh: 1_745.95,
                estimatedValueNgn: 365_776.53,
                recoveryEvents: 1
            });
            (0, vitest_1.expect)(result.rows[0]).toMatchObject({
                meterNumber: '0179250930429',
                operationalRole: 'customer_load',
                usageKwh: 1_745.95,
                estimatedValueNgn: 365_776.53
            });
        }
        finally {
            vitest_1.vi.useRealTimers();
        }
    });
});
