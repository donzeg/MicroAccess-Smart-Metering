import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Pool } from 'pg';
import { registerFinancialRoutes } from './financial.js';
import { FinanceError } from '../services/financeRecords.js';

import { AedcBillConflictError } from '../types/aedcBill.js';

import { billInput } from '../services/aedcInput.js';

const listQuerySchema = z.object({
  id: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(120).optional().default(24)
});

export const registerAedcBillRoutes = async (app: FastifyInstance, { pool }: { pool?: Pool | null }): Promise<void> => {
  if (pool) registerFinancialRoutes(app, pool);
  const access = { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] };

  app.get('/api/v1/aedc-bills', access, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ code: 'invalid_query', message: 'Invalid AEDC bill query.' });
    }
    return { bills: await app.aedcBillService.list(parsed.data.limit, parsed.data.id) };
  });

  app.get('/api/v1/aedc-bills/latest', access, async () => ({
    bill: await app.aedcBillService.latest()
  }));

  app.post(
    '/api/v1/aedc-bills',
    { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] },
    async (request, reply) => {
      const parsed = billInput.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_aedc_bill',
          message: 'The AEDC bill contains missing or invalid values.',
          fields: parsed.error.flatten().fieldErrors
        });
      }
      if (!pool && (parsed.data.documentId || parsed.data.correction || parsed.data.history?.length)) {
        return reply.code(409).send({message:'Document storage and corrections require PostgreSQL.'});
      }
      try {
        const bill = await app.aedcBillService.record(parsed.data, `management:${request.user?.sub ?? 'unknown'}`);
        return reply.code(201).send(bill);
      } catch (error) {
        if (error instanceof FinanceError) {
          return reply.code(409).send({ message: error.message });
        }
        if (error instanceof AedcBillConflictError) {
          return reply.code(409).send({
            code: 'aedc_bill_already_recorded',
            message: 'This AEDC account and bill number have already been recorded.'
          });
        }
        throw error;
      }
    }
  );
};
