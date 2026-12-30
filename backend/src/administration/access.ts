import type { FastifyRequest } from 'fastify';
import type { Pool } from 'pg';

export const staffRoles = ['owner','admin','payments','approver','operator','support','management','audit','revenue_reports'] as const;
export type StaffRole = typeof staffRoles[number];

export interface StaffAccess {
  actor: string;
  roles: StaffRole[];
  sites: string[] | null;
  owner: boolean;
}
declare module 'fastify' {
  interface FastifyRequest {
    staffAccess?: StaffAccess;
  }
}

export async function getStaffAccess(pool: Pool, request: FastifyRequest): Promise<StaffAccess | null> {
  if (request.staffAccess) return request.staffAccess;
  const user = request.user;
  if (!user) return null;
  const actor = user.sub.trim().toLowerCase();
  if (user.role === 'management') return { actor, roles: ['owner'], sites: null, owner: true };
  if (user.role !== 'portal_staff' || !user.sessionVersion) return null;
  return namedAccess(pool, actor, user.sessionVersion);
}

export async function namedAccess(pool: Pool, actor: string, version?: string): Promise<StaffAccess | null> {
  const row = (await pool.query<{ permissions: StaffRole[]; sites: string[] | null }>(
    `SELECT permissions,sites FROM msm_portal_staff WHERE username=$1 AND active
      AND ($2::text IS NULL OR session_version::text=$2)`, [actor, version]
  )).rows[0];
  return row ? { actor, roles: row.permissions, sites: row.sites, owner: row.permissions.includes('owner') } : null;
}

export function can(access: StaffAccess, ...roles: StaffRole[]) {
  return access.owner || roles.some(role => access.roles.includes(role));
}
export function seesSite(access: StaffAccess, site: string | null | undefined) {
  return access.sites === null || (Boolean(site) && access.sites.includes(site!.toLowerCase()));
}

export function staffView(access: StaffAccess) {
  return {
    ...access,
    finance: can(access,'payments','approver'),
    review: can(access,'payments'),
    approve: can(access,'approver'),
    buildings: can(access,'operator','admin'),
    support: can(access,'support'),
    administrators: can(access,'admin','audit','approver','payments','operator','support'),
    executive: can(access,'management'),
    revenueReports: can(access,'revenue_reports') && access.sites===null
  };
}
