"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerSteamaIntelligenceRoutes = void 0;
const zod_1 = require("zod");
const steamaReadOnlyClient_js_1 = require("../services/steamaReadOnlyClient.js");
const querySchema = zod_1.z.object({
    refresh: zod_1.z.enum(['true', 'false']).optional().default('false'),
    days: zod_1.z.coerce.number().int().min(1).max(366).optional().default(30)
});
const paymentTestPreparationSchema = zod_1.z.object({
    customerId: zod_1.z.string().min(1).max(120),
    amountNgn: zod_1.z.number().positive().max(100_000),
    reference: zod_1.z.string().min(8).max(120),
    expectedStartingBalanceNgn: zod_1.z.number().finite(),
    approvalReference: zod_1.z.string().min(1).max(200)
});
const sendProviderError = (error, reply) => {
    if (error instanceof steamaReadOnlyClient_js_1.SteamaReadOnlyError) {
        return reply.code(error.status === 401 || error.status === 403 ? 502 : 503).send({
            code: error.code,
            message: 'SteamaCo intelligence is temporarily unavailable.'
        });
    }
    return reply.code(503).send({ code: 'provider_data_unavailable', message: 'SteamaCo intelligence is temporarily unavailable.' });
};
const registerSteamaIntelligenceRoutes = async (app) => {
    app.get('/api/v1/ops/steama/intelligence', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] }, async (request, reply) => {
        if (!app.steamaIntelligenceService) {
            return reply.code(503).send({ code: 'provider_not_configured', message: 'SteamaCo intelligence is not configured.' });
        }
        const parsed = querySchema.safeParse(request.query);
        if (!parsed.success)
            return reply.code(400).send({ code: 'invalid_query', message: 'Invalid intelligence query.' });
        try {
            return await app.steamaIntelligenceService.getSnapshot(parsed.data.refresh === 'true', parsed.data.days);
        }
        catch (error) {
            request.log.error({ errorCode: error instanceof Error ? error.message.split(':')[0] : 'unknown' }, 'Steama intelligence failed');
            return sendProviderError(error, reply);
        }
    });
    app.post('/api/v1/ops/steama/payment-tests/prepare', { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        if (!app.steamaIntelligenceService) {
            return reply.code(503).send({ code: 'provider_not_configured', message: 'SteamaCo intelligence is not configured.' });
        }
        const parsed = paymentTestPreparationSchema.safeParse(request.body);
        if (!parsed.success) {
            return reply.code(400).send({ code: 'invalid_test_preparation', message: 'Invalid controlled payment-test preparation.', errors: parsed.error.flatten() });
        }
        try {
            return await app.steamaIntelligenceService.preparePaymentTest(parsed.data);
        }
        catch (error) {
            request.log.error({ errorCode: error instanceof Error ? error.message.split(':')[0] : 'unknown' }, 'Payment test preparation failed');
            return sendProviderError(error, reply);
        }
    });
};
exports.registerSteamaIntelligenceRoutes = registerSteamaIntelligenceRoutes;
