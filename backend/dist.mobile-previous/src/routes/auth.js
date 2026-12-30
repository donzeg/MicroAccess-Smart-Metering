"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerAuthRoutes = void 0;
const permissions_js_1 = require("../customerPortal/permissions.js");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const env_js_1 = require("../config/env.js");
const loginSchema = zod_1.z.object({
    username: zod_1.z.string().min(1),
    password: zod_1.z.string().min(1),
    role: zod_1.z.enum(['management', 'customer']).default('management')
});
const signToken = (payload) => {
    return jsonwebtoken_1.default.sign(payload, env_js_1.env.jwtSecret, { expiresIn: '12h' });
};
const registerAuthRoutes = async (app, { pool } = {}) => {
    app.post('/api/v1/auth/login', { onRequest: [app.rateLimitGuard('auth_login')] }, async (request, reply) => {
        const parsed = loginSchema.safeParse(request.body);
        if (!parsed.success) {
            return reply.code(400).send({ message: 'Invalid login payload', errors: parsed.error.flatten() });
        }
        if (parsed.data.role === 'management') {
            const owner = pool && (await pool.query('SELECT owner_version, owner_password_hash FROM msm_staff_profiles WHERE identity=$1', ['management:' + env_js_1.env.appUser.trim().toLowerCase()])).rows[0];
            const valid = owner?.owner_password_hash
                ? await (0, permissions_js_1.validPassword)(parsed.data.password, owner.owner_password_hash)
                : parsed.data.password === env_js_1.env.appPassword;
            if (parsed.data.username !== env_js_1.env.appUser || !valid) {
                return reply.code(401).send({ message: 'Invalid credentials' });
            }
            const token = signToken({
                sub: parsed.data.username,
                role: 'management', sessionVersion: owner?.owner_version ?? undefined
            });
            return { token, tokenType: 'Bearer' };
        }
        if (env_js_1.env.operationMode === 'phase1_read_only') {
            return reply.code(403).send({ message: 'Customer self-service is not enabled in Phase 1' });
        }
        if (parsed.data.username !== env_js_1.env.customerUser || parsed.data.password !== env_js_1.env.customerPassword) {
            return reply.code(401).send({ message: 'Invalid credentials' });
        }
        const token = signToken({
            sub: parsed.data.username,
            role: 'customer',
            customerId: env_js_1.env.customerId
        });
        return { token, tokenType: 'Bearer' };
    });
};
exports.registerAuthRoutes = registerAuthRoutes;
