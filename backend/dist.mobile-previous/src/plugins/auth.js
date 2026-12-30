"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authPlugin = void 0;
const access_js_1 = require("../administration/access.js");
const fastify_plugin_1 = __importDefault(require("fastify-plugin"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_js_1 = require("../config/env.js");
const isAuthRole = (value) => value === 'management' || value === 'customer' || value === 'portal_staff';
exports.authPlugin = (0, fastify_plugin_1.default)(async (app, options) => {
    app.decorate('verifyJwt', async (request, reply) => {
        const authorization = request.headers.authorization;
        if (!authorization?.startsWith('Bearer ')) {
            await reply.code(401).send({ message: 'Missing bearer token' });
            return;
        }
        const token = authorization.slice('Bearer '.length);
        try {
            const decoded = jsonwebtoken_1.default.verify(token, env_js_1.env.jwtSecret);
            if (typeof decoded === 'string' || typeof decoded !== 'object') {
                await reply.code(401).send({ message: 'Invalid token payload' });
                return;
            }
            const role = decoded.role;
            if (!isAuthRole(role)) {
                await reply.code(401).send({ message: 'Invalid token role' });
                return;
            }
            const sub = decoded.sub;
            if (typeof sub !== 'string' || sub.length === 0) {
                await reply.code(401).send({ message: 'Invalid token subject' });
                return;
            }
            const customerId = decoded.customerId;
            request.user = {
                sub,
                role,
                sessionVersion: typeof decoded.sessionVersion === 'string' ? decoded.sessionVersion : undefined,
                customerId: typeof customerId === 'string' ? customerId : undefined
            };
            if (role === 'management' && options.pool) {
                const result = await options.pool.query('SELECT owner_version FROM msm_staff_profiles WHERE identity=$1', ['management:' + sub.trim().toLowerCase()]);
                if ((result.rows[0]?.owner_version ?? undefined) !== request.user.sessionVersion) {
                    request.user = undefined;
                    await reply.code(401).send({ message: 'Your session has expired.' });
                }
            }
        }
        catch {
            await reply.code(401).send({ message: 'Invalid token' });
        }
    });
    app.decorate('requireRevenueReports', async (request, reply) => {
        if (request.user?.role === 'management')
            return;
        const access = options.pool && await (0, access_js_1.getStaffAccess)(options.pool, request);
        if (access && access.sites === null && (access.owner || access.roles.includes('revenue_reports')))
            return;
        await reply.code(403).send({ message: 'Revenue & Cost requires all-site reporting access.' });
    });
    app.decorate('requireRoles', (roles) => {
        return async (request, reply) => {
            const role = request.user?.role;
            if (role && roles.includes(role))
                return;
            if (role === 'portal_staff' && roles.includes('management') && options.pool) {
                const access = await (0, access_js_1.getStaffAccess)(options.pool, request);
                if (access?.owner && access.sites === null)
                    return;
            }
            await reply.code(403).send({ message: 'Forbidden' });
        };
    });
});
