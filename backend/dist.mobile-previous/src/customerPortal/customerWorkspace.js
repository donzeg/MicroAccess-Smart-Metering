"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.note = exports.digitalNumber = exports.validDay = void 0;
exports.download = download;
exports.caseThread = caseThread;
exports.caseFile = caseFile;
exports.sendCaseFile = sendCaseFile;
exports.registerCustomerWorkspace = registerCustomerWorkspace;
const settings_js_1 = require("../administration/settings.js");
const zod_1 = require("zod");
const customerPdf_js_1 = require("./customerPdf.js");
const meterViews_js_1 = require("./meterViews.js");
const orders_js_1 = require("./orders.js");
exports.validDay = zod_1.z.iso.date();
exports.digitalNumber = zod_1.z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{3,31}$/);
exports.note = zod_1.z.string().trim().min(3).max(2000);
const attachment = zod_1.z.object({
    type: zod_1.z.enum(['application/pdf', 'image/jpeg', 'image/png']),
    data: zod_1.z.string().min(8).max(700_000).regex(/^[A-Za-z0-9+/]+={0,2}$/)
}).transform(({ type, data }, ctx) => {
    const file = Buffer.from(data, 'base64');
    const valid = type === 'application/pdf' ? file.subarray(0, 5).toString() === '%PDF-'
        : type === 'image/jpeg' ? file.subarray(0, 3).toString('hex') === 'ffd8ff'
            : file.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
    if (!valid || file.length > 480 * 1024) {
        ctx.addIssue({ code: 'custom', message: 'Use a PDF, JPEG or PNG no larger than 480 KB.' });
        return zod_1.z.NEVER;
    }
    return { type, file };
});
const message = zod_1.z.object({ message: exports.note, attachment: attachment.optional() });
const newCase = message.extend({
    digitalNumber: exports.digitalNumber, orderId: zod_1.z.uuid().optional(), subject: zod_1.z.string().trim().min(3).max(120)
});
const dates = zod_1.z.object({ from: exports.validDay.optional(), to: exports.validDay.optional() });
const openPurchaseStates = ['awaiting_payment', 'payment_reported', 'payment_review', 'paid', 'posting', 'credit_review'];
const purchaseStates = [...openPurchaseStates, 'payment_closed', 'credited', 'refund_hold'];
const purchaseQuery = dates.extend({
    meter: exports.digitalNumber.optional(),
    status: zod_1.z.enum([...purchaseStates, 'confirmed']).optional(),
    reference: zod_1.z.string().trim().max(120).optional(),
    page: zod_1.z.coerce.number().int().min(1).max(100_000).default(1)
});
const purchasesPerPage = 20;
const reportQuery = dates.extend({
    group: zod_1.z.enum(['day', 'week', 'month']).default('day'),
    report: zod_1.z.enum(['statement', 'usage']).default('statement'),
    download: zod_1.z.enum(['pdf', 'csv']).optional(),
    display: zod_1.z.enum(['inline', 'attachment']).default('attachment')
});
const receiptQuery = zod_1.z.object({ display: zod_1.z.enum(['inline', 'attachment']).default('attachment') });
const activityDescriptions = {
    PAY: 'Top-up', UCH: 'Usage charge', REV: 'Credit reversal', DWN: 'Down-payment charge',
    LN: 'Loan repayment', SUB: 'Subscription charge', LIM: 'Usage-limit top-up',
    LIC: 'Usage-limit cancellation', CON: 'Connection fee', COF: 'Connection fee paid',
    UCU: 'Credit adjustment', FPA: 'Power credit', NBA: 'Balance adjustment'
};
const grouping = { day: 'Daily', week: 'Weekly', month: 'Monthly' };
function reportPeriod(input) {
    const end = input.to ? (0, meterViews_js_1.dayStart)(input.to) + meterViews_js_1.dayMs : Date.now() + 1;
    const start = input.from ? (0, meterViews_js_1.dayStart)(input.from) : (0, meterViews_js_1.dayStart)((0, meterViews_js_1.lagosDay)(end - 30 * meterViews_js_1.dayMs));
    if (start >= end || end - start > 367 * meterViews_js_1.dayMs)
        return null;
    return { start, end, range: { from: (0, meterViews_js_1.lagosDay)(start), to: (0, meterViews_js_1.lagosDay)(end - 1) } };
}
function currentBalance(account, meter) {
    if (!meter.active || !(0, meterViews_js_1.assignedMeter)(account, meter))
        return null;
    return {
        amount: account.accountBalance, units: account.energyBalanceKwh, unitsSource: account.energyBalanceSource,
        tariff: account.energyPrice, retrievedAt: account.dataSource.retrievedAt, sourceAvailable: account.dataSource.status !== 'provider_unavailable'
    };
}
function download(reply, filename, data, type, display = 'attachment') {
    return reply.header('Cache-Control', 'private, no-store').header('X-Content-Type-Options', 'nosniff')
        .header('Content-Disposition', display + '; filename="' + filename + '"').type(type).send(data);
}
async function caseThread(pool, id) {
    return (await pool.query(`SELECT id,from_staff,message,file_type,created_at FROM msm_portal_case_messages
    WHERE case_id=$1 ORDER BY created_at,id LIMIT 200`, [id])).rows;
}
async function caseFile(pool, caseId, attachmentId) {
    return (await pool.query(`SELECT file_type,file_data FROM msm_portal_case_messages
    WHERE case_id=$1 AND id=$2 AND file_data IS NOT NULL`, [caseId, attachmentId])).rows[0];
}
function sendCaseFile(reply, file) {
    if (!file)
        return reply.code(404).send({ message: 'Attachment unavailable.' });
    const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }[file.file_type];
    return download(reply, 'payment-support.' + ext, file.file_data, 'application/octet-stream');
}
function registerCustomerWorkspace(app, pool, vending, path, subject) {
    function route(method, name, handler) {
        app.route({ method, url: path + name, onRequest: app.rateLimitGuard(method === 'GET' ? 'reads' : 'purchases_initiate'),
            handler: async (request, reply) => {
                reply.header('Cache-Control', 'private, no-store');
                const email = await subject(request);
                if (!email)
                    return reply.code(401).send({ message: 'Sign in to view your account.' });
                return handler(request, reply, email);
            }
        });
    }
    const ownMeter = async (email, number) => (await pool.query(`SELECT * FROM msm_customer_meters WHERE digital_number=$1
      AND email=$2 AND verified_at IS NOT NULL AND occupancy_from<=NOW()`, [number, email])).rows[0];
    const ownCase = async (email, id) => zod_1.z.uuid().safeParse(id).success &&
        (await pool.query(`SELECT id FROM msm_portal_cases WHERE id=$1 AND email=$2`, [id, email])).rowCount;
    route('GET', '/meter-overview', async (_request, _reply, email) => {
        const { rows } = await pool.query(`
      SELECT m.*, open_order.payload AS open_order, last_purchase.payload AS last_purchase
      FROM msm_customer_meters m
      LEFT JOIN LATERAL (
        SELECT to_jsonb(o) AS payload FROM msm_customer_orders o
        WHERE o.email=m.email AND o.digital_number=m.digital_number AND o.provider_customer_id=m.provider_customer_id
          AND o.meter_number=m.meter_number AND o.created_at>=m.occupancy_from AND o.status=ANY($2::text[])
        ORDER BY (o.status='awaiting_payment') ASC, o.created_at DESC, o.id DESC LIMIT 1
      ) open_order ON true
      LEFT JOIN LATERAL (
        SELECT to_jsonb(o) AS payload FROM msm_customer_orders o
        WHERE o.email=m.email AND o.digital_number=m.digital_number AND o.provider_customer_id=m.provider_customer_id
          AND o.meter_number=m.meter_number AND o.created_at>=m.occupancy_from AND o.status='credited'
          AND NOT EXISTS (SELECT 1 FROM msm_portal_refunds r WHERE r.order_id=o.id
            AND (r.reversed_at IS NOT NULL OR r.bank_returned_at IS NOT NULL))
        ORDER BY o.credited_at DESC NULLS LAST, o.created_at DESC, o.id DESC LIMIT 1
      ) last_purchase ON true
      WHERE m.email=$1 AND m.active AND m.occupancy_from<=NOW() AND m.verified_at IS NOT NULL`, [email, openPurchaseStates]);
        const meters = [];
        for (let start = 0; start < rows.length; start += 4) {
            const batch = await Promise.all(rows.slice(start, start + 4).map(async (meter) => {
                const account = await (vending.readAccount ?? vending.account)(meter.provider_customer_id).catch(() => null);
                return {
                    digitalNumber: meter.digital_number, balance: account ? currentBalance(account, meter) : null,
                    openOrder: meter.open_order ? { ...(0, orders_js_1.customerOrderView)(meter.open_order),
                        transferCorrection: meter.open_order.status === 'payment_review' && meter.open_order.review_reason === 'correction' } : null,
                    lastPurchase: meter.last_purchase ? (0, orders_js_1.customerOrderView)(meter.last_purchase) : null
                };
            }));
            meters.push(...batch);
        }
        return { meters };
    });
    route('GET', '/orders', async (request, reply, email) => {
        const input = purchaseQuery.safeParse(request.query);
        if (!input.success || (input.data.from && input.data.to && input.data.from > input.data.to)) {
            return reply.code(400).send({ message: 'Choose valid purchase filters and a start date on or before the end date.' });
        }
        const { meter, status, reference, from, to, page } = input.data;
        const states = status === 'confirmed' ? ['paid', 'posting'] : status ? [status] : null;
        const { rows } = await pool.query(`SELECT * FROM msm_customer_orders
      WHERE email=$1 AND ($2::text IS NULL OR digital_number=$2) AND ($3::text[] IS NULL OR status=ANY($3))
        AND ($4::text IS NULL OR strpos(lower(reference),lower($4))>0)
        AND ($5::timestamptz IS NULL OR created_at >= $5) AND ($6::timestamptz IS NULL OR created_at < $6)
      ORDER BY created_at DESC,id DESC LIMIT $7 OFFSET $8`, [email, meter ?? null, states, reference || null,
            from ? new Date((0, meterViews_js_1.dayStart)(from)) : null, to ? new Date((0, meterViews_js_1.dayStart)(to) + meterViews_js_1.dayMs) : null,
            purchasesPerPage + 1, (page - 1) * purchasesPerPage]);
        return { orders: rows.slice(0, purchasesPerPage).map(orders_js_1.customerOrderView), page, hasMore: rows.length > purchasesPerPage };
    });
    route('GET', '/meters/:number/activity', async (request, reply, email) => {
        const { number } = request.params;
        const meter = await ownMeter(email, number);
        if (!meter)
            return reply.code(404).send({ message: 'Meter unavailable for this account.' });
        const input = reportQuery.safeParse(request.query);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter valid report dates and filters.' });
        const period = reportPeriod(input.data);
        if (!period)
            return reply.code(400).send({ message: 'Choose a date range of up to one year.' });
        const { start, end, range } = period;
        const isPdf = Boolean(input.data.download);
        const exportUsage = isPdf && input.data.report === 'usage';
        const exportStatement = isPdf && input.data.report === 'statement';
        const account = await (vending.readAccount ?? vending.account)(meter.provider_customer_id).catch(() => null);
        const physical = account && (0, meterViews_js_1.assignedMeter)(account, meter);
        const [reading, history, orders] = await Promise.all([
            !isPdf && physical && meter.active && vending.readMeter ? vending.readMeter(physical.providerId).catch(() => null) : null,
            !exportStatement && physical && vending.history ? vending.history(physical.providerId).catch(() => null) : null,
            !isPdf ? pool.query(`SELECT * FROM msm_customer_orders WHERE email=$1 AND digital_number=$2
        AND created_at >= $3 AND created_at < $4 ORDER BY created_at DESC`, [email, number, new Date(start), new Date(end)]) : null
        ]);
        const occupancyFrom = meter.occupancy_from.getTime();
        const occupancyTo = meter.occupancy_to?.getTime() ?? Infinity;
        const balance = account ? currentBalance(account, meter) : null;
        const latestReading = reading?.meterNumber === meter.meter_number && reading.customerId === meter.provider_customer_id &&
            reading.lastReadingAt && Date.parse(reading.lastReadingAt) >= meter.occupancy_from.getTime() ? reading.lastReadingAt : null;
        const usage = history?.meter.meterNumber === meter.meter_number
            ? (0, meterViews_js_1.usageWithin)(history, meter, start, end, input.data.group) : [];
        const document = { branding: isPdf ? await (0, settings_js_1.activeBrand)(pool) : undefined, meterNumber: number, accountName: (0, orders_js_1.customerFacingText)(meter.customer_name), period: range };
        const reportFilename = [number, range.from, range.to].join('-') + '.pdf';
        if (exportUsage) {
            const recorded = usage.filter(row => row.kwh !== null);
            const total = recorded.length ? recorded.reduce((sum, row) => sum + (row.kwh ?? 0), 0) : null;
            const totalText = total === null ? 'Recorded consumption is unavailable for the selected period.'
                : 'Total recorded consumption  ' + (0, customerPdf_js_1.pdfEnergy)(total) + ' kWh';
            const data = await (0, customerPdf_js_1.customerPdf)({ ...document, title: 'Electricity usage report' }, {
                table: {
                    columns: [
                        { title: 'Period', width: .27 }, { title: 'Recorded kWh', width: .25, numeric: true },
                        { title: 'Readings', width: .19, numeric: true }, { title: 'Coverage', width: .29 }
                    ],
                    rows: usage.map(row => [row.period, (0, customerPdf_js_1.pdfEnergy)(row.kwh), String(row.readings),
                        row.readings === 0 ? 'No readings' : row.partial ? 'Partial' : 'Recorded'])
                },
                notes: [grouping[input.data.group] + ' grouping', totalText,
                    'Recorded usage reflects the readings available during your meter assignment. Partial periods may have gaps.']
            });
            return download(reply, 'microaccess-usage-' + reportFilename, data, 'application/pdf', input.data.display);
        }
        const linkedOrders = new Map((await pool.query(`SELECT provider_transaction_id,reference
      FROM msm_customer_orders WHERE email=$1 AND digital_number=$2 AND provider_transaction_id IS NOT NULL`, [email, number]))
            .rows.map(row => [row.provider_transaction_id, row.reference]));
        const tenantLedger = physical ? account.transactions.filter(row => Date.parse(row.timestamp) >= occupancyFrom && Date.parse(row.timestamp) < occupancyTo &&
            (!row.meterNumber || row.meterNumber === meter.meter_number) &&
            (!row.customerId || row.customerId === meter.provider_customer_id)) : [];
        const statement = tenantLedger.filter(row => Date.parse(row.timestamp) >= start && Date.parse(row.timestamp) < end)
            .map(({ providerId, timestamp, category, amount, accountBalance }) => ({
            timestamp, description: activityDescriptions[category] ?? 'Account adjustment', amount, accountBalance,
            purchaseReference: linkedOrders.get(providerId) ?? null
        }));
        const statementStatus = !physical ? 'unavailable' : account?.dataSource.status === 'provider_unavailable' ? 'last_available' : 'available';
        if (exportStatement) {
            const entriesNote = statementStatus === 'unavailable' ? 'Account transactions are temporarily unavailable.'
                : statement.length ? 'This statement lists the account transactions available for the requested dates within your meter assignment.'
                    : 'No available account transactions in this period.';
            const data = await (0, customerPdf_js_1.customerPdf)({ ...document, title: 'Meter statement' }, {
                table: {
                    columns: [
                        { title: 'Date and time', width: .26 }, { title: 'Entry', width: .32 },
                        { title: 'Amount', width: .20, numeric: true }, { title: 'Running balance', width: .22, numeric: true }
                    ],
                    rows: statement.map(row => [(0, customerPdf_js_1.pdfTime)(row.timestamp),
                        row.description + (row.purchaseReference ? '\n' + row.purchaseReference : ''),
                        (0, customerPdf_js_1.pdfMoney)(row.amount), (0, customerPdf_js_1.pdfMoney)(row.accountBalance)])
                },
                notes: statementStatus === 'last_available' ? [entriesNote, 'Based on the most recently available account data.'] : [entriesNote]
            });
            return download(reply, 'microaccess-statement-' + reportFilename, data, 'application/pdf', input.data.display);
        }
        const latestTopUp = tenantLedger.find(entry => entry.category === 'PAY');
        return {
            balance, latestReading, thresholdKobo: meter.low_balance_kobo, range,
            lastTopUp: latestTopUp ? { timestamp: latestTopUp.timestamp, amount: latestTopUp.amount } : null,
            coverage: history?.coverage ?? null, statementStatus, usage, statement, orders: orders?.rows.map(orders_js_1.customerOrderView) ?? []
        };
    });
    route('GET', '/receipts', async (request, reply, email) => {
        const input = dates.extend({ meter: exports.digitalNumber }).safeParse(request.query);
        if (!input.success)
            return reply.code(400).send({ message: 'Select a meter and valid receipt dates.' });
        const { meter, ...rangeInput } = input.data;
        const period = reportPeriod(rangeInput);
        if (!period)
            return reply.code(400).send({ message: 'Choose a date range of up to one year.' });
        if (!await ownMeter(email, meter))
            return reply.code(404).send({ message: 'Meter unavailable for this account.' });
        const rows = await pool.query(`SELECT * FROM msm_customer_orders WHERE email=$1 AND digital_number=$2
      AND status='credited' AND credited_at >= $3 AND credited_at < $4 ORDER BY credited_at DESC,id`, [email, meter, new Date(period.start), new Date(period.end)]);
        return { range: period.range, orders: rows.rows.map(orders_js_1.customerOrderView) };
    });
    route('GET', '/orders/:id/receipt', async (request, reply, email) => {
        const { id } = request.params;
        const input = receiptQuery.safeParse(request.query);
        if (!input.success || !zod_1.z.uuid().safeParse(id).success)
            return reply.code(404).send({ message: 'Receipt unavailable.' });
        const order = (await pool.query(`SELECT * FROM msm_customer_orders WHERE id=$1 AND email=$2
      AND status='credited'`, [id, email])).rows[0];
        if (!order)
            return reply.code(404).send({ message: 'Receipt unavailable.' });
        const refund = (await pool.query('SELECT bank_returned_at,reversed_at FROM msm_portal_refunds WHERE order_id=$1', [id])).rows[0];
        const fields = [
            ['Receipt reference', order.reference],
            ['Payment method', 'Bank transfer'],
            ['Payment confirmed', (0, customerPdf_js_1.pdfTime)(order.paid_at)],
            ['Credit applied', (0, customerPdf_js_1.pdfTime)(order.credited_at)],
            ['Tariff', (0, customerPdf_js_1.pdfMoney)(order.tariff_kobo / 100) + '/kWh'],
            ['Energy equivalent', (0, customerPdf_js_1.pdfEnergy)(Number((order.amount_kobo / order.tariff_kobo).toFixed(2))) + ' kWh']
        ];
        if (order.transfer_reference)
            fields.splice(2, 0, ['Bank transfer reference', order.transfer_reference]);
        if (order.balance_after_ngn !== null)
            fields.push(['Balance after top-up', (0, customerPdf_js_1.pdfMoney)(Number(order.balance_after_ngn))]);
        const receiptNotes = ['The energy equivalent is calculated using the tariff on this purchase.'];
        if (refund?.bank_returned_at)
            receiptNotes.push('Bank refund recorded ' + (0, customerPdf_js_1.pdfTime)(refund.bank_returned_at) + '.');
        if (refund?.reversed_at)
            receiptNotes.push('Meter credit reversal confirmed ' + (0, customerPdf_js_1.pdfTime)(refund.reversed_at) + '.');
        const data = await (0, customerPdf_js_1.customerPdf)({
            branding: await (0, settings_js_1.activeBrand)(pool),
            title: 'Electricity credit receipt',
            accountName: (0, orders_js_1.customerFacingText)(order.customer_name),
            meterNumber: order.digital_number
        }, { amount: (0, customerPdf_js_1.pdfMoney)(order.amount_kobo / 100), fields, notes: receiptNotes });
        return download(reply, 'microaccess-receipt-' + id + '.pdf', data, 'application/pdf', input.data.display);
    });
    route('GET', '/inbox', async (request, _reply, email) => {
        const unreadOnly = request.query.view === 'unread';
        const [notices, prefs] = await Promise.all([
            pool.query(`SELECT id,title,message,href,read_at,created_at FROM msm_portal_notifications
        WHERE email=$1 AND (NOT $2::boolean OR read_at IS NULL) ORDER BY created_at DESC,id DESC LIMIT 100`, [email, unreadOnly]),
            pool.query('SELECT optional_email,monthly_summary FROM msm_portal_preferences WHERE email=$1', [email])
        ]);
        return { notices: notices.rows.map(item => ({
                ...item, title: (0, orders_js_1.customerFacingText)(item.title), message: (0, orders_js_1.customerFacingText)(item.message)
            })), preferences: prefs.rows[0] ?? { optional_email: false, monthly_summary: false } };
    });
    route('GET', '/inbox/unread', async (_request, _reply, email) => ({
        unread: (await pool.query(`SELECT count(*)::int AS unread FROM msm_portal_notifications
      WHERE email=$1 AND read_at IS NULL`, [email])).rows[0].unread
    }));
    route('POST', '/inbox/read', async (request, reply, email) => {
        const input = zod_1.z.union([zod_1.z.object({ id: zod_1.z.uuid() }), zod_1.z.object({ all: zod_1.z.literal(true) })]).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Invalid notification.' });
        if ('all' in input.data) {
            await pool.query('UPDATE msm_portal_notifications SET read_at=NOW() WHERE email=$1 AND read_at IS NULL', [email]);
            return { saved: true };
        }
        const { rows } = await pool.query(`UPDATE msm_portal_notifications
      SET read_at=COALESCE(read_at,NOW()) WHERE id=$1 AND email=$2 RETURNING href`, [input.data.id, email]);
        return { saved: true, href: rows[0]?.href ?? null };
    });
    route('POST', '/preferences', async (request, reply, email) => {
        const input = zod_1.z.object({ optionalEmail: zod_1.z.boolean(), monthlySummary: zod_1.z.boolean() }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Invalid email preferences.' });
        await pool.query(`INSERT INTO msm_portal_preferences(email,optional_email,monthly_summary) VALUES ($1,$2,$3)
      ON CONFLICT(email) DO UPDATE SET optional_email=$2,monthly_summary=$3`, [email, input.data.optionalEmail, input.data.monthlySummary]);
        return { saved: true };
    });
    route('POST', '/meters/:number/threshold', async (request, reply, email) => {
        const { number } = request.params;
        const input = zod_1.z.object({ thresholdKobo: zod_1.z.number().int().min(100).max(2147483647).nullable() }).safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a valid low-balance amount.' });
        const result = await pool.query(`UPDATE msm_customer_meters SET low_balance_kobo=$3,
      below_threshold=CASE WHEN low_balance_kobo IS DISTINCT FROM $3 THEN false ELSE below_threshold END, watch_at=NOW()
      WHERE digital_number=$1 AND email=$2 AND active AND verified_at IS NOT NULL`, [number, email, input.data.thresholdKobo]);
        if (!result.rowCount)
            return reply.code(404).send({ message: 'Meter unavailable.' });
        return { saved: true };
    });
    route('GET', '/cases', async (_request, _reply, email) => ({
        cases: (await pool.query(`SELECT id,digital_number,order_id,subject,status,updated_at FROM msm_portal_cases
      WHERE email=$1 ORDER BY updated_at DESC LIMIT 100`, [email])).rows
    }));
    route('GET', '/cases/:id', async (request, reply, email) => {
        const { id } = request.params;
        if (!await ownCase(email, id))
            return reply.code(404).send({ message: 'Case unavailable.' });
        return { messages: (await caseThread(pool, id)).map(item => item.from_staff ? { ...item, message: (0, orders_js_1.customerFacingText)(item.message) } : item) };
    });
    route('GET', '/cases/:id/files/:file', async (request, reply, email) => {
        const { id, file } = request.params;
        if (!zod_1.z.uuid().safeParse(file).success || !await ownCase(email, id))
            return reply.code(404).send({ message: 'Attachment unavailable.' });
        return sendCaseFile(reply, await caseFile(pool, id, file));
    });
    route('POST', '/cases', async (request, reply, email) => {
        const input = newCase.safeParse(request.body);
        if (!input.success)
            return reply.code(400).send({ message: 'Enter a subject, message and meter. Attach a PDF, JPEG or PNG up to 480 KB if needed.' });
        const { digitalNumber: number, orderId, subject: title, message: body, attachment: file } = input.data;
        const { rows } = await pool.query(`WITH opened AS (
      INSERT INTO msm_portal_cases(email,digital_number,order_id,subject)
      SELECT $1,m.digital_number,$3,$4 FROM msm_customer_meters m WHERE m.digital_number=$2 AND m.email=$1
        AND m.verified_at IS NOT NULL AND ($3::uuid IS NULL OR EXISTS (SELECT 1 FROM msm_customer_orders
          WHERE id=$3 AND email=$1 AND digital_number=$2)) RETURNING id
    ), added AS (INSERT INTO msm_portal_case_messages(case_id,author,from_staff,message,file_type,file_data)
      SELECT id,$1,false,$5,$6,$7 FROM opened) SELECT id FROM opened`, [email, number, orderId ?? null, title, body, file?.type, file?.file]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Meter or purchase unavailable for this account.' });
        return reply.code(201).send(rows[0]);
    });
    route('POST', '/cases/:id', async (request, reply, email) => {
        const { id } = request.params;
        const input = message.safeParse(request.body);
        if (!input.success || !zod_1.z.uuid().safeParse(id).success)
            return reply.code(400).send({ message: 'Enter a message and a supported attachment, if needed.' });
        const { message: body, attachment: file } = input.data;
        const result = await pool.query(`WITH updated AS (UPDATE msm_portal_cases SET status='open',updated_at=NOW()
      WHERE id=$1 AND email=$2 AND status<>'resolved' RETURNING id)
      INSERT INTO msm_portal_case_messages(case_id,author,from_staff,message,file_type,file_data)
      SELECT id,$2,false,$3,$4,$5 FROM updated`, [id, email, body, file?.type, file?.file]);
        if (!result.rowCount)
            return reply.code(404).send({ message: 'Open case unavailable.' });
        return { saved: true };
    });
}
