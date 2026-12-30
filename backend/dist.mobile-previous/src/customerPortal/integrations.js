"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendCustomerCode = exports.CustomerEmailDeliveryError = exports.PaystackCustomerGateway = exports.matchesSignature = exports.paymentDetails = void 0;
exports.resendPortalEmail = resendPortalEmail;
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
exports.paymentDetails = zod_1.z.object({
    id: zod_1.z.union([zod_1.z.string().min(1), zod_1.z.number().int()]).transform(String),
    status: zod_1.z.string(),
    domain: zod_1.z.string().optional(),
    reference: zod_1.z.string(),
    amount: zod_1.z.number().int(),
    currency: zod_1.z.string(),
    paid_at: zod_1.z.iso.datetime({ offset: true }).nullish(),
    channel: zod_1.z.string().nullish()
});
const matchesSignature = (secret, body, signature) => {
    if (!/^[0-9a-f]{128}$/i.test(signature))
        return false;
    return (0, node_crypto_1.timingSafeEqual)((0, node_crypto_1.createHmac)('sha512', secret).update(body).digest(), Buffer.from(signature, 'hex'));
};
exports.matchesSignature = matchesSignature;
class PaystackCustomerGateway {
    key;
    origin;
    signingSecret;
    constructor(key, origin, signingSecret) {
        this.key = key;
        this.origin = origin;
        this.signingSecret = signingSecret;
    }
    request(path, body) {
        return fetch(`https://api.paystack.co${path}`, {
            method: body ? 'POST' : 'GET',
            redirect: 'error',
            headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(12_000)
        });
    }
    async initialize(input) {
        const response = await this.request('/transaction/initialize', {
            ...input, currency: 'NGN', channels: ['bank_transfer'], callback_url: this.origin + '/payment-return'
        });
        const payload = zod_1.z.object({ status: zod_1.z.literal(true), data: zod_1.z.object({
                authorization_url: zod_1.z.url(), reference: zod_1.z.string()
            }) }).safeParse(await response.json());
        if (!response.ok || !payload.success || payload.data.data.reference !== input.reference) {
            throw new Error('payment_initialization_failed');
        }
        const url = new URL(payload.data.data.authorization_url);
        if (url.origin !== 'https://checkout.paystack.com' || url.username || url.password) {
            throw new Error('invalid_payment_url');
        }
        return url.href;
    }
    async verify(reference) {
        const response = await this.request('/transaction/verify/' + encodeURIComponent(reference));
        if (response.status === 404)
            return null;
        if (!response.ok)
            throw new Error('payment_verification_unavailable');
        return zod_1.z.object({ status: zod_1.z.literal(true), data: exports.paymentDetails }).parse(await response.json()).data;
    }
    authentic(body, signature, legacy) {
        if (!this.signingSecret)
            return !signature && !!legacy && (0, exports.matchesSignature)(this.key, body, legacy);
        if (!signature)
            return false;
        const pieces = signature.split(',').map((part) => part.trim());
        const timestamp = pieces.find((part) => part.startsWith('t='))?.slice(2);
        if (!timestamp || !/^\d{10}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300)
            return false;
        const message = Buffer.concat([Buffer.from(timestamp + '.'), body]);
        return pieces.some((part) => {
            const match = /^v1=whk_[A-Za-z0-9_-]+:([a-f0-9]+)$/i.exec(part);
            return !!match && (0, exports.matchesSignature)(this.signingSecret, message, match[1]);
        });
    }
}
exports.PaystackCustomerGateway = PaystackCustomerGateway;
class CustomerEmailDeliveryError extends Error {
    status;
    reason;
    constructor(status, reason) {
        super('email_delivery_unavailable');
        this.status = status;
        this.reason = reason;
    }
}
exports.CustomerEmailDeliveryError = CustomerEmailDeliveryError;
const sendCustomerCode = async (key, from, to, code) => {
    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            from, to, subject: 'Your MicroAccess verification code',
            text: `Your verification code is ${code}. It expires in 10 minutes. If you did not request it, you can ignore this email.`
        }),
        signal: AbortSignal.timeout(10_000)
    });
    if (!response.ok) {
        const detail = zod_1.z.object({ name: zod_1.z.string().optional(), message: zod_1.z.string().optional() })
            .safeParse(await response.json().catch(() => null));
        const reason = detail.success ? detail.data : null;
        const failure = /domain (?:is )?not verified|verify.{0,30}domain/i.test(reason?.message ?? '')
            ? 'sender_domain_unverified'
            : /test(?:ing)? emails|own email/i.test(reason?.message ?? '') ? 'testing_recipient_restricted'
                : reason?.name && /^[a-z_]{2,40}$/.test(reason.name) ? reason.name : 'email_request_rejected';
        throw new CustomerEmailDeliveryError(response.status, failure);
    }
    await response.body?.cancel();
};
exports.sendCustomerCode = sendCustomerCode;
function resendPortalEmail(key, from) {
    const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    return {
        async send(to, subject, message, id, options) {
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST', headers: { ...headers, 'Idempotency-Key': 'msm-portal/' + id },
                redirect: 'error', signal: AbortSignal.timeout(10_000),
                body: JSON.stringify({ from, to, subject, text: message, ...options,
                    tags: [{ name: 'application', value: options ? 'msm-staff' : 'msm-customer-portal' }] })
            });
            if (!response.ok)
                throw new CustomerEmailDeliveryError(response.status, 'notification_send_failed');
            return zod_1.z.object({ id: zod_1.z.string().min(1) }).parse(await response.json()).id;
        },
        async status(id) {
            const response = await fetch('https://api.resend.com/emails/' + encodeURIComponent(id), {
                headers, redirect: 'error', signal: AbortSignal.timeout(10_000)
            });
            if (!response.ok)
                return null;
            return zod_1.z.object({ last_event: zod_1.z.string() }).parse(await response.json()).last_event.replace(/^email\./, '');
        }
    };
}
