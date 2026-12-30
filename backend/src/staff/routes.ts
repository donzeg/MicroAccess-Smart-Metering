import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { staffView } from '../administration/access.js';
import { transact } from '../administration/approval.js';
import { audit } from '../administration/settings.js';
import { permit, passwordHash, validPassword } from '../customerPortal/permissions.js';
import type { PortalEmail } from '../customerPortal/integrations.js';
import { availableTopics, identityFor, landingPages, nextSend, subscription, topics, type Profile } from './preferences.js';
import { buildReport } from './reports.js';

const preferences = z.object({
  name: z.string().trim().min(1).max(100),
  theme: z.enum(['light','dark']),
  landing: z.string(),
  site: z.string().max(200),
  range: z.enum(['today','7d','30d','12m','ytd'])
});
const credentials = z.object({
  current: z.string().min(1).max(256),
  password: z.string().min(14).max(128).optional()
});
const verificationHash = (identity: string, email: string, code: string) =>
  createHmac('sha256', env.jwtSecret).update(JSON.stringify([identity,email,code])).digest('hex');

export function registerProfiles(app: FastifyInstance, pool: Pool, email: PortalEmail | null, origin: string) {
  const path = '/api/v1/ops/profile';
  const guards = [app.verifyJwt, permit(pool)];
  app.get(path, { onRequest: [...guards,app.rateLimitGuard('reads')] }, async (request,reply) => {
    reply.header('Cache-Control','private, no-store');
    const access = request.staffAccess!;
    const identity = identityFor(request.user!.role,access.actor);
    const { rows: [row] } = await pool.query(`SELECT display_name,theme,landing,reporting_range,preferred_site,
      email,pending_email,invitation_email,paused,subscriptions,assigned FROM msm_staff_profiles WHERE identity=$1`,[identity]);
    const allowed = availableTopics(access);
    const pages = landingPages(access);
    const sites = access.sites ?? (await pool.query<{key:string}>(`SELECT key FROM msm_admin_sites
      UNION SELECT lower(site_name) FROM msm_customer_meters WHERE site_name<>'' ORDER BY 1`)).rows.map(s=>s.key);
    const history = await pool.query(`SELECT topic,status,created_at,failure,attempts FROM msm_staff_delivery
      WHERE identity=$1 ORDER BY created_at DESC LIMIT 50`,[identity]);
    return {
      access: staffView(access), pages, sites, emailConfigured: !!email,
      name: row?.display_name || access.actor, theme: row?.theme ?? null,
      landing: pages.includes(row?.landing) ? row.landing : null,
      site: sites.includes(row?.preferred_site) ? row.preferred_site : '',
      range: row?.reporting_range ?? 'today', email: row?.email ?? null, pending: row?.pending_email ?? null,
      paused: row?.paused ?? false, invitationPending:!!row?.invitation_email,
      topics: allowed.map(key => ({key, label:topics[key][0], frequencies:topics[key].slice(1),
        assigned:row?.assigned[key] ?? null, schedule:row?.subscriptions[key] ?? null})),
      history: history.rows.map(item=>({...item, topic:item.topic==='case_assignment' ? 'Conversation assignment' : item.topic==='customer_message' ? 'Customer messages' : topics[item.topic as keyof typeof topics]?.[0] ?? 'Test email'}))
    };
  });

  app.post(path, { onRequest: [...guards, app.rateLimitGuard('management_ops')] }, async (request,reply) => {
    const access = request.staffAccess!;
    const user = request.user!;
    const identity = identityFor(user.role,access.actor);
    const body = request.body as Record<string,unknown>;
    const invalid = (message = 'Check the settings and try again.') => reply.code(400).send({message});
    if (!body || typeof body !== 'object') return invalid();
    await pool.query('INSERT INTO msm_staff_profiles(identity) VALUES($1) ON CONFLICT DO NOTHING',[identity]);
    if (body.action === 'preferences') {
      const input = preferences.safeParse(body);
      if (!input.success) return invalid();
      const {name,theme,landing,site,range} = input.data;
      if (landing && !landingPages(access).includes(landing)) return invalid();
      if (site && !(access.sites ? access.sites.includes(site) : (await pool.query(`SELECT key FROM msm_admin_sites
        WHERE key=$1 UNION SELECT lower(site_name) FROM msm_customer_meters WHERE lower(site_name)=$1`,[site])).rowCount)) return invalid();
      await pool.query(`UPDATE msm_staff_profiles SET display_name=$2,theme=$3,landing=$4,preferred_site=$5,
        reporting_range=$6,revision=CASE WHEN preferred_site IS DISTINCT FROM $5 THEN gen_random_uuid() ELSE revision END,
        incidents=CASE WHEN preferred_site IS DISTINCT FROM $5 THEN '{}' ELSE incidents END WHERE identity=$1`,
        [identity,name,theme,landing || null,site || null,range]);
      return {message:'Profile saved.'};
    }
    if (body.action === 'security' || body.action === 'sessions' || body.action === 'email') {
      const input = credentials.safeParse(body);
      const address = z.email().max(254).safeParse(body.email);
      if (!input.success || (body.action === 'email' && !address.success)) return invalid('Check your current password and the new details.');
      const {current} = input.data;
      const password = body.action==='security' ? input.data.password : undefined;
      if (body.action==='security' && !password) return invalid('Enter a new password of at least 14 characters.');
      if (body.action === 'email' && !email) return reply.code(503).send({message:'Staff email delivery is unavailable.'});
      const result = await transact(pool,async db => {
        const owner = user.role === 'management';
        const row = (await db.query(owner
          ? 'SELECT owner_password_hash AS password_hash,owner_version AS version FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE'
          : 'SELECT password_hash,session_version AS version FROM msm_portal_staff WHERE username=$1 AND active FOR UPDATE',
          [owner ? identity : access.actor])).rows[0];
        if (!row || (row.version ?? undefined) !== user.sessionVersion) return null;
        if (!(row.password_hash ? await validPassword(current,row.password_hash) : owner && current === env.appPassword)) return null;
        if (body.action === 'email' && address.success) {
          const target = address.data.toLowerCase();
          const locked = await db.query("SELECT 1 FROM msm_staff_profiles WHERE identity=$1 AND (assigned<>'{}' OR invitation_email IS NOT NULL) FOR UPDATE",[identity]);
          if (locked.rowCount) return {message:'Ask your administrator to update the work email for assigned notifications.',blocked:true};
          const code = String(randomInt(100000,1000000));
          await db.query(`UPDATE msm_staff_profiles SET pending_email=$2,verification_hash=$3,
            verification_until=now()+interval '10 minutes',verification_attempts=0 WHERE identity=$1`,
            [identity,target,verificationHash(identity,target,code)]);
          await email!.send(target,'MicroAccess staff email verification',
            'Your staff verification code is '+code+'. It expires in 10 minutes.',randomUUID());
          return {message:'Verification code sent. Enter it within 10 minutes.'};
        }
        const version = randomUUID();
        const hash = password ? await passwordHash(password) : null;
        await db.query(owner
          ? 'UPDATE msm_staff_profiles SET owner_version=$2,owner_password_hash=coalesce($3,owner_password_hash) WHERE identity=$1'
          : 'UPDATE msm_portal_staff SET session_version=$2,password_hash=coalesce($3,password_hash) WHERE username=$1',
          [owner ? identity : access.actor,version,hash]);
        await db.query('UPDATE msm_staff_profiles SET verification_hash=NULL,pending_email=NULL WHERE identity=$1',[identity]);
        await audit(db,access.actor,'staff.security',access.actor,{passwordChanged:!!hash});
        const token = jwt.sign({role:user.role,sessionVersion:version},env.jwtSecret,{subject:user.sub,expiresIn:'12h'});
        return {token,message:password ? 'Password changed. Other sessions signed out.' : 'Other sessions signed out.'};
      }).catch(()=> undefined);
      if (result === undefined) return reply.code(503).send({message:'The request could not be completed. Try again.'});
      if (result && 'blocked' in result) return invalid(result.message);
      return result ?? invalid('Check your current password or sign in again.');
    }
    if (body.action === 'verify') {
      const code = z.string().regex(/^\d{6}$/).safeParse(body.code);
      if (!code.success) return invalid('Enter the six-digit code.');
      const verified = await transact(pool,async db => {
        const row = (await db.query(`SELECT pending_email,verification_hash FROM msm_staff_profiles WHERE identity=$1
          AND assigned='{}' AND invitation_email IS NULL
          AND verification_until>now() AND verification_attempts<5 AND verification_hash IS NOT NULL FOR UPDATE`,[identity])).rows[0];
        if (!row) return false;
        const hash = verificationHash(identity,row.pending_email,code.data);
        if (!timingSafeEqual(Buffer.from(hash),Buffer.from(row.verification_hash))) {
          await db.query('UPDATE msm_staff_profiles SET verification_attempts=verification_attempts+1 WHERE identity=$1',[identity]);
          return false;
        }
        await db.query(`UPDATE msm_staff_profiles SET email=pending_email,pending_email=NULL,verification_hash=NULL,
          revision=gen_random_uuid(),incidents='{}' WHERE identity=$1`,[identity]);
        await audit(db,access.actor,'staff.email_verified',access.actor,{});
        return true;
      });
      return verified ? {message:'Work email verified.'} : invalid('Invalid or expired code. Request a new code after five attempts.');
    }
    const profile = (await pool.query<Profile>('SELECT * FROM msm_staff_profiles WHERE identity=$1',[identity])).rows[0];
    if (!profile.email && body.action !== 'preview') return invalid('Verify your work email first.');
    if (body.action === 'pause') {
      const paused = await transact(pool,async db => {
        const {rows:[current]} = await db.query<Profile>(
          'SELECT * FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE',[identity]);
        if (!current?.email || current.revision !== profile.revision) return null;
        const now = Date.now();
        if (current.paused) {
          for (const schedule of Object.values(current.subscriptions)) {
            if (!schedule) continue;
            schedule.next = nextSend(now,schedule.frequency,schedule.time);
            schedule.since = now;
          }
        }
        const paused = !current.paused;
        await db.query('UPDATE msm_staff_profiles SET paused=$2, subscriptions=$3 WHERE identity=$1',
          [identity,paused,current.subscriptions]);
        await audit(db,access.actor,paused ? 'staff.subscriptions_paused' : 'staff.subscriptions_resumed',
          access.actor,{});
        return paused;
      });
      if (paused === null) return invalid('Your profile changed. Refresh and try again.');
      return {message:paused ? 'Email subscriptions paused.' : 'Email subscriptions resumed.'};
    }
    if (body.action === 'test') {
      if (!email) return invalid('Email delivery is unavailable.');
      await pool.query(`INSERT INTO msm_staff_delivery(identity,revision,topic,event_key,payload)
        VALUES($1,$2,'test',gen_random_uuid()::text,'{}')`,[identity,profile.revision]);
      return {message:'Test email queued. Check delivery history for updates.'};
    }
    const parsed = subscription.safeParse(body);
    if (!parsed.success) return invalid();
    const schedule = parsed.data;
    const {topic,frequency,time} = schedule;
    if (!availableTopics(access).includes(topic) || (frequency !== 'off' && !(topics[topic] as readonly string[]).slice(1).includes(frequency))) return invalid();
    if (body.action === 'preview') {
      if (frequency === 'off') return invalid('Select a delivery frequency to preview.');
      const preview = await buildReport(app,pool,access,profile,schedule,Date.now(),origin).catch(()=>null);
      return preview ? {message:'Preview for your current access',preview} : invalid('Report data is temporarily unavailable.');
    }
    if (body.action !== 'subscribe') return invalid();
    const error = await transact(pool,async db => {
      const {rows:[current]} = await db.query<Profile>(
        'SELECT * FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE',[identity]);
      if (current?.assigned[topic]) return 'Administration manages this notification.';
      if (!current?.email || current.revision !== profile.revision) return 'Your profile changed. Refresh and try again.';
      const since = Date.now();
      const next = nextSend(since,frequency,time);
      await db.query(`UPDATE msm_staff_profiles SET subscriptions=jsonb_set(subscriptions,ARRAY[$2::text],$3::jsonb),
        incidents=COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(incidents)
          WHERE value->>'topic'<>$2),'{}') WHERE identity=$1`,
        [identity,topic,JSON.stringify({...schedule,since,next})]);
      const previous = current.subscriptions[topic];
      const before = previous ? {frequency:previous.frequency,time:previous.time,attachment:previous.attachment} : null;
      const after = {frequency,time,attachment:schedule.attachment};
      if (!before || before.frequency !== frequency || before.time !== time || before.attachment !== schedule.attachment) {
        await audit(db,access.actor,'staff.subscription_updated',access.actor,{topic:topics[topic][0],before,after});
      }
      return null;
    });
    if (error) return invalid(error);
    return {message:frequency === 'off' ? 'Email disabled for this topic.' : 'Subscription saved.'};
  });
}
