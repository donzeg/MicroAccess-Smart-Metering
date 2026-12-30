"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerPurchaseRoutes = void 0;
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const initiateSchema = zod_1.z.object({
    customerId: zod_1.z.string().min(1),
    amount: zod_1.z.number().positive()
});
const idParamsSchema = zod_1.z.object({
    purchaseId: zod_1.z.string().uuid()
});
const paymentCallbackSchema = zod_1.z.object({
    purchaseId: zod_1.z.string().uuid(),
    status: zod_1.z.enum(['confirmed', 'failed']),
    amount: zod_1.z.number().positive().optional(),
    providerReference: zod_1.z.string().min(1).optional()
});
const retryPendingSchema = zod_1.z.object({
    limit: zod_1.z.number().int().min(1).max(100).default(20)
});
const reconciliationEvidenceSchema = zod_1.z.object({
    providerStatus: zod_1.z.literal('credited'),
    providerReference: zod_1.z.string().min(1).max(200),
    observedAt: zod_1.z.coerce.date(),
    source: zod_1.z.enum(['provider_transaction', 'provider_confirmation']),
    note: zod_1.z.string().min(3).max(1000)
});
const auditLogQuerySchema = zod_1.z.object({
    limit: zod_1.z.coerce.number().int().min(1).max(500).default(100)
});
const auditLogListQuerySchema = zod_1.z.object({
    purchaseId: zod_1.z.string().uuid().optional(),
    action: zod_1.z.string().min(1).max(120).optional(),
    correlationId: zod_1.z.string().min(1).max(200).optional(),
    fromCreatedAt: zod_1.z.coerce.date().optional(),
    toCreatedAt: zod_1.z.coerce.date().optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(500).default(100),
    offset: zod_1.z.coerce.number().int().min(0).max(5000).default(0)
});
const registerPurchaseRoutes = async (app) => {
    app.post('/api/v1/purchases/initiate', {
        onRequest: [
            app.verifyJwt,
            app.requireRoles(['management', 'customer']),
            app.rateLimitGuard('purchases_initiate')
        ]
    }, async (request, reply) => {
        const parsed = initiateSchema.safeParse(request.body);
        if (!parsed.success) {
            return reply.code(400).send({ message: 'Invalid initiate payload', errors: parsed.error.flatten() });
        }
        if (request.user?.role === 'customer' && request.user.customerId !== parsed.data.customerId) {
            return reply.code(403).send({ message: 'Forbidden' });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        const purchase = await app.purchaseService.initiate(parsed.data.customerId, parsed.data.amount, correlationId);
        return reply.code(201).send(purchase);
    });
    app.post('/api/v1/purchases/:purchaseId/payment-confirmed', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const params = idParamsSchema.safeParse(request.params);
        if (!params.success) {
            return reply.code(400).send({ message: 'Invalid purchase id' });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        try {
            const purchase = await app.purchaseService.markPaymentConfirmed(params.data.purchaseId, correlationId);
            return reply.send(purchase);
        }
        catch {
            return reply.code(404).send({ message: 'Purchase not found' });
        }
    });
    app.post('/api/v1/payments/callback', { onRequest: [app.rateLimitGuard('callback')] }, async (request, reply) => {
        const parsed = paymentCallbackSchema.safeParse(request.body);
        if (!parsed.success) {
            return reply.code(400).send({ message: 'Invalid callback payload', errors: parsed.error.flatten() });
        }
        const verification = app.callbackSecurityService.verify(request.headers, parsed.data);
        if (!verification.ok) {
            return reply.code(401).send({ message: 'Invalid callback authentication', reason: verification.reason });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        try {
            const purchase = await app.purchaseService.processPaymentCallback(parsed.data, correlationId);
            return reply.send(purchase);
        }
        catch {
            return reply.code(404).send({ message: 'Purchase not found' });
        }
    });
    app.post('/api/v1/purchases/retry-pending', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const parsed = retryPendingSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
            return reply.code(400).send({ message: 'Invalid retry request payload', errors: parsed.error.flatten() });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        const result = await app.purchaseService.retryPendingCredits(parsed.data.limit, correlationId);
        return reply.send(result);
    });
    app.post('/api/v1/purchases/:purchaseId/credit-provider', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const params = idParamsSchema.safeParse(request.params);
        if (!params.success) {
            return reply.code(400).send({ message: 'Invalid purchase id' });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        try {
            const purchase = await app.purchaseService.creditViaProvider(params.data.purchaseId, correlationId);
            return reply.send(purchase);
        }
        catch {
            return reply.code(404).send({ message: 'Purchase not found' });
        }
    });
    app.post('/api/v1/purchases/:purchaseId/reconcile', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const params = idParamsSchema.safeParse(request.params);
        if (!params.success) {
            return reply.code(400).send({ message: 'Invalid purchase id' });
        }
        const evidence = reconciliationEvidenceSchema.safeParse(request.body);
        if (!evidence.success) {
            return reply.code(400).send({ message: 'Authoritative provider evidence is required for reconciliation', errors: evidence.error.flatten() });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        try {
            const purchase = await app.purchaseService.reconcile(params.data.purchaseId, correlationId, {
                ...evidence.data,
                observedAt: evidence.data.observedAt.toISOString()
            });
            return reply.send(purchase);
        }
        catch {
            return reply.code(404).send({ message: 'Purchase not found' });
        }
    });
    app.post('/api/v1/purchases/reconcile-failed', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const parsed = retryPendingSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
            return reply.code(400).send({ message: 'Invalid reconcile request payload', errors: parsed.error.flatten() });
        }
        const correlationId = request.headers['x-correlation-id']?.toString() ?? (0, node_crypto_1.randomUUID)();
        const result = await app.purchaseService.reconcileFailedPurchases(parsed.data.limit, correlationId);
        return reply.send(result);
    });
    app.get('/api/v1/purchases/:purchaseId', {
        onRequest: [app.verifyJwt, app.requireRoles(['management', 'customer']), app.rateLimitGuard('reads')]
    }, async (request, reply) => {
        const params = idParamsSchema.safeParse(request.params);
        if (!params.success) {
            return reply.code(400).send({ message: 'Invalid purchase id' });
        }
        try {
            const purchase = await app.purchaseService.getById(params.data.purchaseId);
            if (request.user?.role === 'customer' && request.user.customerId !== purchase.customerId) {
                return reply.code(403).send({ message: 'Forbidden' });
            }
            return reply.send(purchase);
        }
        catch {
            return reply.code(404).send({ message: 'Purchase not found' });
        }
    });
    app.get('/api/v1/purchases/audit-logs', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const query = auditLogListQuerySchema.safeParse(request.query ?? {});
        if (!query.success) {
            return reply.code(400).send({ message: 'Invalid request parameters', errors: query.error.flatten() });
        }
        const logs = await app.purchaseService.queryAuditLogs({
            ...query.data,
            fromCreatedAt: query.data.fromCreatedAt?.toISOString(),
            toCreatedAt: query.data.toCreatedAt?.toISOString()
        });
        return reply.send({
            filters: {
                purchaseId: query.data.purchaseId ?? null,
                action: query.data.action ?? null,
                correlationId: query.data.correlationId ?? null,
                fromCreatedAt: query.data.fromCreatedAt?.toISOString() ?? null,
                toCreatedAt: query.data.toCreatedAt?.toISOString() ?? null,
                limit: query.data.limit,
                offset: query.data.offset
            },
            logs
        });
    });
    app.get('/api/v1/purchases/:purchaseId/audit-logs', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const params = idParamsSchema.safeParse(request.params);
        const query = auditLogQuerySchema.safeParse(request.query ?? {});
        if (!params.success || !query.success) {
            return reply.code(400).send({ message: 'Invalid request parameters' });
        }
        try {
            await app.purchaseService.getById(params.data.purchaseId);
            const logs = await app.purchaseService.getAuditLogs(params.data.purchaseId, query.data.limit);
            return reply.send({
                purchaseId: params.data.purchaseId,
                logs
            });
        }
        catch {
            return reply.code(404).send({ message: 'Purchase not found' });
        }
    });
};
exports.registerPurchaseRoutes = registerPurchaseRoutes;
