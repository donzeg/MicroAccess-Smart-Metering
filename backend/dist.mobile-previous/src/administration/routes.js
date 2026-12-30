"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerAdministration = registerAdministration;
const zod_1 = require("zod");
const permissions_js_1 = require("../customerPortal/permissions.js");
const meterViews_js_1 = require("../customerPortal/meterViews.js");
const groupNotifications_js_1 = require("../staff/groupNotifications.js");
const preferences_js_1 = require("../staff/preferences.js");
const auditHistory_js_1 = require("./auditHistory.js");
const access_js_1 = require("./access.js");
const approval_js_1 = require("./approval.js");
const settings_js_1 = require("./settings.js");
const userName = zod_1.z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,63}$/);
const siteName = zod_1.z.string().trim().min(1).max(200);
const reason = zod_1.z.string().trim().min(3).max(1000);
const staffInput = zod_1.z.object({
    workEmail: zod_1.z.union([zod_1.z.email().max(254), zod_1.z.literal('')]).optional(),
    username: userName, roles: zod_1.z.array(zod_1.z.enum(access_js_1.staffRoles)).nonempty().max(access_js_1.staffRoles.length),
    sites: zod_1.z.array(siteName).nonempty().max(50).nullable(), active: zod_1.z.boolean(), password: zod_1.z.string().max(128).default('')
}).refine(value => value.password.length === 0 || value.password.length >= 14);
const bankInput = zod_1.z.object({ bankName: siteName, accountName: siteName, accountNumber: zod_1.z.string().regex(/^\d{10}$/) });
const proposal = zod_1.z.discriminatedUnion('kind', [
    zod_1.z.object({ kind: zod_1.z.literal('collection'), reason, value: bankInput }),
    zod_1.z.object({ kind: zod_1.z.literal('policy'), reason, value: settings_js_1.policyInput }),
    zod_1.z.object({ kind: zod_1.z.literal('sender'), reason, value: zod_1.z.object({ from: zod_1.z.email().max(254) }) }),
    zod_1.z.object({ kind: zod_1.z.literal('tariff'), reason, value: zod_1.z.object({ site: siteName, tariffKobo: settings_js_1.validKobo, effectiveAt: zod_1.z.iso.datetime({ offset: true }) }) })
]);
const scoped = (site) => site.toLowerCase();
const privileged = ['owner', 'admin', 'approver', 'payments'];
const pathname = '/api/v1/ops/administration';
function registerAdministration(app, options) {
    const { pool, ownerName, manualAccount } = options;
    function route(method, path, handler) {
        app.route({ method, url: pathname + path,
            onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool), app.rateLimitGuard(method === 'GET' ? 'reads' : 'management_ops')],
            handler: (request, reply) => {
                reply.header('Cache-Control', 'private, no-store');
                return handler(request, reply);
            }
        });
    }
    const forbidden = (reply) => reply.code(403).send({ message: 'Your role or site assignment does not allow this action.' });
    route('GET', '/session', async (request) => (0, access_js_1.staffView)(request.staffAccess));
    route('GET', '/workspace', async (request, reply) => {
        const access = request.staffAccess;
        const rights = (0, access_js_1.staffView)(access);
        if (!rights.administrators)
            return forbidden(reply);
        const query = zod_1.z.object({ view: zod_1.z.enum(['users', 'sites', 'settings', 'approvals', 'audit', 'integrations', 'overview']).optional(),
            site: siteName.optional(), from: zod_1.z.iso.date().optional(), to: zod_1.z.iso.date().optional(), ...auditHistory_js_1.auditFilters }).safeParse(request.query);
        if (!query.success)
            return reply.code(400).send({ message: 'Select a valid administrative view and date range.' });
        const { site, from = (0, meterViews_js_1.lagosDay)(Date.now()), to = (0, meterViews_js_1.lagosDay)(Date.now()) } = query.data;
        if (from > to && (query.data.view !== 'audit' || (query.data.from && query.data.to)))
            return reply.code(400).send({ message: 'The start date must precede the end date.' });
        const accessByView = { users: (0, access_js_1.can)(access, 'admin', 'support'), sites: (0, access_js_1.can)(access, 'admin', 'operator'), settings: (0, access_js_1.can)(access, 'admin', 'payments', 'operator'),
            approvals: (0, access_js_1.can)(access, 'payments', 'approver', 'admin', 'operator'), audit: (0, access_js_1.can)(access, 'admin', 'audit'),
            integrations: (0, access_js_1.can)(access, 'admin', 'operator', 'audit'), overview: true };
        const views = ['users', 'sites', 'settings', 'approvals', 'audit', 'integrations'];
        const view = query.data.view ?? views.find((key) => accessByView[key]);
        if (!view || !accessByView[view] || (site && !(0, access_js_1.seesSite)(access, site)))
            return forbidden(reply);
        async function listSites(includeInventory) {
            const base = (await pool.query(`
        SELECT key,site_name,display_name,floors FROM msm_admin_sites
        UNION ALL SELECT lower(m.site_name),min(m.site_name),min(m.site_name),ARRAY[]::text[] FROM msm_customer_meters m
        WHERE nullif(m.site_name,'') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM msm_admin_sites s WHERE s.key=lower(m.site_name))
        GROUP BY lower(m.site_name)`)).rows;
            const sites = new Map(base.filter(row => (0, access_js_1.seesSite)(access, row.key)).map(row => [row.key, row]));
            const inventory = includeInventory ? await options.inventory?.().catch(() => null) : null;
            for (const meter of inventory?.meters ?? []) {
                const name = meter.siteName.trim();
                if (name && (0, access_js_1.seesSite)(access, name) && !sites.has(scoped(name))) {
                    sites.set(scoped(name), { key: scoped(name), site_name: name, display_name: name, floors: [] });
                }
            }
            return { sites: [...sites.values()].sort((a, b) => a.display_name.localeCompare(b.display_name)), inventory };
        }
        const { sites, inventory } = await listSites(['users', 'sites', 'integrations'].includes(view));
        const base = { access: rights, accessByView, sites, view, site: site ?? '', from, to };
        const visibleSites = site ? [scoped(site)] : access.sites;
        if (view === 'users') {
            const staff = (0, access_js_1.can)(access, 'admin') ? (await pool.query(`SELECT username,permissions,sites,active,p.email AS "workEmail",
        coalesce(p.invitation_email,p.pending_email) AS "pendingEmail",p.assigned
        FROM msm_portal_staff s LEFT JOIN msm_staff_profiles p ON p.identity='portal_staff:'||s.username
        WHERE ($1::text[] IS NULL OR (sites IS NOT NULL AND sites <@ $1))
        AND ($2::boolean OR NOT permissions && $3::text[]) ORDER BY username`, [access.sites, access.owner, privileged])).rows : [];
            const customers = (await pool.query(`SELECT m.email,m.site_name, COUNT(*) FILTER (WHERE m.active)::int AS meters,
        COUNT(*) FILTER (WHERE m.verified_at IS NOT NULL)::int AS registered,coalesce(a.suspended,false) AS suspended
        FROM msm_customer_meters m LEFT JOIN msm_admin_customer_access a ON a.email=m.email
        WHERE ($1::text[] IS NULL OR lower(m.site_name)=ANY($1)) AND ($1::text[] IS NULL OR NOT EXISTS (SELECT 1 FROM msm_customer_meters other WHERE other.email=m.email
          AND (other.site_name IS NULL OR NOT lower(other.site_name)=ANY($1))))
        GROUP BY m.email,m.site_name,a.suspended
        ORDER BY m.email LIMIT 250`, [visibleSites])).rows;
            const notificationTopics = (0, access_js_1.can)(access, 'admin') ? preferences_js_1.topicKeys.map(key => ({
                key, label: preferences_js_1.topics[key][0], frequencies: preferences_js_1.topics[key].slice(1)
            })) : [];
            return { ...base, staff: staff.map(row => ({ ...row, available: (0, preferences_js_1.availableTopics)((0, groupNotifications_js_1.assignmentAccess)(row.username, row.permissions, row.sites)) })),
                notificationTopics, customers, manageStaff: (0, access_js_1.can)(access, 'admin'), ownerName: access.owner ? ownerName : null };
        }
        if (view === 'sites') {
            return { ...base, meters: (inventory?.meters ?? []).filter(meter => (0, access_js_1.seesSite)(access, meter.siteName))
                    .map(({ siteName, meterNumber, connectivity, lastReadingAt }) => ({ siteName, meterNumber, connectivity, lastReadingAt })),
                inventoryAt: inventory?.retrievedAt ?? null };
        }
        if (view === 'approvals') {
            const changes = (await pool.query(`SELECT * FROM msm_admin_changes WHERE
        (($1::text[] IS NULL AND site_name IS NULL) OR (site_name IS NOT NULL AND ($1::text[] IS NULL OR lower(site_name)=ANY($1))))
        AND ($2::boolean OR requested_by=$3 OR (kind=ANY($4::text[]) AND $5::boolean))
        ORDER BY (state='pending') DESC,requested_at DESC LIMIT 200`, [access.sites, access.owner, access.actor, approval_js_1.financialChanges, (0, access_js_1.can)(access, 'approver', 'payments')])).rows;
            return { ...base, changes: changes.map(row => ({
                    ...row, canDecide: row.state === 'pending' && row.requested_by !== access.actor &&
                        (approval_js_1.financialChanges.some(kind => kind === row.kind) ? (0, access_js_1.can)(access, 'approver') : access.owner)
                })) };
        }
        if (view === 'audit') {
            return { ...base, ...await (0, auditHistory_js_1.auditHistory)(pool, visibleSites, query.data) };
        }
        if (view === 'settings') {
            const [brand, policy, collection, sender, tariff] = await Promise.all([
                (0, settings_js_1.activeBrand)(pool), (0, settings_js_1.purchasePolicy)(pool), (0, settings_js_1.collectionAccount)(pool, manualAccount),
                (0, settings_js_1.emailSender)(pool, options.sender), (0, settings_js_1.agreedTariff)(pool, site)
            ]);
            const history = (await pool.query(`SELECT id,name,site_key,effective_at,changed_by,
        CASE WHEN name='collection' THEN (value - 'accountNumber') || jsonb_build_object('accountEnding',right(value->>'accountNumber',4))
             WHEN name='branding' THEN value - 'logo' ELSE value END AS value
        FROM msm_admin_settings WHERE ($1::text[] IS NULL OR site_key=ANY($1) OR (site_key='' AND name='policy'))
        ORDER BY effective_at DESC,id DESC LIMIT 100`, [access.sites])).rows;
            return { ...base, brand: { ...brand, logo: null }, policy, collection: collection ? { ...collection, accountNumber: '•••• ' + collection.accountNumber.slice(-4) } : null,
                sender: access.sites === null ? sender : null, tariff, history };
        }
        if (view === 'integrations') {
            const staffIdentity = visibleSites === null ? null : (0, preferences_js_1.identityFor)(request.user.role, access.actor);
            const [customer, staff, account, policy] = await Promise.all([
                pool.query(`SELECT count(*) FILTER(WHERE n.delivery_status='queued')::int AS queued,
          count(*) FILTER(WHERE n.delivery_status IN ('bounced','send_failed','failed','suppressed','complained'))::int AS failures,
          count(*) FILTER(WHERE n.delivery_status IN ('delivered','opened','clicked'))::int AS delivered,
          max(n.created_at) FILTER(WHERE n.delivery_status IN ('delivered','opened','clicked')) AS last_delivery,
          (array_agg(CASE WHEN n.event_key LIKE 'receipt/%' THEN 'Meter top-up receipt' END ORDER BY n.created_at DESC)
            FILTER(WHERE n.delivery_status IN ('delivered','opened','clicked')))[1] AS last_receipt
          FROM msm_portal_notifications n WHERE ($1::text[] IS NULL OR EXISTS (SELECT 1 FROM msm_customer_meters m
            WHERE m.email=n.email AND lower(m.site_name)=ANY($1)))`, [visibleSites]),
                pool.query(`SELECT count(*) FILTER(WHERE status='queued')::int AS queued,
          count(*) FILTER(WHERE status='failed')::int AS failures,
          count(*) FILTER(WHERE status='delivered')::int AS delivered,
          max(created_at) FILTER(WHERE status='delivered') AS last_delivery
          FROM msm_staff_delivery WHERE $1::text IS NULL OR identity=$1`, [staffIdentity]),
                (0, settings_js_1.collectionAccount)(pool, manualAccount),
                (0, settings_js_1.purchasePolicy)(pool)
            ]);
            return { ...base, integrations: {
                    meterInventoryAt: inventory?.retrievedAt ?? null,
                    emailConfigured: options.email, staffEmailConfigured: !!options.staffMail,
                    automaticPaymentConfigured: options.gateway, manualPaymentConfigured: Boolean(account),
                    manualEnabled: policy.manualEnabled, gatewayEnabled: policy.gatewayEnabled,
                    mail: customer.rows[0], staffMail: staff.rows[0], personalStaffHistory: staffIdentity !== null
                } };
        }
        const summary = (await pool.query(`WITH times AS (SELECT ($1::date::timestamp AT TIME ZONE 'Africa/Lagos') AS starts,
      (($2::date+1)::timestamp AT TIME ZONE 'Africa/Lagos') AS stops),
      orders AS (SELECT o.* FROM msm_customer_orders o WHERE ($3::text[] IS NULL OR lower(o.site_name)=ANY($3))),
      refunds AS (SELECT r.*,o.amount_kobo FROM msm_portal_refunds r JOIN orders o ON o.id=r.order_id),
      bank AS (SELECT b.amount_kobo,EXISTS(SELECT 1 FROM finance_payouts p WHERE p.deposit_id=b.id) OR EXISTS(SELECT 1 FROM orders o WHERE o.transfer_reference=b.reference
        AND o.transfer_account->>'accountNumber'=b.account_number AND lower(o.transfer_account->>'bankName')=lower(b.bank_name))
        AS matched FROM msm_portal_bank_entries b WHERE b.booked_on BETWEEN $1::date AND $2::date
        AND NOT EXISTS(SELECT 1 FROM finance_exclusions WHERE direction='credit' AND bank_id=b.id))

      SELECT (SELECT COALESCE(sum(amount_kobo),0) FROM orders,times WHERE paid_at>=starts AND paid_at<stops) AS payments,
        (SELECT COALESCE(sum(amount_kobo),0) FROM orders,times WHERE credited_at>=starts AND credited_at<stops) AS credits,
        (SELECT COALESCE(sum(amount_kobo),0) FROM refunds,times WHERE bank_returned_at>=starts AND bank_returned_at<stops) AS refunds,
        (SELECT COALESCE(sum(amount_kobo),0) FROM refunds,times WHERE reversed_at>=starts AND reversed_at<stops) AS reversals,
        (SELECT COALESCE(sum(amount_kobo),0) FROM orders,times WHERE COALESCE(paid_at,payment_reported_at)>=starts
          AND COALESCE(paid_at,payment_reported_at)<stops AND status<>'payment_closed') AS receipts_expected,
        (SELECT COALESCE(sum(amount_kobo),0) FROM orders,times WHERE paid_at>=starts AND paid_at<stops
          AND status IN ('paid','posting','credit_review')) AS credit_gap,
        (SELECT COALESCE(sum(amount_kobo),0) FROM bank WHERE $3::text[] IS NULL OR matched) AS bank_deposits,
        (SELECT count(*)::int FROM bank WHERE NOT matched AND $3::text[] IS NULL) AS unmatched_deposits,
        (SELECT count(*) FROM orders WHERE status IN ('payment_reported','payment_review'))::int AS payment_review,
        (SELECT count(*) FROM orders WHERE status IN ('paid','posting','credit_review'))::int AS credit_pending,
        (SELECT count(*) FROM msm_customer_meters m WHERE m.active AND m.readings_delayed AND ($3::text[] IS NULL OR lower(site_name)=ANY($3)))::int AS meter_delay,
        (SELECT count(*) FROM msm_portal_cases c JOIN msm_customer_meters m USING(digital_number)
          WHERE c.status<>'resolved' AND ($3::text[] IS NULL OR lower(m.site_name)=ANY($3)))::int AS support_open`, [from, to, visibleSites])).rows[0];
        if (visibleSites !== null)
            summary.unmatched_deposits = null;
        if (!(0, access_js_1.can)(access, 'admin', 'payments', 'approver', 'management', 'audit')) {
            for (const key of ['payments', 'credits', 'refunds', 'reversals', 'receipts_expected', 'credit_gap', 'bank_deposits',
                'unmatched_deposits', 'payment_review', 'credit_pending'])
                summary[key] = null;
            if (!rights.support)
                summary.support_open = null;
            if (!rights.buildings)
                summary.meter_delay = null;
        }
        return { ...base, summary };
    });
    route('POST', '/group-notifications', async (request, reply) => {
        const access = request.staffAccess;
        if (!(0, access_js_1.can)(access, 'admin'))
            return forbidden(reply);
        const parsed = groupNotifications_js_1.groupInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: 'Select staff, notifications and a valid schedule.' });
        const problem = await (0, approval_js_1.transact)(pool, db => (0, groupNotifications_js_1.assignGroup)(db, access, parsed.data, privileged));
        if (problem)
            return reply.code(403).send({ message: problem });
        return { saved: true };
    });
    route('POST', '/staff', async (request, reply) => {
        const access = request.staffAccess;
        if (!(0, access_js_1.can)(access, 'admin'))
            return forbidden(reply);
        const parsed = staffInput.safeParse(request.body);
        if (!parsed.success || parsed.data.username === ownerName.toLowerCase() || parsed.data.username === access.actor) {
            return reply.code(400).send({ message: 'Enter another staff username, roles, and a password of at least 14 characters for new staff.' });
        }
        const { username, active, password } = parsed.data;
        const workEmail = parsed.data.workEmail?.toLowerCase();
        const roles = [...new Set(parsed.data.roles)];
        const sites = parsed.data.sites ? [...new Set(parsed.data.sites.map(scoped))].sort() : null;
        if ((!sites && access.sites !== null) || sites?.some(site => !(0, access_js_1.seesSite)(access, site)) ||
            (roles.includes('owner') && sites !== null) || (!access.owner && roles.some(role => privileged.some(key => key === role))))
            return forbidden(reply);
        if (roles.includes('revenue_reports') && (!access.owner || sites !== null))
            return forbidden(reply);
        if (workEmail && active && (!options.staffMail || !options.staffOrigin)) {
            return reply.code(503).send({ message: 'Staff email invitations are unavailable.' });
        }
        const passwordDigest = password ? await (0, permissions_js_1.passwordHash)(password) : null;
        const result = await (0, approval_js_1.transact)(pool, async (db) => {
            await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['msm-staff:' + username]);
            const before = (await db.query('SELECT permissions,sites,active FROM msm_portal_staff WHERE username=$1 FOR UPDATE', [username])).rows[0];
            if (before && ((!before.sites && access.sites !== null) || before.sites?.some(site => !(0, access_js_1.seesSite)(access, site)) ||
                (!access.owner && before.permissions.some(role => privileged.some(key => key === role)))))
                return 403;
            if (!access.owner && before?.permissions.includes('revenue_reports'))
                return 403;
            if (!before && !passwordDigest)
                return 400;
            if (sites) {
                const known = await db.query(`SELECT key FROM msm_admin_sites WHERE key=ANY($1)
          UNION SELECT lower(site_name) FROM msm_customer_meters WHERE lower(site_name)=ANY($1)`, [sites]);
                if (known.rows.length !== sites.length)
                    return 422;
            }
            if (before)
                await db.query(`UPDATE msm_portal_staff SET permissions=$2,sites=$3,active=$4,
        password_hash=coalesce($5,password_hash),session_version=gen_random_uuid() WHERE username=$1`, [username, roles, sites, active, passwordDigest]);
            else
                await db.query(`INSERT INTO msm_portal_staff(username,password_hash,role,permissions,sites,active)
        VALUES($1,$2,'support',$3,$4,$5)`, [username, passwordDigest, roles, sites, active]);
            const identity = 'portal_staff:' + username;
            const eligible = (0, preferences_js_1.availableTopics)((0, groupNotifications_js_1.assignmentAccess)(username, roles, sites));
            await db.query(`UPDATE msm_staff_profiles SET
        assigned=COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(assigned)
          WHERE key=ANY($2::text[])),'{}'),revision=gen_random_uuid(),incidents='{}',
        invitation_hash=CASE WHEN $3 THEN invitation_hash END,invitation_email=CASE WHEN $3 THEN invitation_email END,
        invitation_until=CASE WHEN $3 THEN invitation_until END WHERE identity=$1`, [identity, eligible, active]);
            const invited = workEmail && active ? await (0, groupNotifications_js_1.inviteStaff)(db, username, workEmail, options.staffMail, options.staffOrigin) : false;
            await (0, settings_js_1.audit)(db, access.actor, 'staff.saved', username, { before: before ?? null, after: { roles, sites, active },
                passwordReset: Boolean(passwordDigest), invitationSent: !!invited });
            return invited ? 201 : 200;
        }).catch(() => 503);
        if (result === 403)
            return forbidden(reply);
        if (result === 503)
            return reply.code(503).send({ message: 'Could not save staff access or send the invitation. Try again.' });
        if (result === 201)
            return { saved: true, invited: true };
        if (result !== 200)
            return reply.code(result).send({ message: result === 422 ? 'Add the site to Administration before assigning access.' : 'Enter a password for the new staff account.' });
        return { saved: true };
    });
    route('POST', '/sites', async (request, reply) => {
        const access = request.staffAccess;
        if (!(0, access_js_1.can)(access, 'admin'))
            return forbidden(reply);
        const input = zod_1.z.object({ site: siteName, displayName: siteName, floors: zod_1.z.array(siteName).max(80) }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a site, display name and floor labels.' });
        const { site, displayName, floors } = input.data;
        if (!(0, access_js_1.seesSite)(access, site))
            return forbidden(reply);
        const saved = await (0, approval_js_1.transact)(pool, async (db) => {
            await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['msm-site:' + scoped(site)]);
            const before = (await db.query('SELECT display_name,floors FROM msm_admin_sites WHERE key=$1', [scoped(site)])).rows[0];
            await db.query(`INSERT INTO msm_admin_sites(key,site_name,display_name,floors) VALUES($1,$2,$3,$4)
        ON CONFLICT(key) DO UPDATE SET display_name=excluded.display_name,floors=excluded.floors`, [scoped(site), site, displayName, [...new Set(floors)]]);
            await (0, settings_js_1.audit)(db, access.actor, 'site.saved', scoped(site), { before: before ?? null, after: { displayName, floors } }, site);
            return true;
        });
        return { saved };
    });
    route('POST', '/customer-access', async (request, reply) => {
        const access = request.staffAccess;
        if (!(0, access_js_1.can)(access, 'admin', 'support'))
            return forbidden(reply);
        const input = zod_1.z.object({ email: zod_1.z.email().trim().toLowerCase(), action: zod_1.z.enum(['revoke', 'suspend', 'restore']), reason }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Select a customer and enter a reason.' });
        const { email, action } = input.data;
        if (action !== 'revoke' && !(0, access_js_1.can)(access, 'admin'))
            return forbidden(reply);
        const saved = await (0, approval_js_1.transact)(pool, async (db) => {
            const meters = (await db.query('SELECT site_name FROM msm_customer_meters WHERE email=$1 FOR SHARE', [email])).rows;
            if (!meters.length || meters.some(row => !(0, access_js_1.seesSite)(access, row.site_name)))
                return false;
            const before = (await db.query('SELECT suspended FROM msm_admin_customer_access WHERE email=$1 FOR UPDATE', [email])).rows[0];
            await db.query(`INSERT INTO msm_admin_customer_access(email,suspended) VALUES ($1,$2='suspend')
        ON CONFLICT(email) DO UPDATE SET suspended=CASE WHEN $2='revoke' THEN msm_admin_customer_access.suspended
          ELSE excluded.suspended END,session_version=gen_random_uuid()`, [email, action]);
            await db.query('DELETE FROM msm_customer_email_codes WHERE email=$1', [email]);
            await (0, settings_js_1.audit)(db, access.actor, 'customer.' + action, email, { before: before ?? null, reason: input.data.reason }, meters[0].site_name);
            return true;
        });
        if (!saved)
            return forbidden(reply);
        return { saved: true };
    });
    route('POST', '/branding', async (request, reply) => {
        const access = request.staffAccess;
        if (!(0, access_js_1.can)(access, 'admin') || access.sites !== null)
            return forbidden(reply);
        const input = zod_1.z.object({ name: zod_1.z.string().trim().min(3).max(72), address: zod_1.z.string().trim().min(8).max(220),
            logo: zod_1.z.string().max(233336).regex(/^[A-Za-z0-9+/]+={0,2}$/).optional(), reason }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter the business name, address and reason.' });
        const { name, address, logo } = input.data;
        if (logo) {
            const bytes = Buffer.from(logo, 'base64');
            if (bytes.length < 32 || bytes.length > 175000 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
                bytes.subarray(12, 16).toString('ascii') !== 'IHDR' ||
                bytes.subarray(-8, -4).toString('ascii') !== 'IEND' ||
                !bytes.readUInt32BE(16) || !bytes.readUInt32BE(20) ||
                bytes.readUInt32BE(16) > 1600 || bytes.readUInt32BE(20) > 800) {
                return reply.code(400).send({ message: 'Upload a PNG logo up to 1600 × 800 pixels and 175 KB.' });
            }
        }
        await (0, approval_js_1.transact)(pool, async (db) => {
            await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['msm-branding']);
            const before = await (0, settings_js_1.activeBrand)(db);
            await db.query(`INSERT INTO msm_admin_settings(name,value,changed_by) VALUES('branding',$1,$2)`, [{ name, address, logo: logo ?? before.logo }, access.actor]);
            await (0, settings_js_1.audit)(db, access.actor, 'branding.updated', 'customer-portal', { before: { name: before.name, address: before.address },
                after: { name, address }, logoUpdated: Boolean(logo), reason: input.data.reason });
        });
        return { saved: true };
    });
    route('POST', '/sender-name', async (request, reply) => {
        const access = request.staffAccess;
        if (access.sites !== null || !(0, access_js_1.can)(access, 'admin'))
            return forbidden(reply);
        const input = zod_1.z.object({ name: settings_js_1.senderName }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Use 1–100 characters for the sender name. Leave out brackets, quotes, commas and line breaks.' });
        const { name } = input.data;
        await (0, approval_js_1.transact)(pool, async (db) => {
            await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['msm-settings:sender:all-sites']);
            const before = await (0, settings_js_1.emailSender)(db, options.sender);
            if (before.name === name)
                return;
            const after = { ...before, name };
            await db.query("INSERT INTO msm_admin_settings(name,value,changed_by) VALUES('sender',$1,$2)", [after, access.actor]);
            await (0, settings_js_1.audit)(db, access.actor, 'settings.sender_name', 'all-sites', { before, after });
        });
        return { saved: true };
    });
    route('POST', '/proposals', async (request, reply) => {
        const access = request.staffAccess;
        const input = proposal.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter valid settings and a change reason.' });
        const { kind, value } = input.data;
        const site = input.data.kind === 'tariff' ? input.data.value.site : null;
        if (site ? !(0, access_js_1.can)(access, 'admin', 'operator', 'payments') || !(0, access_js_1.seesSite)(access, site)
            : access.sites !== null || !(0, access_js_1.can)(access, 'admin', 'payments') || (kind === 'sender' && !(0, access_js_1.can)(access, 'admin')))
            return forbidden(reply);
        if (input.data.kind === 'tariff' && Date.parse(input.data.value.effectiveAt) <= Date.now()) {
            return reply.code(400).send({ message: 'Choose a future effective date for the tariff.' });
        }
        if (input.data.kind === 'sender' && !(await options.verifySender?.(input.data.value.from))) {
            return reply.code(409).send({ message: 'Resend must verify the email domain before it can be used as a sender.' });
        }
        const id = await (0, approval_js_1.transact)(pool, async (db) => {
            if (site) {
                const exists = await db.query(`SELECT 1 FROM msm_admin_sites WHERE key=lower($1)
          UNION SELECT 1 FROM msm_customer_meters WHERE lower(site_name)=lower($1) LIMIT 1`, [site]);
                if (!exists.rowCount)
                    return null;
            }
            return (0, approval_js_1.openChange)(db, kind, site ? scoped(site) : 'all-sites', site, value, input.data.reason, access.actor);
        });
        if (!id)
            return reply.code(409).send({ message: 'Select an existing site or resolve the pending change for this setting.' });
        return reply.code(201).send({ id });
    });
    route('POST', '/decide', async (request, reply) => {
        const access = request.staffAccess;
        const input = zod_1.z.object({ id: zod_1.z.uuid(), decision: zod_1.z.enum(['approved', 'rejected']), note: reason }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a decision and a reason.' });
        const { id, decision, note } = input.data;
        try {
            const result = await (0, approval_js_1.transact)(pool, async (db) => {
                const change = (await db.query('SELECT * FROM msm_admin_changes WHERE id=$1 FOR UPDATE', [id])).rows[0];
                if (!change || !(0, access_js_1.seesSite)(access, change.site_name))
                    return 'unavailable';
                const financial = approval_js_1.financialChanges.some(kind => kind === change.kind);
                if (financial ? !(0, access_js_1.can)(access, 'approver') : !access.owner)
                    return 'forbidden';
                if (change.state !== 'pending' || change.requested_by === access.actor)
                    return 'independent';
                if (decision === 'approved') {
                    if (change.kind === 'transfer') {
                        if (!await (0, approval_js_1.markTransferPaid)(db, change.target, Number(change.payload.amountKobo), String(change.payload.reference), change.requested_by, access.actor, change.site_name, id))
                            return 'stale';
                    }
                    else if (financial) {
                        const order = (await db.query(`SELECT o.status,o.amount_kobo
              FROM msm_customer_orders o JOIN msm_portal_refunds r ON r.order_id=o.id WHERE o.id=$1 AND o.paid_at IS NOT NULL
              FOR UPDATE OF o`, [change.target])).rows[0];
                        if (!order || order.amount_kobo !== change.payload.amountKobo ||
                            (change.kind === 'meter_reversal' ? order.status !== 'credited' : !['paid', 'credited', 'refund_hold'].includes(order.status)))
                            return 'stale';
                        if (change.kind === 'bank_refund' && order.status === 'paid') {
                            await db.query("UPDATE msm_customer_orders SET status='refund_hold',check_at='infinity' WHERE id=$1", [change.target]);
                        }
                    }
                    else {
                        await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['msm-settings:' + change.kind + ':' + change.target]);
                        const previous = change.kind === 'sender'
                            ? await (0, settings_js_1.emailSender)(db, options.sender)
                            : await (0, settings_js_1.setting)(db, change.kind, change.kind === 'collection' ? manualAccount : null, change.site_name);
                        const after = change.kind === 'sender'
                            ? { ...previous, from: change.payload.from }
                            : change.payload;
                        const effectiveAt = change.kind === 'tariff' ? String(change.payload.effectiveAt) : null;
                        if (effectiveAt && Date.parse(effectiveAt) <= Date.now())
                            return 'stale';
                        if (change.kind === 'collection' && previous) {
                            await db.query(`UPDATE msm_customer_orders SET transfer_account=$1 WHERE payment_method='manual_transfer'
                AND transfer_account IS NULL AND status IN ('awaiting_payment','payment_reported','payment_review')`, [previous]);
                        }
                        await db.query(`INSERT INTO msm_admin_settings(name,site_key,value,effective_at,changed_by,change_id)
              VALUES($1,$2,$3,coalesce($4::timestamptz,now()),$5,$6)`, [change.kind, change.site_name?.toLowerCase() ?? '', after, effectiveAt, access.actor, id]);
                        await (0, settings_js_1.audit)(db, access.actor, 'settings.' + change.kind, change.target, { before: previous, after, changeId: id }, change.site_name);
                    }
                }
                await db.query(`UPDATE msm_admin_changes SET state=$2,decided_at=NOW(),decided_by=$3,decision_note=$4 WHERE id=$1`, [id, decision, access.actor, note]);
                await (0, settings_js_1.audit)(db, access.actor, 'approval.' + decision, change.target, { kind: change.kind, changeId: id, reviewer: change.requested_by, note }, change.site_name);
                return change.kind === 'transfer' && decision === 'approved' ? 'wake' : 'saved';
            });
            if (result === 'unavailable')
                return reply.code(404).send({ message: 'Approval request unavailable.' });
            if (result === 'forbidden')
                return forbidden(reply);
            if (result === 'independent')
                return reply.code(409).send({ message: 'A pending request needs a decision from a different authorized person.' });
            if (result === 'stale')
                return reply.code(409).send({ message: 'The underlying transaction or effective date changed. Reject this request and review it again.' });
            if (result === 'wake')
                options.wake();
            return { saved: true };
        }
        catch (error) {
            if ((0, approval_js_1.uniqueViolation)(error))
                return reply.code(409).send({ message: 'The bank reference has already been used for a confirmed payment.' });
            throw error;
        }
    });
}
