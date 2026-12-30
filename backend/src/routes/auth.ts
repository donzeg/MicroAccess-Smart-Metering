import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import { validPassword } from '../customerPortal/permissions.js';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

import { env } from '../config/env.js';
import type { AuthRole } from '../types/auth.js';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  role: z.enum(['management', 'customer']).default('management')
});

const signToken = (payload: { sub: string; role: AuthRole; customerId?: string; sessionVersion?: string }): string => {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '12h' });
};

export const registerAuthRoutes = async (app: FastifyInstance, { pool }: { pool?: Pool | null } = {}): Promise<void> => {
  app.post('/api/v1/auth/login', { onRequest: [app.rateLimitGuard('auth_login')] }, async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid login payload', errors: parsed.error.flatten() });
    }

    if (parsed.data.role === 'management') {
      const owner = pool && (await pool.query('SELECT owner_version, owner_password_hash FROM msm_staff_profiles WHERE identity=$1',
        ['management:' + env.appUser.trim().toLowerCase()])).rows[0];
      const valid = owner?.owner_password_hash
        ? await validPassword(parsed.data.password, owner.owner_password_hash)
        : parsed.data.password === env.appPassword;
      if (parsed.data.username !== env.appUser || !valid) {
        return reply.code(401).send({ message: 'Invalid credentials' });
      }

      const token = signToken({
        sub: parsed.data.username,
        role: 'management', sessionVersion: owner?.owner_version ?? undefined
      });

      return { token, tokenType: 'Bearer' };
    }

    if (env.operationMode === 'phase1_read_only') {
      return reply.code(403).send({ message: 'Customer self-service is not enabled in Phase 1' });
    }

    if (parsed.data.username !== env.customerUser || parsed.data.password !== env.customerPassword) {
      return reply.code(401).send({ message: 'Invalid credentials' });
    }

    const token = signToken({
      sub: parsed.data.username,
      role: 'customer',
      customerId: env.customerId
    });

    return { token, tokenType: 'Bearer' };
  });
};
