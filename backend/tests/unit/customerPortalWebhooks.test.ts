import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PaystackCustomerGateway } from '../../src/customerPortal/integrations.js';

const body = Buffer.from('{ "event": "charge.success", "data": {"reference":"MSM-PAY-1"} }');
const privateKey = 'isolated-legacy-key';
const signingSecret = 'isolated-signing-secret';

describe('Paystack customer webhook verification', () => {
  it('checks the signed raw body and timestamp using the configured signing secret', () => {
    const gateway = new PaystackCustomerGateway(privateKey, 'https://customer.example.test', signingSecret);
    const sign = (timestamp: number) => {
      const digest = createHmac('sha512', signingSecret).update(timestamp + '.').update(body).digest('hex');
      return `t=${timestamp},v1=whk_fixture:${digest}`;
    };
    const now = Math.floor(Date.now() / 1000);
    expect(gateway.authentic(body, sign(now), undefined)).toBe(true);
    expect(gateway.authentic(Buffer.from(JSON.stringify(JSON.parse(body.toString()))), sign(now), undefined)).toBe(false);
    expect(gateway.authentic(body, sign(now - 360), undefined)).toBe(false);
  });

  it('permits legacy signatures only without a configured webhook signing secret', () => {
    const signature = createHmac('sha512', privateKey).update(body).digest('hex');
    const legacy = new PaystackCustomerGateway(privateKey, 'https://customer.example.test', '');
    const current = new PaystackCustomerGateway(privateKey, 'https://customer.example.test', signingSecret);
    expect(legacy.authentic(body, undefined, signature)).toBe(true);
    expect(legacy.authentic(body, 'malformed-current-signature', signature)).toBe(false);
    expect(current.authentic(body, undefined, signature)).toBe(false);
  });
});
