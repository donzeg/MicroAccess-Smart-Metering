"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emptyCustomerUsage = void 0;
exports.usagePeriods = usagePeriods;
const emptyCustomerUsage = () => ({
    kwh: 0, valueNgn: 0, intervals: 0, recoveredKwh: 0, unpricedKwh: 0, meters: new Set()
});
exports.emptyCustomerUsage = emptyCustomerUsage;
const round = (value) => Number(value.toFixed(2));
function periodValues(bucket, customers, sharedSupply) {
    const { solar, grid, generator } = bucket.sourceReadings;
    const supplied = solar || grid || generator;
    const priced = bucket.unpricedKwh === 0;
    const sourceKwh = supplied ? bucket.totalKwh : null;
    const sourceValueNgn = supplied && priced ? bucket.energyValueNgn : null;
    const customerKwh = customers.meters.size ? round(customers.kwh) : null;
    const customerValueNgn = customerKwh !== null && !customers.unpricedKwh ? round(customers.valueNgn) : null;
    // Only independently measured grid consumption can be deducted at the retail rate.
    // A generator with recorded consumption needs a separate fuel cost.
    const estimatedOperatingProfitNgn = solar && grid && priced && !sharedSupply && bucket.generatorKwh === 0
        ? round(bucket.energyValueNgn - bucket.gridValueNgn) : null;
    return {
        key: bucket.key, label: bucket.label, from: bucket.from, to: bucket.to,
        sourceKwh, sourceValueNgn,
        solarKwh: solar ? bucket.solarKwh : null, solarValueNgn: solar && priced ? bucket.solarValueNgn : null,
        gridKwh: grid ? bucket.gridKwh : null, gridValueNgn: grid && priced ? bucket.gridValueNgn : null,
        generatorKwh: generator ? bucket.generatorKwh : null,
        generatorValueNgn: generator && priced ? bucket.generatorValueNgn : null,
        customerKwh, customerValueNgn,
        differenceKwh: sourceKwh !== null && customerKwh !== null ? round(sourceKwh - customerKwh) : null,
        differenceNgn: sourceValueNgn !== null && customerValueNgn !== null ? round(sourceValueNgn - customerValueNgn) : null,
        estimatedOperatingProfitNgn,
        matchedIntervals: bucket.matchedIntervals, expectedIntervals: bucket.expectedIntervals,
        coveragePercent: bucket.coveragePercent,
        reportingMeters: customers.meters.size, customerIntervals: customers.intervals,
        recoveredSourceKwh: bucket.registerRecoveredKwh, recoveredCustomerKwh: round(customers.recoveredKwh),
        unpricedKwh: round(bucket.unpricedKwh + customers.unpricedKwh)
    };
}
function usagePeriods(mix, customerBuckets, dedicatedGridFromMs) {
    const total = (0, exports.emptyCustomerUsage)();
    const buckets = mix.buckets.map(bucket => {
        const usage = customerBuckets.get(bucket.key) ?? (0, exports.emptyCustomerUsage)();
        total.kwh += usage.kwh;
        total.valueNgn += usage.valueNgn;
        total.intervals += usage.intervals;
        total.recoveredKwh += usage.recoveredKwh;
        total.unpricedKwh += usage.unpricedKwh;
        for (const meter of usage.meters)
            total.meters.add(meter);
        return periodValues(bucket, usage, Date.parse(bucket.from) < dedicatedGridFromMs);
    });
    const sum = (key) => round(mix.buckets.reduce((value, bucket) => value + bucket[key], 0));
    const aggregate = {
        ...mix.summary, key: 'total', label: 'Total', from: mix.range.from, to: mix.range.to,
        energyValueNgn: sum('energyValueNgn'), solarValueNgn: sum('solarValueNgn'),
        gridValueNgn: sum('gridValueNgn'), generatorValueNgn: sum('generatorValueNgn'), unpricedKwh: sum('unpricedKwh'),
        sourceReadings: {
            solar: mix.buckets.some(bucket => bucket.sourceReadings.solar),
            grid: mix.buckets.some(bucket => bucket.sourceReadings.grid),
            generator: mix.buckets.some(bucket => bucket.sourceReadings.generator)
        }
    };
    return { summary: periodValues(aggregate, total, Date.parse(mix.range.from) < dedicatedGridFromMs), buckets };
}
