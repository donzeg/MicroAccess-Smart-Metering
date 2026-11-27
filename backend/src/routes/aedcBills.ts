import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

import { AedcBillConflictError } from '../types/aedcBill.js';

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = (max: number) => z.string().trim().min(1).max(max);
const amount = z.coerce.number().finite().nonnegative();

const bodySchema = z.object({
  billNumber: text(80),
  accountNumber: text(80),
  meterNumber: text(80),
  billingPeriodStart: dateOnly,
  billingPeriodEnd: dateOnly,
  billingCycle: text(80),
  dueDate: z.union([dateOnly, z.literal(''), z.null()]).optional().transform((value) => value || null),
  previousActualReadingKwh: amount,
  latestActualReadingKwh: amount,
  multiplier: z.coerce.number().finite().positive(),
  billedUnitsKwh: amount,
  tariffNgnPerKwh: z.coerce.number().finite().positive(),
  vatRatePercent: amount,
  energyChargeNgn: amount,
  vatAmountNgn: amount,
  currentBillNgn: amount,
  paymentNgn: amount,
  netArrearsNgn: z.coerce.number().finite(),
  totalAmountDueNgn: z.coerce.number().finite(),
  sourceReference: text(240),
  notes: z.string().trim().max(1000).optional().default('')
}).superRefine((value, context) => {
  if (value.billingPeriodEnd < value.billingPeriodStart) {
    context.addIssue({ code: 'custom', path: ['billingPeriodEnd'], message: 'Billing period end must not precede the start.' });
  }
  if (value.latestActualReadingKwh < value.previousActualReadingKwh) {
    context.addIssue({ code: 'custom', path: ['latestActualReadingKwh'], message: 'Latest reading must not be below the previous reading.' });
  }
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(120).optional().default(24)
});

export const registerAedcBillRoutes = async (app: FastifyInstance): Promise<void> => {
  const access = { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('reads')] };

  app.get('/api/v1/aedc-bills', access, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ code: 'invalid_query', message: 'Invalid AEDC bill query.' });
    }
    return { bills: await app.aedcBillService.list(parsed.data.limit) };
  });

  app.get('/api/v1/aedc-bills/latest', access, async () => ({
    bill: await app.aedcBillService.latest()
  }));

  app.post(
    '/api/v1/aedc-bills',
    { onRequest: [app.verifyJwt, app.requireRoles(['management']), app.rateLimitGuard('management_ops')] },
    async (request, reply) => {
      const parsed = bodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_aedc_bill',
          message: 'The AEDC bill contains missing or invalid values.',
          fields: parsed.error.flatten().fieldErrors
        });
      }
      try {
        const bill = await app.aedcBillService.record(parsed.data, `management:${request.user?.sub ?? 'unknown'}`);
        return reply.code(201).send(bill);
      } catch (error) {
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
