"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processStaffEmail = processStaffEmail;
exports.startStaffWorker = startStaffWorker;
const access_js_1 = require("../administration/access.js");
const approval_js_1 = require("../administration/approval.js");
const env_js_1 = require("../config/env.js");
const alerts_js_1 = require("./alerts.js");
const email_js_1 = require("./email.js");
const preferences_js_1 = require("./preferences.js");
const reports_js_1 = require("./reports.js");
async function accessFor(pool, identity) {
    const actor = identity.slice(identity.indexOf(':') + 1);
    if (identity === (0, preferences_js_1.identityFor)('management', env_js_1.env.appUser.trim().toLowerCase())) {
        return { actor, roles: ['owner'], sites: null, owner: true };
    }
    return identity.startsWith('portal_staff:') ? (0, access_js_1.namedAccess)(pool, actor) : null;
}
async function queue(db, profile, topic, key, payload) {
    await db.query(`INSERT INTO msm_staff_delivery(identity,revision,topic,event_key,payload)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`, [profile.identity, profile.revision, topic, key, payload]);
}
async function scheduleEmails(app, pool, profile, now) {
    const access = await accessFor(pool, profile.identity);
    if (!access)
        return;
    const topics = (0, preferences_js_1.availableTopics)(access);
    const effective = (0, preferences_js_1.effectiveSubscriptions)(profile);
    const enabled = topics.filter(topic => effective[topic] && effective[topic]?.frequency !== 'off');
    const immediate = enabled.filter(topic => effective[topic]?.frequency === 'immediate');
    const observed = immediate.length ? await (0, alerts_js_1.observe)(app, access, { ...profile, subscriptions: effective }, true) : null;
    const bills = effective.bills?.frequency === 'recorded' && enabled.includes('bills')
        ? await app.aedcBillService.list(120) : [];
    await (0, approval_js_1.transact)(pool, async (db) => {
        const current = (await db.query(`SELECT * FROM msm_staff_profiles WHERE identity=$1 AND revision=$2
      FOR UPDATE`, [profile.identity, profile.revision])).rows[0];
        if (!current)
            return;
        const { incidents } = current;
        const subscriptions = (0, preferences_js_1.effectiveSubscriptions)(current);
        if (enabled.some(topic => subscriptions[topic]?.since !== effective[topic]?.since ||
            !!profile.assigned[topic] !== !!current.assigned[topic]))
            return;
        for (const topic of enabled) {
            const schedule = subscriptions[topic];
            if (schedule.next && schedule.next <= now) {
                const at = schedule.next;
                await queue(db, current, topic, String(at), { at, since: schedule.since });
                schedule.next = (0, preferences_js_1.nextSend)(now, schedule.frequency, schedule.time);
            }
        }
        for (const bill of bills) {
            const since = subscriptions.bills.since;
            if (Date.parse(bill.createdAt) > since)
                await queue(db, current, 'bills', bill.id, { at: now, billId: bill.id, since });
        }
        if (observed) {
            if (immediate.includes('invalid'))
                delete incidents.invalid;
            for (const key of observed.checked) {
                const event = observed.events[key];
                const prior = incidents[key];
                const topic = event?.topic ?? prior?.topic;
                if (!topic || !immediate.includes(topic))
                    continue;
                if (event && prior && event.details === prior.details && event.severity === prior.severity)
                    continue;
                if (event)
                    incidents[key] = event;
                else
                    delete incidents[key];
                const change = event ? { ...event, label: prior ? 'Updated · ' + event.label : event.label }
                    : prior.topic === 'invalid'
                        ? { ...prior, label: 'Payment no longer listed', severity: 'Review status' }
                        : { ...prior, label: 'Cleared · ' + prior.label, severity: 'Resolved' };
                await queue(db, current, topic, key + ':' + now, { at: now, event: change, since: subscriptions[topic].since });
            }
        }
        await db.query('UPDATE msm_staff_profiles SET subscriptions=$2,incidents=$3,assigned=$4 WHERE identity=$1', [current.identity, current.subscriptions, incidents, current.assigned]);
    });
}
async function deliver(app, pool, email, origin, job) {
    const access = await accessFor(pool, job.identity);
    const profile = (await pool.query('SELECT * FROM msm_staff_profiles WHERE identity=$1', [job.identity])).rows[0];
    const schedule = job.topic === 'test' || !profile ? null : (0, preferences_js_1.effectiveSubscriptions)(profile)[job.topic];
    if (!access || !profile?.email || profile.revision !== job.revision || (job.topic !== 'test' &&
        (!schedule || schedule.since !== job.payload.since || !(0, preferences_js_1.availableTopics)(access).includes(job.topic)))) {
        await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Access or preferences changed' WHERE id=$1", [job.id]);
        return;
    }
    const { at, event, billId } = job.payload;
    if (event && event.topic !== 'invalid' && access.sites && !access.sites.includes(event.site.toLowerCase())) {
        await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Site access changed' WHERE id=$1", [job.id]);
        return;
    }
    const report = schedule ? await (0, reports_js_1.buildReport)(app, pool, access, profile, schedule, at, origin, event, billId)
        : { title: 'Test email', period: 'MicroAccess Smart Metering', lines: ['Your verified work email is ready for notifications.'],
            href: origin + '/profile?tab=subscriptions', charts: [] };
    const { text, html, attachments } = await (0, email_js_1.formatEmail)(report, schedule?.attachment ?? 'none');
    const latest = await accessFor(pool, job.identity);
    const valid = await pool.query('SELECT 1 FROM msm_staff_profiles WHERE identity=$1 AND revision=$2', [job.identity, job.revision]);
    if (!valid.rowCount || JSON.stringify(latest) !== JSON.stringify(access)) {
        await pool.query("UPDATE msm_staff_delivery SET status='cancelled',failure='Access or preferences changed' WHERE id=$1", [job.id]);
        return;
    }
    const providerId = await email.send(profile.email, 'MicroAccess · ' + report.title + (event ? ' · ' + event.label : ''), text, job.id, { html, attachments });
    await pool.query("UPDATE msm_staff_delivery SET status='sent',provider_id=$2,failure=NULL WHERE id=$1", [job.id, providerId]);
}
async function processStaffEmail(app, pool, email, origin) {
    const profiles = await pool.query(`SELECT * FROM msm_staff_profiles WHERE email IS NOT NULL
    AND (assigned<>'{}' OR (NOT paused AND EXISTS (SELECT 1 FROM jsonb_each(subscriptions) s WHERE s.value->>'frequency'<>'off')))`);
    for (const profile of profiles.rows) {
        await scheduleEmails(app, pool, profile, Date.now()).catch(() => app.log.warn('Staff notification scan failed'));
    }
    for (let i = 0; i < 30; i++) {
        const job = (await pool.query(`UPDATE msm_staff_delivery SET attempts=attempts+1,retry_at=now()+interval '10 minutes'
      WHERE id=(SELECT id FROM msm_staff_delivery WHERE status='queued' AND retry_at<=now()
        ORDER BY retry_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`)).rows[0];
        if (!job)
            break;
        try {
            await deliver(app, pool, email, origin, job);
        }
        catch {
            await pool.query(`UPDATE msm_staff_delivery SET status=$2,failure='Report or email service unavailable',
        retry_at=now()+$3*interval '1 minute' WHERE id=$1`, [job.id, job.attempts >= 3 ? 'failed' : 'queued', job.attempts * 2]);
        }
    }
    const sent = await pool.query(`SELECT id,provider_id FROM msm_staff_delivery
    WHERE status='sent' AND created_at>now()-interval '1 day' AND retry_at<=now() ORDER BY retry_at LIMIT 20`);
    for (const row of sent.rows) {
        const state = await email.status(row.provider_id).catch(() => null);
        const status = ['delivered', 'opened', 'clicked'].includes(state ?? '') ? 'delivered'
            : ['bounced', 'failed', 'complained', 'suppressed'].includes(state ?? '') ? 'failed' : 'sent';
        await pool.query(`UPDATE msm_staff_delivery SET status=$2,failure=$3,retry_at=now()+interval '10 minutes'
      WHERE id=$1`, [row.id, status, status === 'failed' ? state : null]);
    }
}
function startStaffWorker(app, pool, email, origin) {
    let timer;
    let running;
    const tick = () => {
        if (!running)
            running = processStaffEmail(app, pool, email, origin)
                .catch(() => app.log.warn('Staff email processing failed')).finally(() => { running = undefined; });
    };
    app.addHook('onReady', async () => { timer = setInterval(tick, 60_000); timer.unref(); });
    app.addHook('preClose', async () => { clearInterval(timer); await running; });
}
