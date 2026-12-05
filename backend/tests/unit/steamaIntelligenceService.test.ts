import { describe, expect, it, vi } from 'vitest';

import { SteamaIntelligenceService } from '../../src/services/steamaIntelligenceService.js';
import type { SteamaIntelligenceRequester } from '../../src/services/steamaIntelligenceService.js';
import type { SteamaOperationsService } from '../../src/services/steamaOperationsService.js';

const overview = {
  dataSource: { retrievedAt: '2026-11-27T08:00:00.000Z' },
  meters: [
    {
      providerId: 'meter-1', meterNumber: '0308000187515', name: 'Solar meter', customerName: null,
      assigned: false, operationalRole: 'solar_source', connectivity: 'offline', lastReadingAt: null,
      latestReadingKwh: null, communicationMethod: '', simProvider: ''
    }
  ],
  customers: [
    {
      providerId: 'customer-1', displayName: 'Controlled test customer', accountBalance: 2500
    }
  ],
  warnings: []
};

describe('SteamaIntelligenceService', () => {
  it('assembles a read-only capability snapshot without issuing provider writes', async () => {
    const request = vi.fn(async ({ path }: { path: string }) => {
      if (path === '/my-account/') return { company_obj: { name: 'MicroAccess' }, can_read: true, can_create: false };
      if (path === '/sites/') return { results: [{ id: 'site-1', name: 'Na-Aka Hub' }] };
      if (path === '/alerts/') return { results: [{ id: 'alert-1', name: 'Offline meter' }] };
      if (path === '/reports/') return { results: [{ id: 'report-1', name: 'Meter report' }] };
      if (path.includes('availability-hours') || path.includes('/sites/site-1/') || path.startsWith('/stats/')) {
        return { results: [{ timestamp: '2026-11-27T00:00:00.000Z', value: 1 }] };
      }
      return { results: [] };
    });
    const operations = { getOverview: vi.fn().mockResolvedValue(overview) } as unknown as SteamaOperationsService;
    const requester = { request } as unknown as SteamaIntelligenceRequester;
    const service = new SteamaIntelligenceService(requester, operations, 60_000);

    const result = await service.getSnapshot(true, 30);

    expect(result.scope.companyName).toBe('MicroAccess');
    expect(result.summary.providerAlerts).toBe(1);
    expect(result.summary.providerReports).toBe(1);
    expect(result.onboarding.needsAttention).toBe(1);
    expect(result.writeReadiness.providerWritesEnabled).toBe(false);
    expect(request).toHaveBeenCalled();
    expect(request.mock.calls.every(([call]) => !['POST', 'PUT', 'PATCH', 'DELETE'].includes(String((call as { method?: string }).method ?? 'GET')))).toBe(true);
  });

  it('keeps each evidence window separate and shares concurrent requests for the same window', async () => {
    const operations = { getOverview: vi.fn().mockResolvedValue(overview) } as unknown as SteamaOperationsService;
    const request = vi.fn().mockResolvedValue({ results: [] });
    const service = new SteamaIntelligenceService({ request }, operations, 60_000);

    const [weekly, concurrent] = await Promise.all([service.getSnapshot(false, 7), service.getSnapshot(false, 7)]);
    const quarterly = await service.getSnapshot(false, 90);
    const cached = await service.getSnapshot(false, 7);
    const windowLength = ({ from, to }: { from: string; to: string }) =>
      (Date.parse(to) - Date.parse(from)) / 86_400_000;

    expect(concurrent).toBe(weekly);
    expect(windowLength(weekly.dataSource.range)).toBe(7);
    expect(windowLength(quarterly.dataSource.range)).toBe(90);
    expect(cached.dataSource).toMatchObject({ range: weekly.dataSource.range, cached: true });
    expect(operations.getOverview).toHaveBeenCalledTimes(2);
  });

  it('prepares but never executes a controlled payment test', async () => {
    const operations = { getOverview: vi.fn().mockResolvedValue(overview) } as unknown as SteamaOperationsService;
    const service = new SteamaIntelligenceService({ request: vi.fn() }, operations);

    const result = await service.preparePaymentTest({
      customerId: 'customer-1',
      amountNgn: 500,
      reference: 'MSM-TEST-20261127-001',
      expectedStartingBalanceNgn: 2500,
      approvalReference: 'MD approval 2026-11-27'
    });

    expect(result.executable).toBe(false);
    expect(result.readyForApproval).toBe(true);
    expect(result.requestPreview).toEqual({
      method: 'POST',
      path: '/customers/customer-1/transactions/',
      body: { amount: '500.00', category: 'PAY', reference: 'MSM-TEST-20261127-001' }
    });
  });
});
