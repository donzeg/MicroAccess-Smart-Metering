"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = require("node:crypto");
const vitest_1 = require("vitest");
const integrations_js_1 = require("../../src/customerPortal/integrations.js");
const body = Buffer.from('{ "event": "charge.success", "data": {"reference":"MSM-PAY-1"} }');
const privateKey = 'isolated-legacy-key';
const signingSecret = 'isolated-signing-secret';
(0, vitest_1.describe)('Paystack customer webhook verification', () => {
    (0, vitest_1.it)('checks the signed raw body and timestamp using the configured signing secret', () => {
        const gateway = new integrations_js_1.PaystackCustomerGateway(privateKey, 'https://customer.example.test', signingSecret);
        const sign = (timestamp) => {
            const digest = (0, node_crypto_1.createHmac)('sha512', signingSecret).update(timestamp + '.').update(body).digest('hex');
            return `t=${timestamp},v1=whk_fixture:${digest}`;
        };
        const now = Math.floor(Date.now() / 1000);
        (0, vitest_1.expect)(gateway.authentic(body, sign(now), undefined)).toBe(true);
        (0, vitest_1.expect)(gateway.authentic(Buffer.from(JSON.stringify(JSON.parse(body.toString()))), sign(now), undefined)).toBe(false);
        (0, vitest_1.expect)(gateway.authentic(body, sign(now - 360), undefined)).toBe(false);
    });
    (0, vitest_1.it)('permits legacy signatures only without a configured webhook signing secret', () => {
        const signature = (0, node_crypto_1.createHmac)('sha512', privateKey).update(body).digest('hex');
        const legacy = new integrations_js_1.PaystackCustomerGateway(privateKey, 'https://customer.example.test', '');
        const current = new integrations_js_1.PaystackCustomerGateway(privateKey, 'https://customer.example.test', signingSecret);
        (0, vitest_1.expect)(legacy.authentic(body, undefined, signature)).toBe(true);
        (0, vitest_1.expect)(legacy.authentic(body, 'malformed-current-signature', signature)).toBe(false);
        (0, vitest_1.expect)(current.authentic(body, undefined, signature)).toBe(false);
    });
});
