"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerStaffWorkspace = registerStaffWorkspace;
const access_js_1 = require("../administration/access.js");
const approval_js_1 = require("../administration/approval.js");
const settings_js_1 = require("../administration/settings.js");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const customerWorkspace_js_1 = require("./customerWorkspace.js");
const collections_js_1 = require("./collections.js");
const financeRecords_js_1 = require("../services/financeRecords.js");
const finance_js_1 = require("./finance.js");
const meterViews_js_1 = require("./meterViews.js");
const notifications_js_1 = require("./notifications.js");
const permissions_js_1 = require("./permissions.js");
const username = zod_1.z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,63}$/);
const orderQuery = zod_1.z.object({ id: zod_1.z.uuid() });
const caseReply = zod_1.z.object({ id: zod_1.z.uuid(), message: customerWorkspace_js_1.note, status: zod_1.z.enum(['open', 'waiting_customer', 'resolved']) });
const notice = zod_1.z.object({ kind: zod_1.z.enum(['maintenance', 'outage', 'restored', 'tariff']),
    digitalNumber: customerWorkspace_js_1.digitalNumber.optional(), site: zod_1.z.string().trim().min(1).max(200).optional(), title: zod_1.z.string().trim().min(3).max(120),
    message: customerWorkspace_js_1.note, effectiveAt: zod_1.z.iso.datetime({ offset: true }) });
