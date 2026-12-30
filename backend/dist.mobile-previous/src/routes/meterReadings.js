"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMeterReadingRoutes = void 0;
const zod_1 = require("zod");
const meterParamsSchema = zod_1.z.object({
    meterId: zod_1.z.string().min(1)
});
const ingestSchema = zod_1.z.object({
    readingKwh: zod_1.z.number().positive(),
    source: zod_1.z.enum(['manual', 'sync', 'provider']).default('manual'),
    recordedAt: zod_1.z.coerce.date().optional()
});
const listQuerySchema = zod_1.z.object({
    fromRecordedAt: zod_1.z.coerce.date().optional(),
    toRecordedAt: zod_1.z.coerce.date().optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(1000).default(200),
    offset: zod_1.z.coerce.number().int().min(0).max(10000).default(0)
});
const aggregateQuerySchema = zod_1.z.object({
    bucket: zod_1.z.enum(['hour', 'day']).default('day'),
    fromRecordedAt: zod_1.z.coerce.date().optional(),
    toRecordedAt: zod_1.z.coerce.date().optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(1000).default(200),
    offset: zod_1.z.coerce.number().int().min(0).max(10000).default(0)
});
const customerCanAccessMeter = async (app, customerId, meterId) => {
    const mappedMeters = await app.customerMeterRepository.findByCustomerId(customerId);
    return mappedMeters.some((meter) => meter.meterId === meterId);
};
const registerMeterReadingRoutes = async (app) => {
    app.post('/api/v1/meters/:meterId/readings', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const params = meterParamsSchema.safeParse(request.params);
        const payload = ingestSchema.safeParse(request.body);
        if (!params.success || !payload.success) {
            return reply.code(400).send({ message: 'Invalid ingest payload', errors: payload.success ? null : payload.error.flatten() });
        }
        const ingested = app.meterReadingService.ingest({
            meterId: params.data.meterId,
            readingKwh: payload.data.readingKwh,
            source: payload.data.source,
            recordedAt: payload.data.recordedAt?.toISOString() ?? new Date().toISOString()
        });
        return reply.code(201).send(ingested);
    });
    app.get('/api/v1/meters/:meterId/readings', { onRequest: [app.verifyJwt, app.requireRoles(['management', 'customer']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const params = meterParamsSchema.safeParse(request.params);
        const query = listQuerySchema.safeParse(request.query ?? {});
        if (!params.success || !query.success) {
            return reply.code(400).send({ message: 'Invalid read request parameters' });
        }
        if (request.user?.role === 'customer') {
            const customerId = request.user.customerId;
            if (!customerId) {
                return reply.code(403).send({ message: 'Forbidden' });
            }
            const canAccess = await customerCanAccessMeter(app, customerId, params.data.meterId);
            if (!canAccess) {
                return reply.code(403).send({ message: 'Forbidden' });
            }
        }
        const rows = app.meterReadingService.list({
            meterId: params.data.meterId,
            fromRecordedAt: query.data.fromRecordedAt?.toISOString(),
            toRecordedAt: query.data.toRecordedAt?.toISOString(),
            limit: query.data.limit,
            offset: query.data.offset
        });
        return reply.send({
            meterId: params.data.meterId,
            count: rows.length,
            rows
        });
    });
    app.get('/api/v1/meters/:meterId/readings/aggregates', { onRequest: [app.verifyJwt, app.requireRoles(['management', 'customer']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const params = meterParamsSchema.safeParse(request.params);
        const query = aggregateQuerySchema.safeParse(request.query ?? {});
        if (!params.success || !query.success) {
            return reply.code(400).send({ message: 'Invalid aggregate request parameters' });
        }
        if (request.user?.role === 'customer') {
            const customerId = request.user.customerId;
            if (!customerId) {
                return reply.code(403).send({ message: 'Forbidden' });
            }
            const canAccess = await customerCanAccessMeter(app, customerId, params.data.meterId);
            if (!canAccess) {
                return reply.code(403).send({ message: 'Forbidden' });
            }
        }
        const rows = app.meterReadingService.aggregate({
            meterId: params.data.meterId,
            bucket: query.data.bucket,
            fromRecordedAt: query.data.fromRecordedAt?.toISOString(),
            toRecordedAt: query.data.toRecordedAt?.toISOString(),
            limit: query.data.limit,
            offset: query.data.offset
        });
        return reply.send({
            meterId: params.data.meterId,
            bucket: query.data.bucket,
            count: rows.length,
            rows
        });
    });
};
exports.registerMeterReadingRoutes = registerMeterReadingRoutes;
