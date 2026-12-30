import type { FastifyInstance } from 'fastify';
import type { Pool, PoolClient } from 'pg';
import { seesSite, namedAccess, type StaffAccess } from '../administration/access.js';
import { transact } from '../administration/approval.js';
import { env } from '../config/env.js';
import type { PortalEmail } from '../customerPortal/integrations.js';
import { observe } from './alerts.js';
import { formatEmail } from './email.js';
import { effectiveSubscriptions, availableTopics, identityFor, nextSend, type Profile, type Topic, type Incident } from './preferences.js';
import { buildReport } from './reports.js';

interface Payload { at:number; event?:Incident; billId?:string; since:number }
interface Job { id:string; event_key:string; identity:string; topic:Topic|'test'|'customer_message'|'case_assignment'; revision:string; payload:Payload & {caseId?:string;messageId?:string}; attempts:number }
async function accessFor(pool:Pool, identity:string):Promise<StaffAccess|null> {
  const actor = identity.slice(identity.indexOf(':')+1);
  if (identity===identityFor('management',env.appUser.trim().toLowerCase())) {
    return {actor,roles:['owner'],sites:null,owner:true};
  }
  return identity.startsWith('portal_staff:') ? namedAccess(pool,actor) : null;
}

async function queue(db:PoolClient, profile:Profile, topic:Topic, key:string, payload:Payload) {
  await db.query(`INSERT INTO msm_staff_delivery(identity,revision,topic,event_key,payload)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,[profile.identity,profile.revision,topic,key,payload]);
}

async function scheduleEmails(app:FastifyInstance,pool:Pool,profile:Profile,now:number) {
  const access = await accessFor(pool,profile.identity);
  if (!access) return;
  const topics = availableTopics(access);
  const effective = effectiveSubscriptions(profile);
  const enabled = topics.filter(topic=>effective[topic] && effective[topic]?.frequency !== 'off');
  const immediate = enabled.filter(topic=>effective[topic]?.frequency==='immediate');
  const observed = immediate.length ? await observe(app,access,{...profile,subscriptions:effective},true) : null;
  const bills = effective.bills?.frequency==='recorded' && enabled.includes('bills')
    ? await app.aedcBillService.list(120) : [];
  await transact(pool,async db=>{
    const current = (await db.query<Profile>(`SELECT * FROM msm_staff_profiles WHERE identity=$1 AND revision=$2
      FOR UPDATE`,[profile.identity,profile.revision])).rows[0];
    if (!current) return;
    const {incidents} = current;
    const subscriptions = effectiveSubscriptions(current);
    if (enabled.some(topic=>subscriptions[topic]?.since!==effective[topic]?.since ||
      !!profile.assigned[topic]!==!!current.assigned[topic])) return;
    for (const topic of enabled) {
      const schedule = subscriptions[topic]!;
      if (schedule.next && schedule.next<=now) {
        const at = schedule.next;
        await queue(db,current,topic,String(at),{at,since:schedule.since});
        schedule.next = nextSend(now,schedule.frequency,schedule.time);
      }
    }
    for (const bill of bills) {
      const since = subscriptions.bills!.since;
      if (Date.parse(bill.createdAt)>since) await queue(db,current,'bills',bill.id,{at:now,billId:bill.id,since});
    }
    if (observed) {
      if (immediate.includes('invalid')) delete incidents.invalid;
      for (const key of observed.checked) {
        const event = observed.events[key];
        const prior = incidents[key];
        const topic = event?.topic ?? prior?.topic;
        if (!topic || !immediate.includes(topic)) continue;
        if (event && prior && event.details===prior.details && event.severity===prior.severity) continue;
        if (event) incidents[key]=event;
        else delete incidents[key];
        const change = event ? {...event,label:prior ? 'Updated · '+event.label : event.label}
          : prior.topic==='invalid'
            ? {...prior,label:'Payment no longer listed',severity:'Review status'}
            : {...prior,label:'Cleared · '+prior.label,severity:'Resolved'};
        await queue(db,current,topic,key+':'+now,{at:now,event:change,since:subscriptions[topic]!.since});
      }
    }
    await db.query('UPDATE msm_staff_profiles SET subscriptions=$2,incidents=$3,assigned=$4 WHERE identity=$1',
      [current.identity,current.subscriptions,incidents,current.assigned]);
  });
}

async function deliver(app:FastifyInstance,pool:Pool,email:PortalEmail,origin:string,job:Job) {
  const access = await accessFor(pool,job.identity);
  const profile = (await pool.query<Profile>('SELECT * FROM msm_staff_profiles WHERE identity=$1',[job.identity])).rows[0];
  if (job.topic==='customer_message' || job.topic==='case_assignment') {
    const assignment = job.topic==='case_assignment';
    const message = (await pool.query<{
      site_name:string|null; subject:string; message:string; digital_number:string; file_type:string|null;
      first_message:boolean;
    }>(assignment ? `SELECT m.site_name,c.subject,c.digital_number
      FROM msm_portal_cases c JOIN msm_customer_meters m ON m.digital_number=c.digital_number
      WHERE c.id=$1 AND c.assigned_to=$2 AND c.status<>'resolved'
        AND $3::bigint=(SELECT max(id) FROM msm_portal_audit WHERE action='support.assigned' AND target=c.id::text)`
      : `SELECT m.site_name,c.subject,c.digital_number,t.message,t.file_type,
      NOT EXISTS (SELECT 1 FROM msm_portal_case_messages earlier
        WHERE earlier.case_id=c.id AND (earlier.created_at,earlier.id)<(t.created_at,t.id)) AS first_message
      FROM msm_portal_cases c JOIN msm_customer_meters m ON m.digital_number=c.digital_number
      JOIN msm_portal_case_messages t ON t.case_id=c.id
      WHERE c.id=$1 AND t.id=$2 AND NOT t.from_staff`,
      assignment ? [job.payload.caseId,access?.actor,job.event_key] : [job.payload.caseId,job.payload.messageId])).rows[0];
    if (!message || !access?.roles.includes('support') || !seesSite(access,message.site_name)
        || !profile?.email || profile.revision!==job.revision) {
      await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Assignment, access or email changed' WHERE id=$1",[job.id]);
      return;
    }
    const title = assignment ? 'Conversation assigned to you' : message.first_message ? 'New customer message' : 'Customer reply';
    const report = {
      title, period: 'Meter ' + message.digital_number,
      lines: assignment ? [message.subject,'Open Communications to read the conversation and reply.']
        : [message.subject,message.message,...(message.file_type ? ['View the attachment in Communications.'] : [])],
      href: origin+'/communications?case='+job.payload.caseId, charts:[]
    };
    const {text,html,attachments} = await formatEmail(report,'none');
    const providerId = await email.send(profile.email,'MicroAccess · '+title,text,job.id,{html,attachments});
    await pool.query("UPDATE msm_staff_delivery SET status='sent',provider_id=$2,failure=NULL WHERE id=$1",[job.id,providerId]);
    return;
  }
  const schedule = job.topic==='test' || !profile ? null : effectiveSubscriptions(profile)[job.topic];
  if (!access || !profile?.email || profile.revision!==job.revision || (job.topic!=='test' &&
    (!schedule || schedule.since!==job.payload.since || !availableTopics(access).includes(job.topic)))) {
    await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Access or preferences changed' WHERE id=$1",[job.id]);
    return;
  }
  const {at,event,billId} = job.payload;
  if (event && event.topic!=='invalid' && access.sites && !access.sites.includes(event.site.toLowerCase())) {
    await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Site access changed' WHERE id=$1",[job.id]);
    return;
  }
  const report = schedule ? await buildReport(app,pool,access,profile,schedule,at,origin,event,billId)
    : {title:'Test email',period:'MicroAccess Smart Metering',lines:['Your verified work email is ready for notifications.'],
      href:origin+'/profile?tab=subscriptions',charts:[]};
  const {text,html,attachments} = await formatEmail(report,schedule?.attachment ?? 'none');
  const latest = await accessFor(pool,job.identity);
  const valid = await pool.query('SELECT 1 FROM msm_staff_profiles WHERE identity=$1 AND revision=$2',[job.identity,job.revision]);
  if (!valid.rowCount || JSON.stringify(latest)!==JSON.stringify(access)) {
    await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Access or preferences changed' WHERE id=$1",[job.id]);
    return;
  }
  const providerId = await email.send(profile.email,'MicroAccess · '+report.title+(event ? ' · '+event.label : ''),text,job.id,{html,attachments});
  await pool.query("UPDATE msm_staff_delivery SET status='sent',provider_id=$2,failure=NULL WHERE id=$1",[job.id,providerId]);
}

export async function processStaffEmail(app:FastifyInstance,pool:Pool,email:PortalEmail,origin:string) {
  const profiles = await pool.query<Profile>(`SELECT * FROM msm_staff_profiles WHERE email IS NOT NULL
    AND (assigned<>'{}' OR (NOT paused AND EXISTS (SELECT 1 FROM jsonb_each(subscriptions) s WHERE s.value->>'frequency'<>'off')))`);
  for (const profile of profiles.rows) {
    await scheduleEmails(app,pool,profile,Date.now()).catch(()=>app.log.warn('Staff notification scan failed'));
  }
  for (let i=0;i<30;i++) {
    const job = (await pool.query<Job>(`UPDATE msm_staff_delivery SET attempts=attempts+1,retry_at=now()+interval '10 minutes'
      WHERE id=(SELECT id FROM msm_staff_delivery WHERE status='queued' AND retry_at<=now()
        ORDER BY retry_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`)).rows[0];
    if (!job) break;
    try {
      await deliver(app,pool,email,origin,job);
    } catch {
      await pool.query(`UPDATE msm_staff_delivery SET status=$2,failure='Email delivery unavailable',
        retry_at=now()+$3*interval '1 minute' WHERE id=$1`,[job.id,job.attempts>=3?'failed':'queued',job.attempts*2]);
    }
  }
  const sent = await pool.query<{id:string;provider_id:string}>(`SELECT id,provider_id FROM msm_staff_delivery
    WHERE status='sent' AND created_at>now()-interval '1 day' AND retry_at<=now() ORDER BY retry_at LIMIT 20`);
  for (const row of sent.rows) {
    const state = await email.status(row.provider_id).catch(()=>null);
    const status = ['delivered','opened','clicked'].includes(state ?? '') ? 'delivered'
      : ['bounced','failed','complained','suppressed'].includes(state ?? '') ? 'failed' : 'sent';
    await pool.query(`UPDATE msm_staff_delivery SET status=$2,failure=$3,retry_at=now()+interval '10 minutes'
      WHERE id=$1`,[row.id,status,status==='failed'?state:null]);
  }
}

export function startStaffWorker(app:FastifyInstance,pool:Pool,email:PortalEmail,origin:string) {
  let timer:NodeJS.Timeout;
  let running:Promise<void>|undefined;
  const tick = () => {
    if (!running) running = processStaffEmail(app,pool,email,origin)
      .catch(()=>app.log.warn('Staff email processing failed')).finally(()=>{running=undefined;});
  };
  app.addHook('onReady',async()=>{ timer=setInterval(tick,60_000); timer.unref(); });
  app.addHook('preClose',async()=>{clearInterval(timer); await running;});
}
