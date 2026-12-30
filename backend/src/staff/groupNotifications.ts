import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { type StaffAccess, type StaffRole } from '../administration/access.js';
import { audit } from '../administration/settings.js';
import type { PortalEmail } from '../customerPortal/integrations.js';
import { availableTopics, identityFor, nextSend, subscription, topics, type Subscriptions } from './preferences.js';

export const groupInput = z.object({
  usernames: z.array(z.string().regex(/^[a-z0-9][a-z0-9._-]{2,63}$/)).min(1).max(100),
  schedules: z.array(subscription).min(1).max(12)
}).refine(value=>new Set(value.schedules.map(s=>s.topic)).size===value.schedules.length);

export function assignmentAccess(actor:string, roles: StaffRole[], sites:string[]|null): StaffAccess {
  return {actor,roles,sites,owner:roles.includes('owner')};
}

export async function assignGroup(db:PoolClient, admin:StaffAccess, input:z.infer<typeof groupInput>, privileged:readonly StaffRole[]) {
  const users = [...new Set(input.usernames)].sort();
  const {rows} = await db.query<{username:string;permissions:StaffRole[];sites:string[]|null}>(`
    SELECT username,permissions,sites FROM msm_portal_staff
    WHERE username=ANY($1) AND active AND ($2::text[] IS NULL OR (sites IS NOT NULL AND sites <@ $2))
      AND ($3::boolean OR NOT permissions && $4::text[]) ORDER BY username FOR UPDATE`,
    [users,admin.sites,admin.owner,privileged]);
  if (rows.length!==users.length) return 'Choose active staff within your administrative access.';
  for (const row of rows) {
    const allowed = availableTopics(assignmentAccess(row.username,row.permissions,row.sites));
    for (const schedule of input.schedules) {
      if (schedule.frequency==='off') continue;
      if (!allowed.includes(schedule.topic) || !(topics[schedule.topic] as readonly string[]).slice(1).includes(schedule.frequency)) {
        return row.username+' needs access to '+topics[schedule.topic][0]+' or a compatible delivery frequency.';
      }
      if (!admin.owner && (['invalid','bills'].includes(schedule.topic) ||
        (schedule.topic==='revenue' && !admin.roles.includes('revenue_reports')))) {
        return 'You need reporting access to assign this notification.';
      }
    }
  }
  const now = Date.now();
  for (const row of rows) {
    const identity = identityFor('portal_staff',row.username);
    await db.query('INSERT INTO msm_staff_profiles(identity) VALUES($1) ON CONFLICT DO NOTHING',[identity]);
    const profile = (await db.query<{assigned:Subscriptions;email:string|null}>(`
      SELECT assigned,email FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE`,[identity])).rows[0];
    const changed: string[] = [];
    for (const schedule of input.schedules) {
      const prior = profile.assigned[schedule.topic];
      if (schedule.frequency==='off') {
        if (!prior) continue;
        delete profile.assigned[schedule.topic];
      } else {
        if (prior && prior.frequency===schedule.frequency && prior.time===schedule.time && prior.attachment===schedule.attachment) continue;
        profile.assigned[schedule.topic] = {...schedule,since:now,next:nextSend(now,schedule.frequency,schedule.time)};
      }
      changed.push(schedule.topic);
    }
    if (!changed.length) continue;
    await db.query(`UPDATE msm_staff_profiles SET assigned=$2,
      incidents=COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(incidents)
        WHERE NOT (value->>'topic'=ANY($3::text[]))),'{}') WHERE identity=$1`,
      [identity,profile.assigned,changed]);
    await audit(db,admin.actor,'staff.notifications_assigned',row.username,
      {schedules:input.schedules.filter(item=>changed.includes(item.topic)),pendingVerification:!profile.email});
  }
  return null;
}

const digest = (token:string) => createHash('sha256').update(token).digest('hex');

export async function inviteStaff(db:PoolClient, username:string, address:string, mail:PortalEmail, origin:string) {
  const identity = identityFor('portal_staff',username);
  const token = randomBytes(32).toString('hex');
  const changed = await db.query(`INSERT INTO msm_staff_profiles(identity,invitation_email,invitation_hash,invitation_until)
    VALUES($1,$2,$3,now()+interval '24 hours') ON CONFLICT(identity) DO UPDATE SET
    invitation_email=$2,invitation_hash=$3,invitation_until=now()+interval '24 hours',
    pending_email=NULL,verification_hash=NULL
    WHERE msm_staff_profiles.email IS DISTINCT FROM $2`,[identity,address,digest(token)]);
  if (!changed.rowCount) return false;
  await mail.send(address,'Confirm your MicroAccess staff email',
    'Confirm your work email for MicroAccess Smart Metering notifications. This link expires in 24 hours.\n\n'+
    origin+'/verify-staff-email#'+token,randomUUID());
  return true;
}

export function registerStaffConfirmation(app:FastifyInstance,pool:Pool) {
  app.post('/api/v1/staff/confirm-email',{onRequest:[app.rateLimitGuard('auth_login')]},async(request,reply)=>{
    const input = z.object({token:z.string().regex(/^[a-f0-9]{64}$/)}).safeParse(request.body);
    if (!input.success) return reply.code(400).send({message:'Invalid confirmation link.'});
    const result = await pool.query(`UPDATE msm_staff_profiles p SET email=invitation_email,
      invitation_email=NULL,invitation_hash=NULL,invitation_until=NULL,pending_email=NULL,verification_hash=NULL,
      revision=gen_random_uuid(),incidents='{}'
      FROM msm_portal_staff s WHERE p.identity='portal_staff:'||s.username AND s.active
      AND p.invitation_hash=$1 AND p.invitation_until>now() RETURNING s.username`,[digest(input.data.token)]);
    if (!result.rowCount) return reply.code(400).send({message:'This link has expired or was already used. Ask your administrator for a new invitation.'});
    await audit(pool,result.rows[0].username,'staff.email_verified',result.rows[0].username,{method:'invitation'});
    return {message:'Work email confirmed. You can receive assigned notifications.'};
  });
}
