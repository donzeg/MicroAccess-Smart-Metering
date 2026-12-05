import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Pool } from 'pg';

const derive = promisify(scrypt);
import { can, getStaffAccess, type StaffRole } from '../administration/access.js';

export async function passwordHash(password: string, salt = randomBytes(16).toString('hex')) {
  const value = await derive(password, salt, 64) as Buffer;
  return salt + ':' + value.toString('hex');
}

export async function validPassword(password: string, stored: string | undefined) {
  const supplied = await passwordHash(password, stored?.split(':')[0] ?? 'not-a-registered-staff-account');
  return !!stored && stored.length === supplied.length && timingSafeEqual(Buffer.from(stored), Buffer.from(supplied));
}

export function permit(pool: Pool, ...roles: StaffRole[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const access = await getStaffAccess(pool, request);
    if (!access || (roles.length && !can(access, ...roles))) {
      return reply.code(403).send({ message: 'Your staff account does not have access to this action.' });
    }
    request.staffAccess = access;
  };
}
