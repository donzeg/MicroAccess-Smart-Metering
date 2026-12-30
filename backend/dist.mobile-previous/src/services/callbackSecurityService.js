"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CallbackSecurityService = void 0;
const node_crypto_1 = require("node:crypto");
const canonicalJson_js_1 = require("../utils/canonicalJson.js");
class CallbackSecurityService {
    options;
    seenCallbackIds = new Map();
    constructor(options) {
        this.options = options;
    }
    verify(requestHeaders, payload) {
        if (!this.options.secret) {
            return { ok: false, reason: 'callback_secret_not_configured' };
        }
        const headers = this.extractHeaders(requestHeaders);
        if (!headers) {
            return { ok: false, reason: 'missing_callback_headers' };
        }
        const timestampMs = Number(headers.timestamp) * 1000;
        if (!Number.isFinite(timestampMs)) {
            return { ok: false, reason: 'invalid_callback_timestamp' };
        }
        const now = Date.now();
        const toleranceMs = this.options.toleranceSeconds * 1000;
        if (Math.abs(now - timestampMs) > toleranceMs) {
            return { ok: false, reason: 'callback_timestamp_outside_tolerance' };
        }
        this.sweepExpired(now);
        if (this.seenCallbackIds.has(headers.callbackId)) {
            return { ok: false, reason: 'replayed_callback_id' };
        }
        const expectedSignature = this.sign(headers.timestamp, headers.callbackId, payload);
        if (!this.safeCompare(expectedSignature, headers.signature)) {
            return { ok: false, reason: 'invalid_callback_signature' };
        }
        this.seenCallbackIds.set(headers.callbackId, now + toleranceMs);
        return { ok: true };
    }
    sign(timestamp, callbackId, payload) {
        const canonicalPayload = (0, canonicalJson_js_1.canonicalStringify)(payload);
        const content = `${timestamp}.${callbackId}.${canonicalPayload}`;
        return (0, node_crypto_1.createHmac)('sha256', this.options.secret).update(content).digest('hex');
    }
    extractHeaders(headers) {
        const callbackId = headers['x-callback-id'];
        const timestamp = headers['x-callback-timestamp'];
        const signature = headers['x-callback-signature'];
        if (typeof callbackId !== 'string' || typeof timestamp !== 'string' || typeof signature !== 'string') {
            return null;
        }
        if (callbackId.length === 0 || timestamp.length === 0 || signature.length === 0) {
            return null;
        }
        return { callbackId, timestamp, signature };
    }
    safeCompare(expected, actual) {
        const expectedBuffer = Buffer.from(expected);
        const actualBuffer = Buffer.from(actual);
        if (expectedBuffer.length !== actualBuffer.length) {
            return false;
        }
        return (0, node_crypto_1.timingSafeEqual)(expectedBuffer, actualBuffer);
    }
    sweepExpired(now) {
        for (const [callbackId, expiresAt] of this.seenCallbackIds.entries()) {
            if (expiresAt <= now) {
                this.seenCallbackIds.delete(callbackId);
            }
        }
    }
}
exports.CallbackSecurityService = CallbackSecurityService;
