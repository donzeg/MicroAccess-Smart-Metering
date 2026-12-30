"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SteamaProviderClient = exports.ProviderClient = void 0;
const node_crypto_1 = require("node:crypto");
const prepaidReference_js_1 = require("../utils/prepaidReference.js");
class ProviderClient {
    resultByKey = new Map();
    async postCustomerCredit(request) {
        const existing = this.resultByKey.get(request.idempotencyKey);
        if (existing) {
            return existing;
        }
        if (request.amount <= 0) {
            const failed = {
                providerReference: `prov-${(0, node_crypto_1.randomUUID)()}`,
                status: 'failed',
                reason: 'invalid_amount'
            };
            this.resultByKey.set(request.idempotencyKey, failed);
            return failed;
        }
        const success = {
            providerReference: `prov-${(0, node_crypto_1.randomUUID)()}`,
            status: 'success'
        };
        this.resultByKey.set(request.idempotencyKey, success);
        return success;
    }
}
exports.ProviderClient = ProviderClient;
class ProviderRequestThrottle {
    intervalMs;
    queue = Promise.resolve();
    nextAllowedAt = 0;
    constructor(requestsPerSecond) {
        this.intervalMs = Math.max(1, Math.ceil(1000 / Math.max(1, requestsPerSecond)));
    }
    async waitTurn() {
        const run = async () => {
            const now = Date.now();
            const delayMs = Math.max(0, this.nextAllowedAt - now);
            if (delayMs > 0) {
                await new Promise((resolve) => {
                    setTimeout(resolve, delayMs);
                });
            }
            this.nextAllowedAt = Math.max(this.nextAllowedAt, Date.now()) + this.intervalMs;
        };
        this.queue = this.queue.then(run, run);
        await this.queue;
    }
}
class SteamaProviderClient {
    options;
    cachedToken = null;
    throttle;
    constructor(options) {
        this.options = options;
        this.throttle = new ProviderRequestThrottle(options.requestsPerSecond);
    }
    async submitVerifiedPayment(customerId, amountKobo, reference) {
        if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0 ||
            !/^\d+$/.test(customerId) || (!(0, prepaidReference_js_1.isPrepaidTestReference)(reference) &&
            !/^MSM-PAY-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(reference)))
            throw new Error('invalid_payment_request');
        const token = await this.getAccessToken();
        await this.throttle.waitTurn();
        const response = await fetch(`${this.normalizeBaseUrl()}/customers/${customerId}/transactions/`, {
            method: 'POST',
            redirect: 'error',
            headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ amount: (amountKobo / 100).toFixed(2), category: 'PAY', reference }),
            signal: AbortSignal.timeout(this.options.timeoutMs)
        });
        if (response.status !== 201) {
            await response.body?.cancel();
            throw new Error(`payment_http_${response.status}`);
        }
        await response.body?.cancel();
    }
    async postCustomerCredit(request) {
        if (request.amount <= 0) {
            return {
                providerReference: `prov-${(0, node_crypto_1.randomUUID)()}`,
                status: 'failed',
                reason: 'invalid_amount'
            };
        }
        try {
            const token = await this.getAccessToken();
            await this.throttle.waitTurn();
            const endpoint = `${this.normalizeBaseUrl()}/customers/${encodeURIComponent(request.customerId)}/transactions/`;
            const body = {
                amount: request.amount.toFixed(2),
                category: 'PAY',
                reference: request.idempotencyKey
            };
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    Authorization: `Token ${token}`,
                    'Content-Type': 'application/json',
                    'Idempotency-Key': request.idempotencyKey
                },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(this.options.timeoutMs)
            });
            const payload = await this.readJson(response);
            if (!response.ok) {
                return {
                    providerReference: `prov-${(0, node_crypto_1.randomUUID)()}`,
                    status: 'failed',
                    reason: `${response.status >= 500 ? 'credit_uncertain' : 'credit_rejected'}:http_${response.status}:${this.extractMessage(payload)}`
                };
            }
            const providerReference = this.extractReference(payload) ?? `prov-${(0, node_crypto_1.randomUUID)()}`;
            return {
                providerReference,
                status: 'success'
            };
        }
        catch (error) {
            return {
                providerReference: `prov-${(0, node_crypto_1.randomUUID)()}`,
                status: 'failed',
                reason: `credit_uncertain:${error instanceof Error ? error.message : 'provider_unreachable'}`
            };
        }
    }
    async getAccessToken() {
        const now = Date.now();
        if (this.cachedToken && this.cachedToken.expiresAt > now) {
            return this.cachedToken.token;
        }
        const endpoint = `${this.normalizeBaseUrl()}${this.normalizePath(this.options.tokenPath)}`;
        await this.throttle.waitTurn();
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: this.options.username,
                password: this.options.password
            }),
            signal: AbortSignal.timeout(this.options.timeoutMs)
        });
        const payload = await this.readJson(response);
        if (!response.ok) {
            throw new Error(`token_request_failed_${response.status}`);
        }
        const token = this.extractToken(payload);
        if (!token) {
            throw new Error('token_missing_in_response');
        }
        const ttlSeconds = this.extractTtlSeconds(payload) ?? 50 * 60;
        this.cachedToken = {
            token,
            expiresAt: Date.now() + ttlSeconds * 1000
        };
        return token;
    }
    normalizeBaseUrl() {
        return this.options.baseUrl.replace(/\/+$/, '');
    }
    normalizePath(path) {
        if (path.startsWith('/')) {
            return path;
        }
        return `/${path}`;
    }
    extractToken(payload) {
        if (!payload || typeof payload !== 'object') {
            return null;
        }
        const value = payload;
        const token = value.token ?? value.auth_token ?? value.key;
        return typeof token === 'string' && token.length > 0 ? token : null;
    }
    extractTtlSeconds(payload) {
        if (!payload || typeof payload !== 'object') {
            return null;
        }
        const value = payload;
        const expiresIn = value.expires_in ?? value.expires;
        if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
            return expiresIn;
        }
        return null;
    }
    extractReference(payload) {
        if (!payload || typeof payload !== 'object') {
            return null;
        }
        const value = payload;
        const reference = value.id ?? value.reference ?? value.transaction_id ?? value.uuid;
        if (typeof reference === 'number') {
            return String(reference);
        }
        if (typeof reference === 'string' && reference.length > 0) {
            return reference;
        }
        return null;
    }
    extractMessage(payload) {
        if (!payload || typeof payload !== 'object') {
            return 'unknown_error';
        }
        const value = payload;
        const message = value.message ?? value.detail ?? value.error;
        if (typeof message === 'string' && message.length > 0) {
            return message;
        }
        return 'unknown_error';
    }
    async readJson(response) {
        const text = await response.text();
        if (!text) {
            return {};
        }
        try {
            return JSON.parse(text);
        }
        catch {
            return { message: text };
        }
    }
}
exports.SteamaProviderClient = SteamaProviderClient;