function registerStaffWorkspace(app, pool, path, secret, manualAccount, vending) {
    const actor = (request) => request.staffAccess.actor;
    function route(method, name, roles, handler) {
        app.route({ method, url: path + name, onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool, ...roles),
                app.rateLimitGuard(method === 'GET' ? 'reads' : 'management_ops')],
            handler: async (request, reply) => {
                reply.header('Cache-Control', 'private, no-store');
                return handler(request, reply);
            }
        });
    }
    app.post(path + '/login', { onRequest: app.rateLimitGuard('auth_login') }, async (request, reply) => {
        const input = zod_1.z.object({ username, password: zod_1.z.string().min(1).max(128) }).safeParse(request.body);
        if (!input.success)
            return reply.code(401).send({ message: 'Invalid credentials.' });
        const row = (await pool.query(`SELECT password_hash,session_version
      FROM msm_portal_staff WHERE username=$1 AND active`, [input.data.username])).rows[0];
        if (!await (0, permissions_js_1.validPassword)(input.data.password, row?.password_hash))
            return reply.code(401).send({ message: 'Invalid credentials.' });
        return { token: jsonwebtoken_1.default.sign({ role: 'portal_staff', sessionVersion: row.session_version }, secret, { subject: input.data.username, algorithm: 'HS256', expiresIn: '12h' }), tokenType: 'Bearer' };
    });
    async function caseSite(request, id) {
        const row = (await pool.query(`SELECT m.site_name FROM msm_portal_cases c
      LEFT JOIN msm_customer_meters m ON c.digital_number=m.digital_number WHERE c.id=$1`, [id])).rows[0];
        return row && (0, access_js_1.seesSite)(request.staffAccess, row.site_name) ? row : null;
    }
    route('GET', '/workspace', ['payments', 'approver', 'support', 'operator', 'admin'], async (request) => {
        const access = (0, access_js_1.staffView)(request.staffAccess);
        const [cases, notices, sites, refunds] = await Promise.all([
            access.support ? pool.query(`SELECT c.id,c.email,c.digital_number,c.order_id,c.subject,c.status,c.updated_at,
        o.reference AS order_reference FROM msm_portal_cases c LEFT JOIN msm_customer_orders o ON c.order_id=o.id
        LEFT JOIN msm_customer_meters m ON c.digital_number=m.digital_number WHERE ($1::text[] IS NULL OR lower(m.site_name)=ANY($1))
        ORDER BY (c.status='resolved'),c.updated_at DESC LIMIT 100`, [access.sites]) : null,
            access.buildings ? pool.query(`SELECT n.* FROM msm_portal_notices n LEFT JOIN msm_customer_meters m USING(digital_number)
        WHERE ($1::text[] IS NULL OR lower(coalesce(n.site_name,m.site_name))=ANY($1)) ORDER BY n.published_at DESC LIMIT 50`, [access.sites]) : null,
            access.buildings ? pool.query(`SELECT DISTINCT site_name FROM msm_customer_meters WHERE active
        AND site_name IS NOT NULL AND ($1::text[] IS NULL OR lower(site_name)=ANY($1)) ORDER BY site_name`, [access.sites]) : null,
            access.finance ? pool.query(`SELECT r.*,o.reference,o.amount_kobo,o.provider_transaction_id,o.status,
        (SELECT state FROM msm_admin_changes WHERE kind='bank_refund' AND target=o.id::text ORDER BY requested_at DESC LIMIT 1) AS bank_approval,
        (SELECT state FROM msm_admin_changes WHERE kind='meter_reversal' AND target=o.id::text ORDER BY requested_at DESC LIMIT 1) AS meter_approval
        FROM msm_portal_refunds r JOIN msm_customer_orders o ON r.order_id=o.id WHERE ($1::text[] IS NULL OR lower(o.site_name)=ANY($1))
        ORDER BY r.opened_at DESC LIMIT 100`, [access.sites]) : null
        ]);
        return { access, cases: cases?.rows ?? [], notices: notices?.rows ?? [], sites: sites?.rows.map(row => row.site_name) ?? [], refunds: refunds?.rows ?? [] };
    });
    route('POST', '/meters/end', ['operator', 'admin'], async (request, reply) => {
        const input = zod_1.z.object({ digitalNumber: customerWorkspace_js_1.digitalNumber, reason: customerWorkspace_js_1.note }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Select a meter and enter the move-out reason.' });
        const db = await pool.connect();
        try {
            await db.query('BEGIN');
            const locked = await db.query('SELECT site_name FROM msm_customer_meters WHERE digital_number=$1 AND active FOR UPDATE', [input.data.digitalNumber]);
            if (!locked.rows[0] || !(0, access_js_1.seesSite)(request.staffAccess, locked.rows[0].site_name)) {
                await db.query('ROLLBACK');
                return reply.code(404).send({ message: 'Assignment unavailable.' });
            }
            const outstanding = await db.query(`SELECT 1 FROM msm_customer_orders WHERE digital_number=$1 AND
        (status IN ('payment_reported','payment_review','paid','posting','credit_review') OR
        (status='refund_hold' AND NOT EXISTS(SELECT 1 FROM msm_portal_refunds r WHERE r.order_id=msm_customer_orders.id
          AND r.bank_returned_at IS NOT NULL)) OR
        (payment_method='paystack' AND status='awaiting_payment')) LIMIT 1`, [input.data.digitalNumber]);
            if (outstanding.rowCount) {
                await db.query('ROLLBACK');
                return reply.code(409).send({ message: 'Close or resolve open payment reports and pending credits before ending the assignment.' });
            }
            await db.query(`UPDATE msm_customer_orders SET status='payment_closed',check_at='infinity' WHERE digital_number=$1
        AND status='awaiting_payment'`, [input.data.digitalNumber]);
            await db.query(`UPDATE msm_customer_meters SET active=false,occupancy_to=greatest(NOW(),occupancy_from),ended_by=$2,end_reason=$3
        WHERE digital_number=$1`, [input.data.digitalNumber, actor(request), input.data.reason]);
            await (0, settings_js_1.audit)(db, actor(request), 'meter.ended', input.data.digitalNumber, { reason: input.data.reason }, locked.rows[0].site_name);
            await db.query('COMMIT');
            return { saved: true };
        }
        catch (error) {
            await db.query('ROLLBACK');
            throw error;
        }
        finally {
            db.release();
        }
    });
    route('POST', '/orders/review', ['payments'], async (request, reply) => {
        const input = orderQuery.extend({ reason: customerWorkspace_js_1.note, decision: zod_1.z.enum(['correction', 'close']) }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a review reason and decision.' });
        const { id, reason, decision } = input.data;
        const result = await (0, approval_js_1.transact)(pool, async (db) => {
            const order = (await db.query('SELECT site_name FROM msm_customer_orders WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if (!order || !(0, access_js_1.seesSite)(request.staffAccess, order.site_name))
                return false;
            const pending = await db.query("SELECT 1 FROM msm_admin_changes WHERE kind='transfer' AND target=$1 AND state='pending'", [id]);
            if (pending.rowCount)
                return false;
            const result = await db.query(`WITH reviewed AS (UPDATE msm_customer_orders
      SET status=CASE WHEN $3='close' THEN 'payment_closed' ELSE 'payment_review' END, customer_instruction=$2, review_reason=$3, check_at='infinity'
      WHERE id=$1 AND paid_at IS NULL AND payment_method='manual_transfer' AND status IN ('payment_reported','payment_review')
        AND (review_reason IS DISTINCT FROM $3 OR customer_instruction IS DISTINCT FROM $2) RETURNING id)
      INSERT INTO msm_portal_audit(actor,action,target,detail,site_name)
      SELECT $4,'payment.' || $3,id::text,jsonb_build_object('reason',$2::text),$5 FROM reviewed`, [id, reason, decision, actor(request), order.site_name]);
            return Boolean(result.rowCount);
        });
        if (!result)
            return reply.code(409).send({ message: 'This payment is no longer available for that review.' });
        return { saved: true };
    });
    route('GET', '/cases/:id', ['support'], async (request, reply) => {
        const input = orderQuery.safeParse(request.params);
        if (!input.success || !await caseSite(request, input.data.id))
            return reply.code(404).send({ message: 'Case unavailable.' });
        return { messages: await (0, customerWorkspace_js_1.caseThread)(pool, input.data.id) };
    });
    route('GET', '/cases/:id/files/:file', ['support'], async (request, reply) => {
        const input = orderQuery.extend({ file: zod_1.z.uuid() }).safeParse(request.params);
        return (0, customerWorkspace_js_1.sendCaseFile)(reply, input.success && await caseSite(request, input.data.id) ? await (0, customerWorkspace_js_1.caseFile)(pool, input.data.id, input.data.file) : undefined);
    });
    route('POST', '/cases/reply', ['support'], async (request, reply) => {
        const input = caseReply.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a reply and case status.' });
        const { id, message, status } = input.data;
        const target = await caseSite(request, id);
        if (!target)
            return reply.code(404).send({ message: 'Case unavailable.' });
        const result = await pool.query(`WITH updated AS (UPDATE msm_portal_cases SET status=$3,updated_at=NOW()
      WHERE id=$1 RETURNING id,email,subject), sent AS (
      INSERT INTO msm_portal_case_messages(case_id,author,from_staff,message)
        SELECT id,$4,true,$2 FROM updated RETURNING case_id,id
    ), inbox AS (INSERT INTO msm_portal_notifications(email,event_key,title,message,href,delivery_status)
      SELECT u.email,'support/'||s.id,'Support case updated',$2,'/?tab=support&case='||u.id,'queued'
      FROM updated u JOIN sent s ON u.id=s.case_id)
      INSERT INTO msm_portal_audit(actor,action,target,detail,site_name)
      SELECT $4,'support.reply',id::text,jsonb_build_object('status',$3::text),$5 FROM updated`, [id, message, status, actor(request), target.site_name]);
        if (!result.rowCount)
            return reply.code(404).send({ message: 'Case unavailable.' });
        return { saved: true };
    });
    route('POST', '/notices', ['operator', 'admin'], async (request, reply) => {
        const input = notice.safeParse(request.body);
        if (!input.success || (input.data.site && input.data.digitalNumber))
            return reply.code(400).send({ message: 'Enter the notice, effective date and one audience.' });
        const { kind, digitalNumber: number, site, title, message, effectiveAt } = input.data;
        const access = request.staffAccess;
        const target = number ? (await pool.query('SELECT site_name FROM msm_customer_meters WHERE digital_number=$1 AND active', [number])).rows[0] : null;
        const scope = target?.site_name ?? site ?? null;
        if ((number && !target) || !(0, access_js_1.seesSite)(access, scope))
            return reply.code(404).send({ message: 'Notice audience unavailable.' });
        const result = await pool.query(`WITH published AS (
      INSERT INTO msm_portal_notices(kind,digital_number,title,message,effective_at,published_by,site_name)
      SELECT $1,$2,$3,$4,$5,$6,$7 WHERE
        ($2::text IS NULL OR EXISTS(SELECT 1 FROM msm_customer_meters WHERE digital_number=$2 AND active))
        AND ($7::text IS NULL OR EXISTS(SELECT 1 FROM msm_customer_meters WHERE lower(site_name)=lower($7) AND active)) RETURNING *
    ), inbox AS (INSERT INTO msm_portal_notifications(email,event_key,title,message,href,delivery_status)
      SELECT DISTINCT m.email,'notice/'||p.id,p.title,
        p.message || ' Effective ' || to_char(p.effective_at AT TIME ZONE 'Africa/Lagos','YYYY-MM-DD HH24:MI') || ' WAT.',
        '/?tab=notifications',CASE WHEN COALESCE(e.optional_email,false) THEN 'queued' ELSE 'in_app' END
      FROM published p JOIN msm_customer_meters m ON (p.digital_number IS NULL OR p.digital_number=m.digital_number)
        AND (p.site_name IS NULL OR lower(p.site_name)=lower(m.site_name))
        AND m.active AND m.verified_at IS NOT NULL AND m.occupancy_from <= NOW()
      LEFT JOIN msm_portal_preferences e ON m.email=e.email)
      INSERT INTO msm_portal_audit(actor,action,target,detail,site_name)
      SELECT $6,'notice.published',id::text,jsonb_build_object('kind',kind,'meter',digital_number,'site',site_name),$8 FROM published`, [kind, number ?? null, title, message, effectiveAt, actor(request), site ?? null, scope]);
        if (!result.rowCount)
            return reply.code(404).send({ message: 'That meter is no longer active.' });
        return reply.code(201).send({ saved: true });
    });
    route('GET', '/collections', ['payments', 'approver', 'management'], async (request, reply) => {
        const today = (0, meterViews_js_1.lagosDay)(Date.now());
        const input = zod_1.z.object({ from: customerWorkspace_js_1.validDay.optional(), to: customerWorkspace_js_1.validDay.default(today),
            page: zod_1.z.coerce.number().int().min(1).max(10_000_000).default(1),
            mode: zod_1.z.enum(['summary', 'export']).optional() }).safeParse(request.query);
        if (!input.success || input.data.to > today || input.data.to.startsWith('0000-') ||
            (input.data.from && (input.data.from > input.data.to || input.data.from.startsWith('0000-')))) {
            return reply.code(400).send({ message: 'Choose valid collection dates ending today or earlier.' });
        }
        const { from, to, page, mode } = input.data;
        const limit = mode === 'summary' ? 0 : mode === 'export' ? 5000 : 25;
        const ledger = await (0, collections_js_1.readCollections)(pool, request.staffAccess.sites, { from: from ?? null, to,
            page: mode ? 1 : page, limit });
        if (mode === 'export' && ledger.summary.orders > limit) {
            return reply.code(422).send({ message: 'This export exceeds 5,000 orders. Choose a shorter date range.' });
        }
        return ledger;
    });
    route('GET', '/finance', ['payments'], async (request, reply) => {
        if (request.staffAccess.sites !== null)
            return reply.code(403).send({ message: 'Bank reconciliation requires all-site finance access.' });
        const date = customerWorkspace_js_1.validDay.safeParse(request.query.date ?? (0, meterViews_js_1.lagosDay)(Date.now()));
        if (!date.success)
            return reply.code(400).send({ message: 'Select a valid statement date.' });
        return { date: date.data, ...(await (0, finance_js_1.reconcileDay)(pool, date.data)) };
    });
    route('POST', '/finance/import', ['payments'], async (request, reply) => {
        if (request.staffAccess.sites !== null)
            return reply.code(403).send({ message: 'Bank reconciliation requires all-site finance access.' });
        const input = zod_1.z.object({ csv: zod_1.z.string().min(5).max(300_000), debit: zod_1.z.boolean().optional() }).safeParse(request.body);
        const account = await (0, settings_js_1.collectionAccount)(pool, manualAccount);
        if (!input.success || !account)
            return reply.code(400).send({ message: 'Select a collection account CSV with up to 2,000 deposits.' });
        const db = await pool.connect();
        try {
            await db.query('BEGIN');
            const importRows = input.data.debit ? finance_js_1.importBankDebits : finance_js_1.importBankCredits;
            const result = await importRows(db, account, input.data.csv, actor(request));
            await db.query('COMMIT');
            return result;
        }
        catch (error) {
            await db.query('ROLLBACK');
            if (error instanceof financeRecords_js_1.FinanceError || Object.getPrototypeOf(error) === Error.prototype)
                return reply.code(400).send({ message: error.message });
            throw error;
        }
        finally {
            db.release();
        }
    });
    route('POST', '/finance/close', ['payments'], async (request, reply) => {
        if (request.staffAccess.sites !== null)
            return reply.code(403).send({ message: 'Bank reconciliation requires all-site finance access.' });
        const input = zod_1.z.object({ date: customerWorkspace_js_1.validDay, note: customerWorkspace_js_1.note }).safeParse(request.body);
        if (!input.success || (0, meterViews_js_1.dayStart)(input.data.date) >= (0, meterViews_js_1.dayStart)((0, meterViews_js_1.lagosDay)(Date.now()))) {
            return reply.code(400).send({ message: 'Select a completed banking day and enter a closing note.' });
        }
        const result = await (0, finance_js_1.reconcileDay)(pool, input.data.date);
        if (!result.deposits.length && !result.debits.length)
            return reply.code(409).send({ message: 'Import that day’s bank deposits before recording its reconciliation.' });
        const snapshot = { debits: result.debits, deposits: result.deposits, unmatchedOrders: result.unmatchedOrders };
        const saved = await pool.query(`WITH closed AS (INSERT INTO msm_portal_daily_closes(booked_on,actor,note,snapshot)
      VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING booked_on)
      INSERT INTO msm_portal_audit(actor,action,target) SELECT $2,'bank.closed',booked_on::text FROM closed`, [input.data.date, actor(request), input.data.note, snapshot]);
        if (!saved.rowCount)
            return reply.code(409).send({ message: 'The daily close has already been recorded.' });
        return { saved: true };
    });
    route('POST', '/refunds/open', ['payments'], async (request, reply) => {
        const input = orderQuery.extend({ kind: zod_1.z.enum(['bank', 'meter']), reason: customerWorkspace_js_1.note }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Select a bank refund or meter reversal and enter a reason.' });
        const { id, kind, reason } = input.data;
        const access = request.staffAccess;
        const change = await (0, approval_js_1.transact)(pool, async (db) => {
            const order = (await db.query('SELECT * FROM msm_customer_orders WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if (!order || !(0, access_js_1.seesSite)(access, order.site_name) || !order.paid_at ||
                (kind === 'meter' ? order.status !== 'credited' : !['paid', 'credited', 'refund_hold'].includes(order.status)))
                return null;
            const changeKind = kind === 'meter' ? 'meter_reversal' : 'bank_refund';
            const existing = await db.query(`SELECT 1 FROM msm_admin_changes WHERE target=$1 AND kind=$2 AND state IN ('pending','approved')`, [id, changeKind]);
            if (existing.rowCount)
                return null;
            const refund = (await db.query('SELECT * FROM msm_portal_refunds WHERE order_id=$1', [id])).rows[0];
            if (kind === 'bank' ? refund?.bank_returned_at : refund?.reversed_at)
                return null;
            await db.query(`INSERT INTO msm_portal_refunds(order_id,reason,opened_by) VALUES($1,$2,$3)
        ON CONFLICT DO NOTHING`, [id, reason, access.actor]);
            return (0, approval_js_1.openChange)(db, changeKind, id, order.site_name, { amountKobo: order.amount_kobo, reference: order.reference }, reason, access.actor);
        });
        if (!change)
            return reply.code(409).send({ message: 'This order is unavailable for this request or approval already exists.' });
        return { saved: true, change };
    });
    route('POST', '/refunds/record', ['payments'], async (request, reply) => {
        const input = orderQuery.extend({ kind: zod_1.z.enum(['bank', 'meter']), reference: zod_1.z.string().trim().min(1).max(120),
            verified: zod_1.z.literal(true), amountKobo: zod_1.z.number().int().positive().optional() }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter the verified refund or reversal evidence.' });
        const { id, kind, reference, amountKobo } = input.data;
        const order = (await pool.query(`SELECT o.* FROM msm_customer_orders o JOIN msm_portal_refunds r ON o.id=r.order_id
      JOIN msm_admin_changes c ON c.target=o.id::text AND c.state='approved' AND c.kind=$3
      WHERE o.id=$1 AND (($2='meter' AND o.status='credited') OR ($2='bank' AND
        (o.status='refund_hold' OR (o.status='credited' AND r.reversed_at IS NOT NULL))))`, [id, kind, kind === 'bank' ? 'bank_refund' : 'meter_reversal'])).rows[0];
        if (!order || !(0, access_js_1.seesSite)(request.staffAccess, order.site_name))
            return reply.code(409).send({
                message: 'An independent approval is required. For a credited order, confirm the meter reversal before recording the bank refund.'
            });
        const db = await pool.connect();
        try {
            if (kind === 'bank') {
                const ref = finance_js_1.bankReference.safeParse(reference);
                if (!ref.success || amountKobo !== order.amount_kobo)
                    return reply.code(400).send({ message: 'Record the outgoing bank reference and exact amount returned.' });
                await db.query('BEGIN');
                const result = await db.query(`UPDATE msm_portal_refunds SET bank_reference=$2,bank_returned_at=NOW(),bank_recorded_by=$3
          WHERE order_id=$1 AND bank_reference IS NULL`, [id, ref.data, actor(request)]);
                if (!result.rowCount) {
                    await db.query('ROLLBACK');
                    return reply.code(409).send({ message: 'A bank refund was already recorded.' });
                }
            }
            else {
                if (!/^\d{1,30}$/.test(reference) || !vending.transaction || !order.provider_transaction_id) {
                    return reply.code(400).send({ message: 'Enter the SteamaCo reversal transaction ID.' });
                }
                const entry = await vending.transaction(order.provider_customer_id, reference).catch(() => null);
                const value = zod_1.z.object({ id: zod_1.z.union([zod_1.z.string(), zod_1.z.number()]), category: zod_1.z.literal('REV'),
                    reverses: zod_1.z.union([zod_1.z.string(), zod_1.z.number()]), amount: zod_1.z.union([zod_1.z.string(), zod_1.z.number()]),
                    timestamp: zod_1.z.string().refine(raw => Number.isFinite(Date.parse(raw))) }).safeParse(entry);
                if (!value.success || String(value.data.id) !== reference || String(value.data.reverses) !== order.provider_transaction_id ||
                    Math.round(Number(value.data.amount) * 100) !== -order.amount_kobo) {
                    return reply.code(409).send({ message: 'SteamaCo did not confirm a reversal linked to this purchase for the credited amount.' });
                }
                await db.query('BEGIN');
                const result = await db.query(`UPDATE msm_portal_refunds SET reversal_id=$2,reversed_at=$3,reversal_recorded_by=$4
          WHERE order_id=$1 AND reversal_id IS NULL`, [id, reference, value.data.timestamp, actor(request)]);
                if (!result.rowCount) {
                    await db.query('ROLLBACK');
                    return reply.code(409).send({ message: 'A meter reversal was already recorded.' });
                }
            }
            await (0, settings_js_1.audit)(db, actor(request), 'refund.' + kind, id, { reference, amountKobo: order.amount_kobo }, order.site_name);
            const title = kind === 'bank' ? 'Bank refund recorded' : 'Meter credit reversal confirmed';
            await (0, notifications_js_1.notify)(db, order.email, 'refund/' + kind + '/' + id, title, title + ' for order ' + order.reference + '.', '/?order=' + id);
            await db.query('COMMIT');
            return { saved: true };
        }
        catch (error) {
            await db.query('ROLLBACK');
            if (error.code === '23505')
                return reply.code(409).send({ message: 'This refund or reversal reference was already used.' });
            throw error;
        }
        finally {
            db.release();
        }
    });
    route('GET', '/alerts', ['payments', 'approver', 'support', 'operator', 'admin'], async (request) => {
        const access = (0, access_js_1.staffView)(request.staffAccess);
        const orderAlerts = access.finance ? (await pool.query(`SELECT id::text AS target,'order' AS kind,reference AS label,
      CASE WHEN status='credit_review' THEN 'Credit needs reconciliation'
        WHEN paid_at IS NOT NULL THEN 'Paid order awaiting credit' ELSE 'Duplicate reported transfer reference' END AS reason
      FROM msm_customer_orders o WHERE ($1::text[] IS NULL OR lower(o.site_name)=ANY($1)) AND (status='credit_review' OR (paid_at<NOW()-INTERVAL '15 minutes' AND status IN ('paid','posting'))
        OR (status='payment_reported' AND EXISTS (SELECT 1 FROM msm_customer_orders other WHERE other.id<>o.id
          AND other.transfer_reference=o.transfer_reference AND other.status IN ('payment_reported','paid','posting','credited','credit_review')
          AND ($1::text[] IS NULL OR lower(other.site_name)=ANY($1)))))
      ORDER BY created_at DESC LIMIT 100`, [access.sites])).rows : [];
        const customerAlerts = (access.support || access.buildings) ? (await pool.query(`SELECT digital_number AS target,'meter' AS kind,
      digital_number AS label,'Meter readings delayed' AS reason FROM msm_customer_meters WHERE active AND readings_delayed AND ($1::text[] IS NULL OR lower(site_name)=ANY($1))
      UNION ALL SELECT COALESCE(substring(href from 'order=([a-f0-9-]+)'),''),'delivery',email,
        'Notification ' || replace(delivery_status,'_',' ') FROM msm_portal_notifications
      WHERE $2::boolean AND delivery_status IN ('bounced','complained','suppressed','failed','send_failed','delivery_delayed')
      AND ($1::text[] IS NULL OR (EXISTS(SELECT 1 FROM msm_customer_meters m WHERE m.email=msm_portal_notifications.email
        AND lower(m.site_name)=ANY($1)) AND NOT EXISTS(SELECT 1 FROM msm_customer_meters m WHERE m.email=msm_portal_notifications.email
        AND (m.site_name IS NULL OR NOT lower(m.site_name)=ANY($1))))) LIMIT 100`, [access.sites, access.support])).rows : [];
        return { alerts: [...orderAlerts, ...customerAlerts] };
    });
}
