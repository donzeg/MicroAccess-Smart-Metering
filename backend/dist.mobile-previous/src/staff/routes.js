"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerProfiles = registerProfiles;
const node_crypto_1 = require("node:crypto");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const env_js_1 = require("../config/env.js");
const access_js_1 = require("../administration/access.js");
const approval_js_1 = require("../administration/approval.js");
const settings_js_1 = require("../administration/settings.js");
const permissions_js_1 = require("../customerPortal/permissions.js");
const preferences_js_1 = require("./preferences.js");
const reports_js_1 = require("./reports.js");
const preferences = zod_1.z.object({
    name: zod_1.z.string().trim().min(1).max(100),
    theme: zod_1.z.enum(['light', 'dark']),
    landing: zod_1.z.string(),
    site: zod_1.z.string().max(200),
    range: zod_1.z.enum(['today', '7d', '30d', '12m', 'ytd'])
});
const credentials = zod_1.z.object({
    current: zod_1.z.string().min(1).max(256),
    password: zod_1.z.string().min(14).max(128).optional()
});
const verificationHash = (identity, email, code) => (0, node_crypto_1.createHmac)('sha256', env_js_1.env.jwtSecret).update(JSON.stringify([identity, email, code])).digest('hex');
function registerProfiles(app, pool, email, origin) {
    const path = '/api/v1/ops/profile';
    const guards = [app.verifyJwt, (0, permissions_js_1.permit)(pool)];
    app.get(path, { onRequest: [...guards, app.rateLimitGuard('reads')] }, async (request, reply) => {
        reply.header('Cache-Control', 'private, no-store');
        const access = request.staffAccess;
        const identity = (0, preferences_js_1.identityFor)(request.user.role, access.actor);
        const { rows: [row] } = await pool.query(`SELECT display_name,theme,landing,reporting_range,preferred_site,
      email,pending_email,invitation_email,paused,subscriptions,assigned FROM msm_staff_profiles WHERE identity=$1`, [identity]);
        const allowed = (0, preferences_js_1.availableTopics)(access);
        const pages = (0, preferences_js_1.landingPages)(access);
        const sites = access.sites ?? (await pool.query(`SELECT key FROM msm_admin_sites
      UNION SELECT lower(site_name) FROM msm_customer_meters WHERE site_name<>'' ORDER BY 1`)).rows.map(s => s.key);
        const history = await pool.query(`SELECT topic,status,created_at,failure,attempts FROM msm_staff_delivery
      WHERE identity=$1 ORDER BY created_at DESC LIMIT 50`, [identity]);
        return {
            access: (0, access_js_1.staffView)(access), pages, sites, emailConfigured: !!email,
            name: row?.display_name || access.actor, theme: row?.theme ?? null,
            landing: pages.includes(row?.landing) ? row.landing : null,
            site: sites.includes(row?.preferred_site) ? row.preferred_site : '',
            range: row?.reporting_range ?? 'today', email: row?.email ?? null, pending: row?.pending_email ?? null,
            paused: row?.paused ?? false, invitationPending: !!row?.invitation_email,
            topics: allowed.map(key => ({ key, label: preferences_js_1.topics[key][0], frequencies: preferences_js_1.topics[key].slice(1),
                assigned: row?.assigned[key] ?? null, schedule: row?.subscriptions[key] ?? null })),
            history: history.rows.map(item => ({ ...item, topic: preferences_js_1.topics[item.topic]?.[0] ?? 'Test email' }))
        };
    });
    app.post(path, { onRequest: [...guards, app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const access = request.staffAccess;
        const user = request.user;
        const identity = (0, preferences_js_1.identityFor)(user.role, access.actor);
        const body = request.body;
        const invalid = (message = 'Check the settings and try again.') => reply.code(400).send({ message });
        if (!body || typeof body !== 'object')
            return invalid();
        await pool.query('INSERT INTO msm_staff_profiles(identity) VALUES($1) ON CONFLICT DO NOTHING', [identity]);
        if (body.action === 'preferences') {
            const input = preferences.safeParse(body);
            if (!input.success)
                return invalid();
            const { name, theme, landing, site, range } = input.data;
            if (landing && !(0, preferences_js_1.landingPages)(access).includes(landing))
                return invalid();
            if (site && !(access.sites ? access.sites.includes(site) : (await pool.query(`SELECT key FROM msm_admin_sites
        WHERE key=$1 UNION SELECT lower(site_name) FROM msm_customer_meters WHERE lower(site_name)=$1`, [site])).rowCount))
                return invalid();
            await pool.query(`UPDATE msm_staff_profiles SET display_name=$2,theme=$3,landing=$4,preferred_site=$5,
        reporting_range=$6,revision=CASE WHEN preferred_site IS DISTINCT FROM $5 THEN gen_random_uuid() ELSE revision END,
        incidents=CASE WHEN preferred_site IS DISTINCT FROM $5 THEN '{}' ELSE incidents END WHERE identity=$1`, [identity, name, theme, landing || null, site || null, range]);
            return { message: 'Profile saved.' };
        }
        if (body.action === 'security' || body.action === 'sessions' || body.action === 'email') {
            const input = credentials.safeParse(body);
            const address = zod_1.z.email().max(254).safeParse(body.email);
            if (!input.success || (body.action === 'email' && !address.success))
                return invalid('Check your current password and the new details.');
            const { current } = input.data;
            const password = body.action === 'security' ? input.data.password : undefined;
            if (body.action === 'security' && !password)
                return invalid('Enter a new password of at least 14 characters.');
            if (body.action === 'email' && !email)
                return reply.code(503).send({ message: 'Staff email delivery is unavailable.' });
            const result = await (0, approval_js_1.transact)(pool, async (db) => {
                const owner = user.role === 'management';
                const row = (await db.query(owner
                    ? 'SELECT owner_password_hash AS password_hash,owner_version AS version FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE'
                    : 'SELECT password_hash,session_version AS version FROM msm_portal_staff WHERE username=$1 AND active FOR UPDATE', [owner ? identity : access.actor])).rows[0];
                if (!row || (row.version ?? undefined) !== user.sessionVersion)
                    return null;
                if (!(row.password_hash ? await (0, permissions_js_1.validPassword)(current, row.password_hash) : owner && current === env_js_1.env.appPassword))
                    return null;
                if (body.action === 'email' && address.success) {
                    const target = address.data.toLowerCase();
                    const locked = await db.query("SELECT 1 FROM msm_staff_profiles WHERE identity=$1 AND (assigned<>'{}' OR invitation_email IS NOT NULL) FOR UPDATE", [identity]);
                    if (locked.rowCount)
                        return { message: 'Ask your administrator to update the work email for assigned notifications.', blocked: true };
                    const code = String((0, node_crypto_1.randomInt)(100000, 1000000));
                    await db.query(`UPDATE msm_staff_profiles SET pending_email=$2,verification_hash=$3,
            verification_until=now()+interval '10 minutes',verification_attempts=0 WHERE identity=$1`, [identity, target, verificationHash(identity, target, code)]);
                    await email.send(target, 'MicroAccess staff email verification', 'Your staff verification code is ' + code + '. It expires in 10 minutes.', (0, node_crypto_1.randomUUID)());
                    return { message: 'Verification code sent. Enter it within 10 minutes.' };
                }
                const version = (0, node_crypto_1.randomUUID)();
                const hash = password ? await (0, permissions_js_1.passwordHash)(password) : null;
                await db.query(owner
                    ? 'UPDATE msm_staff_profiles SET owner_version=$2,owner_password_hash=coalesce($3,owner_password_hash) WHERE identity=$1'
                    : 'UPDATE msm_portal_staff SET session_version=$2,password_hash=coalesce($3,password_hash) WHERE username=$1', [owner ? identity : access.actor, version, hash]);
                await db.query('UPDATE msm_staff_profiles SET verification_hash=NULL,pending_email=NULL WHERE identity=$1', [identity]);
                await (0, settings_js_1.audit)(db, access.actor, 'staff.security', access.actor, { passwordChanged: !!hash });
                const token = jsonwebtoken_1.default.sign({ role: user.role, sessionVersion: version }, env_js_1.env.jwtSecret, { subject: user.sub, expiresIn: '12h' });
                return { token, message: password ? 'Password changed. Other sessions signed out.' : 'Other sessions signed out.' };
            }).catch(() => undefined);
            if (result === undefined)
                return reply.code(503).send({ message: 'The request could not be completed. Try again.' });
            if (result && 'blocked' in result)
                return invalid(result.message);
            return result ?? invalid('Check your current password or sign in again.');
        }
        if (body.action === 'verify') {
            const code = zod_1.z.string().regex(/^\d{6}$/).safeParse(body.code);
            if (!code.success)
                return invalid('Enter the six-digit code.');
            const verified = await (0, approval_js_1.transact)(pool, async (db) => {
                const row = (await db.query(`SELECT pending_email,verification_hash FROM msm_staff_profiles WHERE identity=$1
          AND assigned='{}' AND invitation_email IS NULL
          AND verification_until>now() AND verification_attempts<5 AND verification_hash IS NOT NULL FOR UPDATE`, [identity])).rows[0];
                if (!row)
                    return false;
                const hash = verificationHash(identity, row.pending_email, code.data);
                if (!(0, node_crypto_1.timingSafeEqual)(Buffer.from(hash), Buffer.from(row.verification_hash))) {
                    await db.query('UPDATE msm_staff_profiles SET verification_attempts=verification_attempts+1 WHERE identity=$1', [identity]);
                    return false;
                }
                await db.query(`UPDATE msm_staff_profiles SET email=pending_email,pending_email=NULL,verification_hash=NULL,
          revision=gen_random_uuid(),incidents='{}' WHERE identity=$1`, [identity]);
                await (0, settings_js_1.audit)(db, access.actor, 'staff.email_verified', access.actor, {});
                return true;
            });
            return verified ? { message: 'Work email verified.' } : invalid('Invalid or expired code. Request a new code after five attempts.');
        }
        const profile = (await pool.query('SELECT * FROM msm_staff_profiles WHERE identity=$1', [identity])).rows[0];
        if (!profile.email && body.action !== 'preview')
            return invalid('Verify your work email first.');
        if (body.action === 'pause') {
            const paused = await (0, approval_js_1.transact)(pool, async (db) => {
                const { rows: [current] } = await db.query('SELECT * FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE', [identity]);
                if (!current?.email || current.revision !== profile.revision)
                    return null;
                const now = Date.now();
                if (current.paused) {
                    for (const schedule of Object.values(current.subscriptions)) {
                        if (!schedule)
                            continue;
                        schedule.next = (0, preferences_js_1.nextSend)(now, schedule.frequency, schedule.time);
                        schedule.since = now;
                    }
                }
                const paused = !current.paused;
                await db.query('UPDATE msm_staff_profiles SET paused=$2, subscriptions=$3 WHERE identity=$1', [identity, paused, current.subscriptions]);
                await (0, settings_js_1.audit)(db, access.actor, paused ? 'staff.subscriptions_paused' : 'staff.subscriptions_resumed', access.actor, {});
                return paused;
            });
            if (paused === null)
                return invalid('Your profile changed. Refresh and try again.');
            return { message: paused ? 'Email subscriptions paused.' : 'Email subscriptions resumed.' };
        }
        if (body.action === 'test') {
            if (!email)
                return invalid('Email delivery is unavailable.');
            await pool.query(`INSERT INTO msm_staff_delivery(identity,revision,topic,event_key,payload)
        VALUES($1,$2,'test',gen_random_uuid()::text,'{}')`, [identity, profile.revision]);
            return { message: 'Test email queued. Check delivery history for updates.' };
        }
        const parsed = preferences_js_1.subscription.safeParse(body);
        if (!parsed.success)
            return invalid();
        const schedule = parsed.data;
        const { topic, frequency, time } = schedule;
        if (!(0, preferences_js_1.availableTopics)(access).includes(topic) || (frequency !== 'off' && !preferences_js_1.topics[topic].slice(1).includes(frequency)))
            return invalid();
        if (body.action === 'preview') {
            if (frequency === 'off')
                return invalid('Select a delivery frequency to preview.');
            const preview = await (0, reports_js_1.buildReport)(app, pool, access, profile, schedule, Date.now(), origin).catch(() => null);
            return preview ? { message: 'Preview for your current access', preview } : invalid('Report data is temporarily unavailable.');
        }
        if (body.action !== 'subscribe')
            return invalid();
        const error = await (0, approval_js_1.transact)(pool, async (db) => {
            const { rows: [current] } = await db.query('SELECT * FROM msm_staff_profiles WHERE identity=$1 FOR UPDATE', [identity]);
            if (current?.assigned[topic])
                return 'Administration manages this notification.';
            if (!current?.email || current.revision !== profile.revision)
                return 'Your profile changed. Refresh and try again.';
            const since = Date.now();
            const next = (0, preferences_js_1.nextSend)(since, frequency, time);
            await db.query(`UPDATE msm_staff_profiles SET subscriptions=jsonb_set(subscriptions,ARRAY[$2::text],$3::jsonb),
        incidents=COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(incidents)
          WHERE value->>'topic'<>$2),'{}') WHERE identity=$1`, [identity, topic, JSON.stringify({ ...schedule, since, next })]);
            const previous = current.subscriptions[topic];
            const before = previous ? { frequency: previous.frequency, time: previous.time, attachment: previous.attachment } : null;
            const after = { frequency, time, attachment: schedule.attachment };
            if (!before || before.frequency !== frequency || before.time !== time || before.attachment !== schedule.attachment) {
                await (0, settings_js_1.audit)(db, access.actor, 'staff.subscription_updated', access.actor, { topic: preferences_js_1.topics[topic][0], before, after });
            }
            return null;
        });
        if (error)
            return invalid(error);
        return { message: frequency === 'off' ? 'Email disabled for this topic.' : 'Subscription saved.' };
    });
}
