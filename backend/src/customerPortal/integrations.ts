import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const paymentDetails = z.object({
  id: z.union([z.string().min(1), z.number().int()]).transform(String),
  status: z.string(),
  domain: z.string().optional(),
  reference: z.string(),
  amount: z.number().int(),
  currency: z.string(),
  paid_at: z.iso.datetime({ offset: true }).nullish(),
  channel: z.string().nullish()
});
export type PaymentDetails = z.infer<typeof paymentDetails>;

export interface CustomerPaymentGateway {
  initialize(input: { email: string; amount: number; reference: string }): Promise<string>;
  verify(reference: string): Promise<PaymentDetails | null>;
  authentic(body: Buffer, signature: string | undefined, legacy: string | undefined): boolean;
}

export const matchesSignature = (secret: string, body: Buffer, signature: string): boolean => {
  if (!/^[0-9a-f]{128}$/i.test(signature)) return false;
  return timingSafeEqual(createHmac('sha512', secret).update(body).digest(), Buffer.from(signature, 'hex'));
};

export class PaystackCustomerGateway implements CustomerPaymentGateway {
  constructor(private readonly key: string, private readonly origin: string, private readonly signingSecret: string) {}

  private request(path: string, body?: object) {
    return fetch(`https://api.paystack.co${path}`, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12_000)
    });
  }

  async initialize(input: { email: string; amount: number; reference: string }): Promise<string> {
    const response = await this.request('/transaction/initialize', {
      ...input, currency: 'NGN', channels: ['bank_transfer'], callback_url: this.origin + '/payment-return'
    });
    const payload = z.object({ status: z.literal(true), data: z.object({
      authorization_url: z.url(), reference: z.string()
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

  async verify(reference: string): Promise<PaymentDetails | null> {
    const response = await this.request('/transaction/verify/' + encodeURIComponent(reference));
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('payment_verification_unavailable');
    return z.object({ status: z.literal(true), data: paymentDetails }).parse(await response.json()).data;
  }

  authentic(body: Buffer, signature: string | undefined, legacy: string | undefined): boolean {
    if (!this.signingSecret) return !signature && !!legacy && matchesSignature(this.key, body, legacy);
    if (!signature) return false;
    const pieces = signature.split(',').map((part) => part.trim());
    const timestamp = pieces.find((part) => part.startsWith('t='))?.slice(2);
    if (!timestamp || !/^\d{10}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
    const message = Buffer.concat([Buffer.from(timestamp + '.'), body]);
    return pieces.some((part) => {
      const match = /^v1=whk_[A-Za-z0-9_-]+:([a-f0-9]+)$/i.exec(part);
      return !!match && matchesSignature(this.signingSecret, message, match[1]);
    });
  }
}

export class CustomerEmailDeliveryError extends Error {
  constructor(readonly status: number, readonly reason: string) {
    super('email_delivery_unavailable');
  }
}

export const sendCustomerCode = async (key: string, from: string, to: string, code: string): Promise<void> => {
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
    const detail = z.object({ name: z.string().optional(), message: z.string().optional() })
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

export interface PortalEmail {
  send(to: string, subject: string, message: string, id: string, options?: {
    html: string; attachments: { filename: string; content: string }[];
  }): Promise<string>;
  status(id: string): Promise<string | null>;
}

export function resendPortalEmail(key: string, from: string): PortalEmail {
  const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  return {
    async send(to, subject, message, id, options) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { ...headers, 'Idempotency-Key': 'msm-portal/' + id },
        redirect: 'error', signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({ from, to, subject, text: message, ...options,
          tags: [{ name: 'application', value: options ? 'msm-staff' : 'msm-customer-portal' }] })
      });
      if (!response.ok) throw new CustomerEmailDeliveryError(response.status, 'notification_send_failed');
      return z.object({ id: z.string().min(1) }).parse(await response.json()).id;
    },
    async status(id) {
      const response = await fetch('https://api.resend.com/emails/' + encodeURIComponent(id), {
        headers, redirect: 'error', signal: AbortSignal.timeout(10_000)
      });
      if (!response.ok) return null;
      return z.object({ last_event: z.string() }).parse(await response.json()).last_event.replace(/^email\./, '');
    }
  };
}
