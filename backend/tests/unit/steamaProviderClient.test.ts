import { afterEach, describe, expect, it, vi } from 'vitest';

import { SteamaProviderClient } from '../../src/services/providerClient.js';

const options = {
  baseUrl: 'https://api.steama.test',
  tokenPath: '/token-auth/',
  username: 'tenant-user',
  password: 'tenant-password',
  timeoutMs: 5_000,
  requestsPerSecond: 1000
};

describe('SteamaProviderClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('posts a PAY transaction using the documented amount and reference fields', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'secret-token' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'transaction-42' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new SteamaProviderClient(options);
    const result = await client.postCustomerCredit({ customerId: 'customer 1', amount: 250.5, idempotencyKey: 'MSM-TEST-001' });

    expect(result).toMatchObject({ status: 'success', providerReference: 'transaction-42' });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.steama.test/customers/customer%201/transactions/',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Idempotency-Key': 'MSM-TEST-001' }),
        body: JSON.stringify({ amount: '250.50', category: 'PAY', reference: 'MSM-TEST-001' })
      })
    );
  });

  it('marks a server failure as uncertain so it is reconciled before retry', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: 'secret-token' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'temporarily unavailable' }), { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await new SteamaProviderClient(options).postCustomerCredit({
      customerId: 'customer-1', amount: 100, idempotencyKey: 'MSM-TEST-002'
    });

    expect(result.status).toBe('failed');
    expect(result.reason).toContain('credit_uncertain:http_503');
  });
});
