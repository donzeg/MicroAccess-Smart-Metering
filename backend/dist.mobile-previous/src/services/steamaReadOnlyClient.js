"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SteamaReadOnlyClient = exports.SteamaReadOnlyError = void 0;
class SteamaReadOnlyError extends Error {
    code;
    status;
    requestPath;
    constructor(code, status, requestPath) {
        super(`${code}:${status ?? 'none'}:${requestPath}`);
        this.code = code;
        this.status = status;
        this.requestPath = requestPath;
        this.name = 'SteamaReadOnlyError';
    }
}
exports.SteamaReadOnlyError = SteamaReadOnlyError;
class RequestThrottle {
    intervalMs;
    nextAllowedAt = 0;
    queue = Promise.resolve();
    constructor(requestsPerSecond) {
        this.intervalMs = Math.max(1, Math.ceil(1000 / Math.max(1, requestsPerSecond)));
    }
    async waitTurn() {
        const run = async () => {
            const delayMs = Math.max(0, this.nextAllowedAt - Date.now());
            if (delayMs > 0) {
                await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
            this.nextAllowedAt = Math.max(this.nextAllowedAt, Date.now()) + this.intervalMs;
        };
        this.queue = this.queue.then(run, run);
        await this.queue;
    }
}
const readJson = async (response, requestPath) => {
    const body = await response.text();
    if (body.length === 0) {
        return null;
    }
    try {
        return JSON.parse(body);
    }
    catch {
        throw new SteamaReadOnlyError('invalid_json_response', response.status, requestPath);
    }
};
class SteamaReadOnlyClient {
    options;
    throttle;
    cachedToken = null;
    constructor(options) {
        this.options = options;
        this.throttle = new RequestThrottle(options.requestsPerSecond);
    }
    async request(request) {
        const method = request.method ?? 'GET';
        this.assertReadOnlyMethod(method);
        const requestPath = this.validatePath(request.path);
        const url = this.buildUrl(requestPath, request.query);
        return this.performAuthorizedRequest(method, url, requestPath, true);
    }
    async performAuthorizedRequest(method, url, requestPath, mayRefreshToken, rateLimitRetries = 2) {
        const token = await this.getToken();
        await this.throttle.waitTurn();
        let response;
        try {
            response = await fetch(url, {
                method,
                redirect: 'error',
                headers: {
                    Authorization: `Token ${token}`,
                    Accept: 'application/json'
                },
                signal: AbortSignal.timeout(this.options.timeoutMs)
            });
        }
        catch {
            throw new SteamaReadOnlyError('provider_unreachable', null, requestPath);
        }
        if (response.status === 401 && mayRefreshToken) {
            this.cachedToken = null;
            return this.performAuthorizedRequest(method, url, requestPath, false, rateLimitRetries);
        }
        if (response.status === 429 && rateLimitRetries > 0) {
            const retryAfterSeconds = Number(response.headers.get('retry-after'));
            const retryNumber = 3 - rateLimitRetries;
            const delayMs = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                ? Math.min(5_000, retryAfterSeconds * 1_000)
                : 500 * Math.pow(2, retryNumber - 1);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            return this.performAuthorizedRequest(method, url, requestPath, mayRefreshToken, rateLimitRetries - 1);
        }
        if (!response.ok) {
            throw new SteamaReadOnlyError('provider_http_error', response.status, requestPath);
        }
        if (method === 'HEAD') {
            return null;
        }
        return (await readJson(response, requestPath));
    }
    async getToken() {
        if (this.cachedToken && this.cachedToken.expiresAt > Date.now()) {
            return this.cachedToken.value;
        }
        const tokenPath = this.validatePath(this.options.tokenPath);
        const url = this.buildUrl(tokenPath);
        await this.throttle.waitTurn();
        let response;
        try {
            response = await fetch(url, {
                method: 'POST',
                redirect: 'error',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json'
                },
                body: JSON.stringify({
                    username: this.options.username,
                    password: this.options.password
                }),
                signal: AbortSignal.timeout(this.options.timeoutMs)
            });
        }
        catch {
            throw new SteamaReadOnlyError('token_provider_unreachable', null, tokenPath);
        }
        if (!response.ok) {
            throw new SteamaReadOnlyError('token_request_failed', response.status, tokenPath);
        }
        const payload = await readJson(response, tokenPath);
        const token = this.extractToken(payload);
        if (!token) {
            throw new SteamaReadOnlyError('token_missing', response.status, tokenPath);
        }
        this.cachedToken = {
            value: token,
            expiresAt: Date.now() + (this.options.tokenTtlMs ?? 50 * 60 * 1000)
        };
        return token;
    }
    assertReadOnlyMethod(method) {
        if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
            throw new SteamaReadOnlyError('method_not_allowed', null, '<blocked>');
        }
    }
    validatePath(requestPath) {
        if (!requestPath.startsWith('/') ||
            requestPath.startsWith('//') ||
            requestPath.includes('://') ||
            requestPath.includes('?') ||
            requestPath.includes('#')) {
            throw new SteamaReadOnlyError('invalid_relative_path', null, '<blocked>');
        }
        return requestPath;
    }
    buildUrl(requestPath, query) {
        const baseUrl = this.options.baseUrl.endsWith('/') ? this.options.baseUrl : `${this.options.baseUrl}/`;
        const url = new URL(requestPath.slice(1), baseUrl);
        const expectedOrigin = new URL(baseUrl).origin;
        if (url.origin !== expectedOrigin) {
            throw new SteamaReadOnlyError('cross_origin_path', null, '<blocked>');
        }
        for (const [key, value] of Object.entries(query ?? {})) {
            if (value !== undefined) {
                url.searchParams.set(key, String(value));
            }
        }
        return url;
    }
    extractToken(payload) {
        if (!payload || typeof payload !== 'object') {
            return null;
        }
        const token = payload.token;
        return typeof token === 'string' && token.length > 0 ? token : null;
    }
}
exports.SteamaReadOnlyClient = SteamaReadOnlyClient;
