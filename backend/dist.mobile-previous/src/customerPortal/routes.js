"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerCustomerPortal = registerCustomerPortal;
const routes_js_1 = require("../administration/routes.js");
const access_js_1 = require("../administration/access.js");
const settings_js_1 = require("../administration/settings.js");
const approval_js_1 = require("../administration/approval.js");
const node_crypto_1 = require("node:crypto");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const customerWorkspace_js_1 = require("./customerWorkspace.js");
const finance_js_1 = require("./finance.js");
const notifications_js_1 = require("./notifications.js");
const permissions_js_1 = require("./permissions.js");
const staffWorkspace_js_1 = require("./staffWorkspace.js");
const integrations_js_1 = require("./integrations.js");
const orders_js_1 = require("./orders.js");
const customerPath = '/api/v1/customer-portal';
const opsPath = '/api/v1/ops/customer-portal';
const audience = 'msm-customer-portal';
const emailAddress = zod_1.z.string().trim().toLowerCase().max(254).pipe(zod_1.z.email());
const number = zod_1.z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{3,31}$/);
const enroll = zod_1.z.object({ email: emailAddress, digitalNumber: number, meterNumber: number, moveIn: zod_1.z.iso.date().optional() });
const requestCode = zod_1.z.object({ email: emailAddress, digitalNumber: zod_1.z.union([number, zod_1.z.literal('')]).default('') });
const checkCode = requestCode.extend({ code: zod_1.z.string().regex(/^\d{6}$/) });
const addMeter = zod_1.z.object({ digitalNumber: number });
const reportTransfer = zod_1.z.object({
    payerName: zod_1.z.string().trim().min(2).max(120),
    reference: finance_js_1.bankReference
});
const confirmTransfer = zod_1.z.object({
    amountKobo: zod_1.z.number().int().positive().max(2147483647),
    reference: finance_js_1.bankReference,
    bankReceiptVerified: zod_1.z.literal(true)
});
const newOrder = zod_1.z.object({
    id: zod_1.z.uuid(), digitalNumber: number, amountKobo: zod_1.z.number().int().positive().max(2147483647),
    tariffKobo: zod_1.z.number().int().positive()
});
async function registerCustomerPortal(app, { pool, jwtSecret, mailer, gateway, manualAccount = null, vending, notificationEmail = null, publicOrigin = null, adminUser = 'admin', staffOrigin, sender = null, verifySender, inventory }) {
    const staff = [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'payments')];
    const operators = [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'operator', 'admin')];
    const notifications = new notifications_js_1.PortalNotifications(pool, vending, notificationEmail, publicOrigin);
    let noticeWork;
    let noticeTimer;
    async function paymentOptions() {
        const [policy, bank] = await Promise.all([(0, settings_js_1.purchasePolicy)(pool), (0, settings_js_1.collectionAccount)(pool, manualAccount)]);
        const checkoutGateway = policy.gatewayEnabled ? gateway : null;
        return { policy, bank: policy.manualEnabled ? bank : null, checkoutGateway };
    }
    const queue = new orders_js_1.CustomerVendingQueue(pool, gateway, vending);
    let work = null;
    let timer;
    const processOrders = () => {
        if (work)
            return;
        work = queue.process().then((failureCount) => {
            if (failureCount)
                app.log.warn({ failureCount }, 'Customer purchases scheduled for another verification');
        }).catch(() => app.log.error('Customer purchase queue unavailable')).finally(() => { work = null; });
    };
    app.addHook('onReady', async () => {
        timer = setInterval(processOrders, 5_000);
        timer.unref();
        noticeTimer = setInterval(() => {
            if (noticeWork)
                return;
            noticeWork = Promise.allSettled([notifications.deliver(), notifications.checkMeters()]).then(results => {
                if (results.some(result => result.status === 'rejected'))
                    app.log.warn('Customer notification check will retry');
            }).finally(() => { noticeWork = undefined; });
        }, 60_000);
        noticeTimer.unref();
    });
    app.addHook('preClose', async () => {
        clearInterval(timer);
        clearInterval(noticeTimer);
        await Promise.allSettled([work, noticeWork]);
    });
    const digest = (email, digitalNumber, code) => (0, node_crypto_1.createHmac)('sha256', jwtSecret).update(JSON.stringify([audience, email, digitalNumber, code])).digest('hex');
    async function subject(request) {
        const authorization = request.headers.authorization;
        if (!authorization?.startsWith('Bearer '))
            return null;
        let claims;
        try {
            claims = jsonwebtoken_1.default.verify(authorization.slice(7), jwtSecret, { algorithms: ['HS256'], audience });
        }
        catch {
            return null;
        }
        if (typeof claims === 'string' || typeof claims.sub !== 'string')
            return null;
        const state = (await pool.query('SELECT suspended,session_version FROM msm_admin_customer_access WHERE email=$1', [claims.sub])).rows[0];
        return state?.suspended || state?.session_version !== claims.sessionVersion ? null : claims.sub;
    }
    (0, customerWorkspace_js_1.registerCustomerWorkspace)(app, pool, vending, customerPath, subject);
    (0, staffWorkspace_js_1.registerStaffWorkspace)(app, pool, opsPath, jwtSecret, manualAccount, vending);
    (0, routes_js_1.registerAdministration)(app, { pool, ownerName: adminUser, manualAccount, sender, verifySender, inventory,
        staffMail: notificationEmail, staffOrigin, gateway: !!gateway, email: !!mailer, wake: processOrders });
    app.get(`${customerPath}/availability`, async () => {
        const { checkoutGateway, bank } = await paymentOptions();
        return { emailEnabled: !!mailer, paymentsEnabled: !!checkoutGateway,
            paymentMethod: checkoutGateway ? 'paystack' : 'manual_transfer', purchasesAvailable: !!(checkoutGateway || bank) };
    });
    app.get(`${customerPath}/branding`, async () => {
        const brand = await (0, settings_js_1.activeBrand)(pool);
        return { name: brand.name, customLogo: !!brand.logo };
    });
    app.get(`${customerPath}/logo`, async (_request, reply) => {
        const brand = await (0, settings_js_1.activeBrand)(pool);
        if (!brand.logo)
            return reply.code(404).send();
        return reply.type('image/png').header('X-Content-Type-Options', 'nosniff').header('Cache-Control', 'public, max-age=60').send(Buffer.from(brand.logo, 'base64'));
    });
    app.post(`${customerPath}/email/request`, { onRequest: app.rateLimitGuard('auth_login') }, async (request, reply) => {
        const input = requestCode.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a valid email and issued meter number.' });
        if (!mailer)
            return reply.code(503).send({ message: 'Email verification is currently unavailable.' });
        const { email, digitalNumber } = input.data;
        const assigned = await pool.query(`SELECT 1 FROM msm_customer_meters WHERE email=$1 AND NOT EXISTS(SELECT 1 FROM msm_admin_customer_access WHERE email=$1 AND suspended) AND
      (($2 <> '' AND active AND occupancy_from<=NOW() AND digital_number=$2) OR ($2='' AND verified_at IS NOT NULL)) LIMIT 1`, [email, digitalNumber]);
        if (!assigned.rowCount)
            return { sent: true };
        const code = String((0, node_crypto_1.randomInt)(0, 1_000_000)).padStart(6, '0');
        const hash = digest(email, digitalNumber, code);
        const saved = await pool.query(`INSERT INTO msm_customer_email_codes (email,digital_number,digest) VALUES ($1,$2,$3)
      ON CONFLICT(email) DO UPDATE SET digital_number=EXCLUDED.digital_number, digest=EXCLUDED.digest,
        sent_at=NOW(), attempts=0, used_at=NULL
      WHERE msm_customer_email_codes.sent_at <= NOW() - INTERVAL '1 minute'`, [email, digitalNumber, hash]);
        if (saved.rowCount) {
            try {
                await mailer(email, code);
                request.log.info('Customer verification email accepted by Resend');
            }
            catch (error) {
                const details = error instanceof integrations_js_1.CustomerEmailDeliveryError
                    ? { status: error.status, reason: error.reason }
                    : { reason: 'email_service_unreachable' };
                request.log.warn(details, 'Customer verification email delivery failed');
            }
        }
        return { sent: true };
    });
    app.post(`${customerPath}/email/verify`, { onRequest: app.rateLimitGuard('auth_login') }, async (request, reply) => {
        const body = checkCode.safeParse(request.body);
        if (!body.success)
            return reply.code(400).send({ message: 'Enter the six-digit verification code.' });
        const { email, digitalNumber, code } = body.data;
        const codeResult = await pool.query(`WITH checked AS (
      UPDATE msm_customer_email_codes SET attempts=attempts+1, used_at=CASE WHEN digest=$3 THEN NOW() ELSE NULL END
      WHERE email=$1 AND digital_number=$2 AND used_at IS NULL AND attempts<5 AND sent_at>NOW()-INTERVAL '10 minutes'
        AND NOT EXISTS(SELECT 1 FROM msm_admin_customer_access WHERE email=$1 AND suspended)
        AND EXISTS (SELECT 1 FROM msm_customer_meters WHERE email=$1
          AND (($2<>'' AND active AND occupancy_from<=NOW() AND digital_number=$2) OR ($2='' AND verified_at IS NOT NULL)))
      RETURNING used_at IS NOT NULL AS accepted
    ), registered AS (
      UPDATE msm_customer_meters SET verified_at=COALESCE(verified_at,NOW())
      WHERE digital_number=$2 AND email=$1 AND active AND EXISTS(SELECT 1 FROM checked WHERE accepted)
    ) SELECT accepted,(SELECT session_version FROM msm_admin_customer_access WHERE email=$1) AS session_version FROM checked`, [email, digitalNumber, digest(email, digitalNumber, code)]);
        if (!codeResult.rows[0]?.accepted) {
            return reply.code(401).send({ message: 'This code is invalid or expired. Request a new code to try again.' });
        }
        const expiresIn = 60 * 60 * 6;
        return { token: jsonwebtoken_1.default.sign(codeResult.rows[0].session_version ? { sessionVersion: codeResult.rows[0].session_version } : {}, jwtSecret, { subject: email, audience, algorithm: 'HS256', expiresIn }), expiresIn };
    });
    app.get(`${customerPath}/account`, { onRequest: app.rateLimitGuard('reads') }, async (request, reply) => {
        const email = await subject(request);
        if (!email)
            return reply.code(401).send({ message: 'Sign in to view your meters.' });
        const result = await pool.query(`SELECT * FROM msm_customer_meters
      WHERE email=$1 AND occupancy_from<=NOW() AND verified_at IS NOT NULL ORDER BY active DESC,digital_number`, [email]);
        if (!result.rowCount)
            return reply.code(401).send({ message: 'Register an active meter to continue.' });
        const orders = await pool.query(`SELECT * FROM msm_customer_orders
      WHERE email=$1 ORDER BY created_at DESC LIMIT 25`, [email]);
        const { checkoutGateway, bank } = await paymentOptions();
        return { email, paymentMethod: checkoutGateway ? 'paystack' : 'manual_transfer', paymentsEnabled: !!checkoutGateway,
            purchasesAvailable: !!(checkoutGateway || bank), meters: result.rows.map((meter) => ({
                digitalNumber: meter.digital_number, customerName: (0, orders_js_1.customerFacingText)(meter.customer_name), active: meter.active,
                meterEnding: meter.meter_number.slice(-4), lowBalanceKobo: meter.low_balance_kobo,
                occupancyFrom: meter.occupancy_from, occupancyTo: meter.occupancy_to
            })), orders: orders.rows.map(orders_js_1.customerOrderView) };
    });
    app.post(`${customerPath}/meters`, { onRequest: app.rateLimitGuard('purchases_initiate') }, async (request, reply) => {
        const email = await subject(request);
        if (!email)
            return reply.code(401).send({ message: 'Sign in to add a meter.' });
        const input = addMeter.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a valid issued meter number.' });
        const { digitalNumber } = input.data;
        const result = await pool.query(`UPDATE msm_customer_meters
      SET verified_at=COALESCE(verified_at,NOW())
      WHERE digital_number=$1 AND email=$2 AND active AND occupancy_from<=NOW()
        AND EXISTS (SELECT 1 FROM msm_customer_meters WHERE email=$2 AND active AND verified_at IS NOT NULL)`, [digitalNumber, email]);
        if (!result.rowCount)
            return reply.code(404).send({ message: 'We could not find an issued meter for this number on your account.' });
        return { digitalNumber };
    });
    app.get(`${customerPath}/meters/:number`, { onRequest: app.rateLimitGuard('reads') }, async (request, reply) => {
        const email = await subject(request);
        if (!email)
            return reply.code(401).send({ message: 'Sign in to view your meters.' });
        const meter = (await pool.query(`SELECT * FROM msm_customer_meters
      WHERE digital_number=$1 AND email=$2 AND active AND occupancy_from<=NOW() AND verified_at IS NOT NULL`, [request.params.number, email])).rows[0];
        if (!meter)
            return reply.code(404).send({ message: 'This meter is unavailable for your account.' });
        const account = await vending.account(meter.provider_customer_id);
        const tariffKobo = (0, orders_js_1.rateFor)(account, meter);
        const scheduled = await (0, settings_js_1.agreedTariff)(pool, meter.site_name);
        if (!tariffKobo || (scheduled && scheduled.tariffKobo !== tariffKobo))
            return reply.code(409).send({ message: 'This meter is currently unavailable for top-ups. Contact MicroAccess if the issue persists.' });
        return { digitalNumber: meter.digital_number, customerName: (0, orders_js_1.customerFacingText)(account.displayName), tariffKobo };
    });
    app.get(`${customerPath}/orders/:id`, { onRequest: app.rateLimitGuard('reads') }, async (request, reply) => {
        const email = await subject(request);
        if (!email)
            return reply.code(401).send({ message: 'Sign in to view your purchase.' });
        const { id } = request.params;
        if (!zod_1.z.uuid().safeParse(id).success)
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        const order = (await pool.query('SELECT * FROM msm_customer_orders WHERE id=$1 AND email=$2', [request.params.id, email])).rows[0];
        if (!order)
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        const refund = (await pool.query(`SELECT bank_returned_at,reversed_at FROM msm_portal_refunds WHERE order_id=$1`, [id])).rows[0];
        return { ...(0, orders_js_1.customerOrderView)(order), refund: refund ?? null, transferCorrection: order.status === 'payment_review' && order.review_reason === 'correction', bankAccount: order.payment_method === 'manual_transfer'
                ? order.transfer_account ?? await (0, settings_js_1.collectionAccount)(pool, manualAccount)
                : null };
    });
    app.post(`${customerPath}/orders`, { onRequest: app.rateLimitGuard('purchases_initiate') }, async (request, reply) => {
        const email = await subject(request);
        if (!email)
            return reply.code(401).send({ message: 'Sign in to start a purchase.' });
        const input = newOrder.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a valid purchase amount.' });
        const { digitalNumber, id, amountKobo, tariffKobo } = input.data;
        const existing = (await pool.query(`SELECT * FROM msm_customer_orders WHERE id=$1 AND email=$2`, [id, email])).rows[0];
        if (existing) {
            if (existing.amount_kobo !== amountKobo || existing.digital_number !== digitalNumber) {
                return reply.code(409).send({ message: 'Refresh the checkout before changing this order.' });
            }
            return (0, orders_js_1.customerOrderView)(existing);
        }
        const meter = (await pool.query(`SELECT * FROM msm_customer_meters
      WHERE digital_number=$1 AND email=$2 AND active AND occupancy_from<=NOW() AND verified_at IS NOT NULL`, [digitalNumber, email])).rows[0];
        if (!meter)
            return reply.code(404).send({ message: 'This meter is unavailable for your account.' });
        const account = await vending.account(meter.provider_customer_id);
        const liveRate = (0, orders_js_1.rateFor)(account, meter);
        const scheduled = await (0, settings_js_1.agreedTariff)(pool, meter.site_name);
        if (!liveRate || liveRate !== tariffKobo || (scheduled && scheduled.tariffKobo !== liveRate)) {
            return reply.code(409).send({ message: 'Refresh the meter to confirm its current eligibility and tariff.' });
        }
        const { policy, bank, checkoutGateway } = await paymentOptions();
        if (!checkoutGateway && !bank)
            return reply.code(503).send({ message: 'Electricity credit checkout is currently unavailable.' });
        if (amountKobo < policy.minimumKobo || amountKobo > policy.maximumKobo)
            return reply.code(400).send({
                message: `Enter an amount from ₦${(policy.minimumKobo / 100).toLocaleString('en-NG')} to ₦${(policy.maximumKobo / 100).toLocaleString('en-NG')}.`
            });
        const paymentMethod = checkoutGateway ? 'paystack' : 'manual_transfer';
        const reference = `MSM-PAY-${id}`;
        const saved = await pool.query(`INSERT INTO msm_customer_orders
      (id, reference, digital_number, provider_customer_id, meter_number, customer_name, email, amount_kobo, tariff_kobo,
        payment_method, transfer_account, site_name, check_at)
      SELECT $1,$2,digital_number,provider_customer_id,meter_number,$3,email,$4,$5,$10,$11,site_name,
        CASE WHEN $10='manual_transfer' THEN 'infinity'::timestamptz ELSE NOW()+INTERVAL '3 minutes' END
      FROM msm_customer_meters
      WHERE digital_number=$6 AND email=$7 AND active AND occupancy_from<=NOW() AND verified_at IS NOT NULL
        AND provider_customer_id=$8 AND meter_number=$9 FOR SHARE ON CONFLICT (id) DO NOTHING RETURNING *`, [id, reference, account.displayName, amountKobo, tariffKobo, digitalNumber, email, meter.provider_customer_id,
            meter.meter_number, paymentMethod, checkoutGateway ? null : bank]);
        const created = saved.rows[0];
        if (!created)
            return reply.code(409).send({ message: 'This checkout changed. Refresh to continue.' });
        if (!checkoutGateway)
            return reply.code(201).send((0, orders_js_1.customerOrderView)(created));
        let payUrl;
        try {
            payUrl = await checkoutGateway.initialize({ email, amount: amountKobo, reference });
        }
        catch {
            await pool.query(`UPDATE msm_customer_orders SET status='payment_closed', check_at='infinity'
        WHERE id=$1 AND status='awaiting_payment'`, [id]);
            return reply.code(502).send({ message: 'Paystack could not open payment. Start again from checkout.' });
        }
        const order = (await pool.query('UPDATE msm_customer_orders SET pay_url=$2 WHERE id=$1 RETURNING *', [id, payUrl])).rows[0];
        return reply.code(201).send((0, orders_js_1.customerOrderView)(order));
    });
    app.post(`${customerPath}/orders/:id/report-payment`, { onRequest: app.rateLimitGuard('purchases_initiate') }, async (request, reply) => {
        const email = await subject(request);
        if (!email)
            return reply.code(401).send({ message: 'Sign in to report your transfer.' });
        const { id } = request.params;
        if (!zod_1.z.uuid().safeParse(id).success)
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        const input = reportTransfer.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter the sender’s name and the bank transfer reference.' });
        const { payerName, reference } = input.data;
        const report = await pool.query(`UPDATE msm_customer_orders
        SET status='payment_reported', payment_reported_at=NOW(), transfer_reference=$3, transfer_payer=$4,
          review_reason=NULL, customer_instruction=NULL,
          transfer_account=COALESCE(transfer_account,$5::jsonb)
        WHERE id=$1 AND email=$2 AND payment_method='manual_transfer'
          AND (status='awaiting_payment' OR (status='payment_review' AND review_reason='correction'))
          AND EXISTS(SELECT 1 FROM msm_customer_meters m WHERE m.digital_number=msm_customer_orders.digital_number
            AND m.active AND m.email=$2 FOR SHARE)
          AND COALESCE(transfer_account,$5::jsonb) IS NOT NULL RETURNING *`, [id, email, reference, payerName, await (0, settings_js_1.collectionAccount)(pool, manualAccount)]);
        if (report.rows[0])
            return (0, orders_js_1.customerOrderView)(report.rows[0]);
        const existing = (await pool.query(`SELECT * FROM msm_customer_orders
        WHERE id=$1 AND email=$2 AND payment_method='manual_transfer'`, [id, email])).rows[0];
        if (!existing)
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        if (existing.payment_reported_at && existing.transfer_reference === reference && existing.transfer_payer === payerName) {
            return (0, orders_js_1.customerOrderView)(existing);
        }
        return reply.code(409).send({ message: 'This purchase cannot accept new transfer details.' });
    });
    app.post(`${opsPath}/meters`, { onRequest: [...operators, app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const input = enroll.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter the issued number, physical meter number, and customer email.' });
        const { digitalNumber, meterNumber, email, moveIn } = input.data;
        const linked = await vending.meter(meterNumber);
        if (!linked)
            return reply.code(409).send({ message: 'SteamaCo could not verify a credit-enabled customer for this meter.' });
        if (!(0, access_js_1.seesSite)(request.staffAccess, linked.siteName))
            return reply.code(404).send({ message: 'Meter unavailable.' });
        const created = await pool.query(`WITH issued AS (INSERT INTO msm_customer_meters
      (digital_number,meter_number,email,provider_customer_id,customer_name,issued_by,occupancy_from,site_name)
      SELECT $1,$2,$3,$4,$5,$6,COALESCE(($7::date::timestamp AT TIME ZONE 'Africa/Lagos'),NOW()),$8
      WHERE NOT EXISTS (SELECT 1 FROM msm_customer_meters WHERE meter_number=$2 AND occupancy_to >
        COALESCE(($7::date::timestamp AT TIME ZONE 'Africa/Lagos'),NOW()))
      ON CONFLICT DO NOTHING RETURNING digital_number)
      INSERT INTO msm_portal_audit(actor,action,target,site_name) SELECT $6,'meter.issued',digital_number,$8 FROM issued`, [digitalNumber, meterNumber, email, linked.customerId, linked.customerName, request.staffAccess.actor, moveIn ?? null, linked.siteName || null]);
        if (!created.rowCount)
            return reply.code(409).send({ message: 'This issued number, meter, or account already has an assignment.' });
        return reply.code(201).send({ digitalNumber });
    });
    app.get(`${opsPath}/register`, { onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'payments', 'approver', 'operator', 'admin'), app.rateLimitGuard('reads')] }, async (request, reply) => {
        const checked = zod_1.z.object({ status: zod_1.z.enum(['awaiting_payment', 'payment_reported', 'payment_closed', 'payment_review',
                'paid', 'posting', 'credit_review', 'credited', 'refund_hold']).optional(), queue: zod_1.z.enum(['true', 'false']).optional(),
            id: zod_1.z.uuid().optional() }).safeParse(request.query);
        if (!checked.success)
            return reply.code(400).send({ message: 'Select a valid purchase status or order.' });
        const filters = checked.data;
        const access = (0, access_js_1.staffView)(request.staffAccess);
        const [orders, meters, totals] = await Promise.all([
            pool.query(`SELECT o.*, EXISTS (SELECT 1 FROM msm_admin_changes c
        WHERE c.kind='transfer' AND c.target=o.id::text AND c.state='pending') AS pending_approval
        FROM msm_customer_orders o WHERE $5::boolean AND ($4::text[] IS NULL OR lower(o.site_name)=ANY($4))
        AND ($1::text IS NULL OR status=$1)
        AND ($2::uuid IS NULL OR id=$2) AND (NOT $3::boolean OR status IN ('payment_reported','payment_review','paid','posting','credit_review','refund_hold'))
        ORDER BY CASE WHEN $3::boolean THEN COALESCE(payment_reported_at,paid_at,created_at) END ASC,created_at DESC LIMIT 200`, [filters.status ?? null, filters.id ?? null, filters.queue === 'true', access.sites, access.finance]),
            pool.query(`SELECT * FROM msm_customer_meters WHERE $1::boolean AND
        ($2::text[] IS NULL OR lower(site_name)=ANY($2)) ORDER BY issued_at DESC LIMIT 200`, [access.buildings, access.sites]),
            pool.query(`
        SELECT COALESCE(SUM(amount_kobo) FILTER (WHERE paid_at >= date_trunc('day', NOW(), 'Africa/Lagos')),0) AS paid_kobo,
          COALESCE(SUM(amount_kobo) FILTER (WHERE credited_at >= date_trunc('day', NOW(), 'Africa/Lagos')),0) AS credited_kobo,
          COUNT(*) FILTER (WHERE status IN ('paid','posting','credit_review')) AS waiting
        FROM msm_customer_orders WHERE $1::boolean AND ($2::text[] IS NULL OR lower(site_name)=ANY($2))`, [access.finance, access.sites])
        ]);
        const today = totals.rows[0];
        return {
            paymentsEnabled: !!gateway, emailEnabled: !!mailer,
            paidTodayKobo: Number(today.paid_kobo), creditedTodayKobo: Number(today.credited_kobo), waitingForCredit: Number(today.waiting),
            purchases: orders.rows.map((order) => ({
                ...(0, orders_js_1.orderView)(order), meterNumber: order.meter_number, email: order.email, paystackId: order.paystack_id,
                payerName: order.transfer_payer, transferAccount: order.transfer_account, verifiedBy: order.payment_verified_by,
                pendingApproval: order.pending_approval, reviewReason: order.review_reason, instruction: order.customer_instruction
            })),
            meters: meters.rows.map((meter) => ({
                digitalNumber: meter.digital_number, meterNumber: meter.meter_number, email: meter.email,
                customerName: meter.customer_name, verifiedAt: meter.verified_at, active: meter.active,
                occupancyFrom: meter.occupancy_from, occupancyTo: meter.occupancy_to
            }))
        };
    });
    app.post(`${opsPath}/orders/:id/approve-transfer`, { onRequest: [...staff, app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        const { id } = request.params;
        if (!zod_1.z.uuid().safeParse(id).success)
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        const input = confirmTransfer.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter the amount and reference from the bank statement, and confirm you verified the transfer.' });
        const { amountKobo, reference } = input.data;
        try {
            const access = request.staffAccess;
            const result = await (0, approval_js_1.transact)(pool, async (db) => {
                const order = (await db.query('SELECT * FROM msm_customer_orders WHERE id=$1 FOR UPDATE', [id])).rows[0];
                if (!order || !(0, access_js_1.seesSite)(access, order.site_name))
                    return 'missing';
                if (order.payment_method !== 'manual_transfer' || order.amount_kobo !== amountKobo || order.transfer_reference !== reference)
                    return 'invalid';
                if (order.paid_at)
                    return 'already';
                if (order.status !== 'payment_reported')
                    return 'invalid';
                const prior = (await db.query(`SELECT state FROM msm_admin_changes WHERE kind='transfer'
            AND target=$1 AND payload->>'reference'=$2 AND (payload->>'reportedAt')::timestamptz=$3::timestamptz
            ORDER BY requested_at DESC LIMIT 1`, [id, reference, order.payment_reported_at])).rows[0];
                if (prior?.state === 'pending')
                    return 'pending';
                if (prior?.state === 'rejected')
                    return 'rejected';
                const policy = await (0, settings_js_1.purchasePolicy)(db);
                if (amountKobo > policy.secondApprovalKobo) {
                    await (0, approval_js_1.openChange)(db, 'transfer', id, order.site_name, { amountKobo, reference, reportedAt: order.payment_reported_at }, 'Bank statement amount and transfer reference verified.', access.actor);
                    return 'pending';
                }
                return await (0, approval_js_1.markTransferPaid)(db, id, amountKobo, reference, access.actor, access.actor, order.site_name) ? 'paid' : 'invalid';
            });
            if (result === 'missing')
                return reply.code(404).send({ message: 'Purchase unavailable.' });
            if (result === 'invalid')
                return reply.code(409).send({ message: 'This order is no longer awaiting confirmation, or the bank details do not match the reported transfer.' });
            if (result === 'rejected')
                return reply.code(409).send({ message: 'The approval was rejected. Request corrected payment details or close the report.' });
            if (result === 'paid')
                processOrders();
            return reply.code(202).send({ approved: result !== 'pending', pendingApproval: result === 'pending' });
        }
        catch (error) {
            if ((0, approval_js_1.uniqueViolation)(error))
                return reply.code(409).send({ message: 'This bank transfer reference has already been used to confirm a purchase.' });
            throw error;
        }
    });
    app.post(`${opsPath}/orders/:id/check`, { onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'payments', 'approver'), app.rateLimitGuard('management_ops')] }, async (request, reply) => {
        if (!zod_1.z.uuid().safeParse(request.params.id).success)
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        const order = (await pool.query('SELECT site_name FROM msm_customer_orders WHERE id=$1', [request.params.id])).rows[0];
        if (!order || !(0, access_js_1.seesSite)(request.staffAccess, order.site_name))
            return reply.code(404).send({ message: 'Purchase unavailable.' });
        await queue.recheck(request.params.id);
        processOrders();
        return reply.code(202).send({ scheduled: true });
    });
    app.register(async (webhook) => {
        webhook.removeContentTypeParser('application/json');
        webhook.addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit: 128_000 }, (_request, body, done) => done(null, body));
        webhook.post(`${customerPath}/paystack/webhook`, async (request, reply) => {
            if (!gateway)
                return reply.code(503).send();
            const signature = request.headers['paystack-signature'];
            const legacy = request.headers['x-paystack-signature'];
            if (!Buffer.isBuffer(request.body) || Array.isArray(signature) || Array.isArray(legacy) ||
                !gateway.authentic(request.body, signature, legacy))
                return reply.code(401).send();
            let raw;
            try {
                raw = JSON.parse(request.body.toString('utf8'));
            }
            catch {
                return reply.code(400).send();
            }
            const event = zod_1.z.object({ event: zod_1.z.string(), data: zod_1.z.object({ reference: zod_1.z.string() }).optional() }).safeParse(raw);
            const reference = event.success && event.data.event === 'charge.success' ? event.data.data?.reference : null;
            if (reference && orders_js_1.orderReference.test(reference))
                await queue.wake(reference);
            return reply.code(200).send();
        });
    });
}
