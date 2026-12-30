"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimitPlugin = void 0;
const fastify_plugin_1 = __importDefault(require("fastify-plugin"));
const env_js_1 = require("../config/env.js");
const httpRateLimiterService_js_1 = require("../services/httpRateLimiterService.js");
const policies = {
    auth_login: { limit: env_js_1.env.authLoginLimitPerMinute, windowMs: 60_000 },
    purchases_initiate: { limit: env_js_1.env.purchaseInitiateLimitPerMinute, windowMs: 60_000 },
    callback: { limit: env_js_1.env.callbackLimitPerMinute, windowMs: 60_000 },
    management_ops: { limit: env_js_1.env.managementOpsLimitPerMinute, windowMs: 60_000 },
    reads: { limit: env_js_1.env.readsLimitPerMinute, windowMs: 60_000 }
};
exports.rateLimitPlugin = (0, fastify_plugin_1.default)(async (app) => {
    const limiter = new httpRateLimiterService_js_1.HttpRateLimiterService();
    const metrics = {
        auth_login: { allowed: 0, blocked: 0, lastBlockedAt: null },
        purchases_initiate: { allowed: 0, blocked: 0, lastBlockedAt: null },
        callback: { allowed: 0, blocked: 0, lastBlockedAt: null },
        management_ops: { allowed: 0, blocked: 0, lastBlockedAt: null },
        reads: { allowed: 0, blocked: 0, lastBlockedAt: null }
    };
    app.decorate('rateLimitTelemetrySnapshot', () => {
        return {
            auth_login: { ...metrics.auth_login },
            purchases_initiate: { ...metrics.purchases_initiate },
            callback: { ...metrics.callback },
            management_ops: { ...metrics.management_ops },
            reads: { ...metrics.reads }
        };
    });
    app.decorate('rateLimitGuard', (policyName) => {
        return async (request, reply) => {
            const policy = policies[policyName];
            const identity = request.user?.sub ?? request.ip ?? 'anonymous';
            const key = `${policyName}:${identity}`;
            const result = limiter.consume(key, policy.limit, policy.windowMs);
            if (!result.allowed) {
                metrics[policyName].blocked += 1;
                metrics[policyName].lastBlockedAt = new Date().toISOString();
                request.log.warn({
                    event: 'rate_limit_blocked',
                    policy: policyName,
                    identity,
                    limit: policy.limit,
                    windowMs: policy.windowMs,
                    retryAfterSeconds: result.retryAfterSeconds
                }, 'Request blocked by rate limit policy');
                await reply
                    .code(429)
                    .header('Retry-After', String(result.retryAfterSeconds))
                    .send({ message: 'Too many requests', policy: policyName, retryAfterSeconds: result.retryAfterSeconds });
                return;
            }
            metrics[policyName].allowed += 1;
        };
    });
});
