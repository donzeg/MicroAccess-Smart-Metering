"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMeterAnalyticsRoutes = void 0;
const zod_1 = require("zod");
const analyticsQuerySchema = zod_1.z.object({
    customerId: zod_1.z.string().min(1).optional(),
    fromRecordedAt: zod_1.z.coerce.date().optional(),
    toRecordedAt: zod_1.z.coerce.date().optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(500).default(10)
});
const resolveMeterIds = async (app, customerId) => {
    if (!customerId) {
        return undefined;
    }
    const mappings = await app.customerMeterRepository.findByCustomerId(customerId);
    return mappings.map((entry) => entry.meterId);
};
const registerMeterAnalyticsRoutes = async (app) => {
    app.get('/api/v1/ops/meters/analytics/summary', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const query = analyticsQuerySchema.safeParse(request.query ?? {});
        if (!query.success) {
            return reply.code(400).send({ message: 'Invalid analytics query parameters', errors: query.error.flatten() });
        }
        const meterIds = await resolveMeterIds(app, query.data.customerId);
        const summary = app.meterReadingService.getAnalyticsSummary({
            meterIds,
            fromRecordedAt: query.data.fromRecordedAt?.toISOString(),
            toRecordedAt: query.data.toRecordedAt?.toISOString()
        });
        return reply.send({
            filters: {
                customerId: query.data.customerId ?? null,
                fromRecordedAt: query.data.fromRecordedAt?.toISOString() ?? null,
                toRecordedAt: query.data.toRecordedAt?.toISOString() ?? null
            },
            summary
        });
    });
    app.get('/api/v1/ops/meters/analytics/top-consumers', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const query = analyticsQuerySchema.safeParse(request.query ?? {});
        if (!query.success) {
            return reply.code(400).send({ message: 'Invalid analytics query parameters', errors: query.error.flatten() });
        }
        const meterIds = await resolveMeterIds(app, query.data.customerId);
        const rows = app.meterReadingService.getTopConsumers({
            meterIds,
            fromRecordedAt: query.data.fromRecordedAt?.toISOString(),
            toRecordedAt: query.data.toRecordedAt?.toISOString()
        }, query.data.limit);
        return reply.send({
            filters: {
                customerId: query.data.customerId ?? null,
                fromRecordedAt: query.data.fromRecordedAt?.toISOString() ?? null,
                toRecordedAt: query.data.toRecordedAt?.toISOString() ?? null,
                limit: query.data.limit
            },
            rows
        });
    });
};
exports.registerMeterAnalyticsRoutes = registerMeterAnalyticsRoutes;
