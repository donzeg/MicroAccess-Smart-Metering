import { createHash, randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import { z } from 'zod';

const device = z.object({ deviceToken: z.base64url().length(43) });
const digest = (token: string) => createHash('sha256').update(token).digest();
const expiresIn = 15 * 60;

interface Session {
  id: string;
  email: string;
  session_version: string | null;
}

export function customerDevices(app: FastifyInstance, pool: Pool, path: string, jwtSecret: string, audience: string) {
  const sign = (session: Session) => ({
    token: jwt.sign({
      deviceId: session.id,
      sessionVersion: session.session_version ?? undefined
    }, jwtSecret, { subject: session.email, audience, algorithm: 'HS256', expiresIn }),
    expiresIn
  });

  const options = { onRequest: app.rateLimitGuard('auth_login') };
  app.post(path + '/mobile/refresh', options, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const parsed = device.safeParse(request.body);
    if (!parsed.success) return reply.code(401).send({message:'Sign in again to continue.'});
    const { rows: [session] } = await pool.query<Session>(`UPDATE msm_customer_device_sessions d
      SET expires_at=NOW()+INTERVAL '90 days'
      WHERE d.token_digest=$1 AND d.expires_at>NOW()
        AND d.session_version IS NOT DISTINCT FROM
          (SELECT session_version FROM msm_admin_customer_access WHERE email=d.email)
        AND NOT EXISTS (SELECT 1 FROM msm_admin_customer_access WHERE email=d.email AND suspended)
        AND EXISTS (SELECT 1 FROM msm_customer_meters WHERE email=d.email AND active
          AND verified_at IS NOT NULL AND occupancy_from<=NOW())
      RETURNING id,email,session_version`, [digest(parsed.data.deviceToken)]);
    if (!session) return reply.code(401).send({message:'Sign in again to continue.'});
    return sign(session);
  });

  app.post(path + '/mobile/sign-out', options, async (request, reply) => {
    const parsed = device.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({message:'Invalid device session.'});
    await pool.query('DELETE FROM msm_customer_device_sessions WHERE token_digest=$1', [digest(parsed.data.deviceToken)]);
    return {signedOut:true};
  });

  return async (email: string, version: string | null) => {
    const deviceToken = randomBytes(32).toString('base64url');
    const { rows: [session] } = await pool.query<Session>(`INSERT INTO msm_customer_device_sessions
      (email,session_version,token_digest) VALUES ($1,$2,$3) RETURNING id,email,session_version`,
      [email, version, digest(deviceToken)]);
    return {...sign(session), deviceToken};
  };
}
