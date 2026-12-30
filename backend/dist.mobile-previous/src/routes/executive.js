"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerExecutiveRoutes = registerExecutiveRoutes;
const zod_1 = require("zod");
const collections_js_1 = require("../customerPortal/collections.js");
const meterViews_js_1 = require("../customerPortal/meterViews.js");
const permissions_js_1 = require("../customerPortal/permissions.js");
const grouping = { hourly: 'hour', daily: 'day', weekly: 'week', monthly: 'month' };
const rangeQuery = zod_1.z.object({ from: zod_1.z.iso.date(), to: zod_1.z.iso.date(), period: zod_1.z.enum(['hourly', 'daily', 'weekly', 'monthly']),
    refresh: zod_1.z.enum(['true', 'false']).default('false') }).refine(({ from, to, period }) => {
    const days = ((0, meterViews_js_1.dayStart)(to) - (0, meterViews_js_1.dayStart)(from)) / meterViews_js_1.dayMs + 1;
    return days >= 1 && days <= (period === 'hourly' ? 31 : 366) && to <= (0, meterViews_js_1.lagosDay)(Date.now()) && !from.startsWith('0000-');
});
async function readSupplierBills(pool, from, to) {
    const { rows: [record] } = await pool.query(`WITH invoices AS (
    SELECT date_trunc('month', billing_period_end)::date AS month, count(*)::int AS bills,
      sum(current_bill_ngn)::float8 AS "amountNgn"
    FROM aedc_bills WHERE billing_period_end BETWEEN $1::date AND $2::date GROUP BY 1
  )
  SELECT COALESCE((SELECT jsonb_agg(i ORDER BY i.month) FROM invoices i),'[]'::jsonb) AS months,
    (SELECT row_to_json(latest) FROM (
      SELECT billing_cycle AS "billingCycle", billed_units_kwh::float8 AS "billedUnitsKwh",
        total_amount_due_ngn::float8 AS "totalAmountDueNgn"
      FROM aedc_bills ORDER BY billing_period_end DESC, created_at DESC LIMIT 1
    ) latest) AS latest`, [from, to]);
    return record;
}
function registerExecutiveRoutes(app, pool) {
    const options = { onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'management'), app.rateLimitGuard('reads')] };
    app.get('/api/v1/ops/executive/finance', options, async (request, reply) => {
        reply.header('Cache-Control', 'private, no-store');
        const input = rangeQuery.safeParse(request.query);
        if (!input.success)
            return reply.code(400).send({ message: 'Choose a valid reporting window.' });
        const { from, to, period } = input.data;
        const { sites } = request.staffAccess;
        const [collections, suppliers] = await Promise.allSettled([
            (0, collections_js_1.readCollections)(pool, sites, { from, to, page: 1, limit: 0, group: grouping[period] }),
            // Supplier invoices have an estate-wide boundary and no site association.
            sites === null ? readSupplierBills(pool, from, to) : null
        ]);
        const failures = [];
        if (collections.status === 'rejected')
            failures.push('Customer collections');
        if (suppliers.status === 'rejected')
            failures.push('AEDC invoices');
        return { collections: collections.status === 'fulfilled' ? collections.value : null,
            suppliers: suppliers.status === 'fulfilled' ? suppliers.value : null, failures };
    });
    app.get('/api/v1/ops/executive/energy', options, async (request, reply) => {
        reply.header('Cache-Control', 'private, no-store');
        const input = rangeQuery.safeParse(request.query);
        if (!input.success)
            return reply.code(400).send({ message: 'Choose a valid reporting window.' });
        if (request.staffAccess.sites !== null)
            return reply.code(403).send({ message: 'Estate-wide energy figures require all-site access.' });
        const service = app.steamaOperationsService;
        if (!service)
            return reply.code(503).send({ message: 'Energy data is temporarily unavailable.' });
        const { from, to, period, refresh } = input.data;
        const range = { from, to };
        const force = refresh === 'true';
        const [operations, energy, revenue, floors] = await Promise.allSettled([
            service.getOverview(force), service.getEnergyMix(period, force, range),
            service.getRevenueAnalysis(period, force, range), service.getFloorAnalysis(period, force, range)
        ]);
        const failures = [];
        const value = (result, name) => {
            if (result.status === 'fulfilled')
                return result.value;
            failures.push(name);
            return null;
        };
        const estate = value(operations, 'Estate health');
        const mix = value(energy, 'Energy mix');
        const valuation = value(revenue, 'Energy valuation');
        const floor = value(floors, 'Floor performance');
        return {
            operations: estate && { dataSource: estate.dataSource, summary: estate.summary, exceptions: estate.exceptions },
            energyMix: mix && { dataSource: mix.dataSource, summary: mix.summary, sourceTopology: mix.sourceTopology, buckets: mix.buckets },
            revenue: valuation && { dataSource: valuation.dataSource, summary: valuation.summary, tariff: valuation.tariff,
                sourceTopology: valuation.sourceTopology, buckets: valuation.buckets },
            floorAnalysis: floor && { dataSource: floor.dataSource, floors: floor.floors.map((item) => ({ key: item.key, label: item.label,
                    positionCount: item.positionCount, reportingPositionCount: item.reportingPositionCount, usageKwh: item.usageKwh,
                    estimatedValueNgn: item.estimatedValueNgn })) },
            failures
        };
    });
}
