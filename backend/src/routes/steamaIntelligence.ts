import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { SteamaReadOnlyError } from '../services/steamaReadOnlyClient.js';

const querySchema = z.object({
  refresh: z.enum(['true', 'false']).optional().default('false'),
  days: z.coerce.number().int().min(1).max(366).optional().default(30)
});

const paymentTestPreparationSchema = z.object({
  customerId: z.string().min(1).max(120),
  amountNgn: z.number().positive().max(100_000),
  reference: z.string().min(8).max(120),
  expectedStartingBalanceNgn: z.number().finite(),
  approvalReference: z.string().min(1).max(200)
});

const sendProviderError = (error: unknown, reply: FastifyReply): FastifyReply => {
  if (error instanceof SteamaReadOnlyError) {
    return reply.code(error.status === 401 || error.status === 403 ? 502 : 503).send({
      code: error.code,
      message: 'SteamaCo intelligence is temporarily unavailable.'
    });
  }
  return reply.code(503).send({ code: 'provider_data_unavailable', message: 'SteamaCo intelligence is temporarily unavailable.' });
};

export const registerSteamaIntelligenceRoutes = async (app: FastifyInstance): Promise<void> => {
  app.get(
    '/api/v1/ops/steama/intelligence',
    { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] },
    async (request, reply) => {
      if (!app.steamaIntelligenceService) {
        return reply.code(503).send({ code: 'provider_not_configured', message: 'SteamaCo intelligence is not configured.' });
      }
      const parsed = querySchema.safeParse(request.query);
      if (!parsed.success) return reply.code(400).send({ code: 'invalid_query', message: 'Invalid intelligence query.' });
      try {
        return await app.steamaIntelligenceService.getSnapshot(parsed.data.refresh === 'true', parsed.data.days);
      } catch (error) {
        request.log.error({ errorCode: error instanceof Error ? error.message.split(':')[0] : 'unknown' }, 'Steama intelligence failed');
        return sendProviderError(error, reply);
      }
    }
  );

  app.post(
    '/api/v1/ops/steama/payment-tests/prepare',
    { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] },
    async (request, reply) => {
      if (!app.steamaIntelligenceService) {
        return reply.code(503).send({ code: 'provider_not_configured', message: 'SteamaCo intelligence is not configured.' });
      }
      const parsed = paymentTestPreparationSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ code: 'invalid_test_preparation', message: 'Invalid controlled payment-test preparation.', errors: parsed.error.flatten() });
      }
      try {
        return await app.steamaIntelligenceService.preparePaymentTest(parsed.data);
      } catch (error) {
        request.log.error({ errorCode: error instanceof Error ? error.message.split(':')[0] : 'unknown' }, 'Payment test preparation failed');
        return sendProviderError(error, reply);
      }
    }
  );
};
