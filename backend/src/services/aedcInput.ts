import { z } from 'zod';

const dateOnly = z.iso.date();
const text = (max: number) => z.string().trim().min(1).max(max);
const amount = z.number().finite().nonnegative();
const money = amount.max(1e12).multipleOf(0.01);

export const billInput = z.object({
  documentId: z.uuid().optional(),
  correction: z.object({id:z.uuid(),updatedAt:z.iso.datetime(),reason:text(500)}).optional(),
  history: z.array(z.object({
    date: dateOnly, kind: z.enum(['bill','payment']), amountKobo: z.number().int().nonnegative().max(1e14)
  })).max(12).optional(),
  billNumber: text(80),
  accountNumber: text(80),
  meterNumber: text(80),
  billingPeriodStart: dateOnly,
  billingPeriodEnd: dateOnly,
  billingCycle: text(80),
  dueDate: z.union([dateOnly, z.literal(''), z.null()]).optional().transform((value) => value || null),
  previousActualReadingKwh: amount,
  latestActualReadingKwh: amount,
  multiplier: z.number().finite().positive(),
  billedUnitsKwh: amount,
  tariffNgnPerKwh: z.number().finite().positive(),
  vatRatePercent: amount,
  energyChargeNgn: money,
  vatAmountNgn: money,
  currentBillNgn: money,
  paymentNgn: money,
  netArrearsNgn: z.number().finite().max(1e12).min(-1e12).multipleOf(0.01),
  totalAmountDueNgn: z.number().finite().max(1e12).min(-1e12).multipleOf(0.01),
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
