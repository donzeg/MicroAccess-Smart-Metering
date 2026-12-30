"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerFinancialRoutes = registerFinancialRoutes;
const node_crypto_1 = require("node:crypto");
const zod_1 = require("zod");
const permissions_js_1 = require("../customerPortal/permissions.js");
const approval_js_1 = require("../administration/approval.js");
const access_js_1 = require("../administration/access.js");
const financialActions_js_1 = require("../services/financialActions.js");
const financialReport_js_1 = require("../services/financialReport.js");
const financeRecords_js_1 = require("../services/financeRecords.js");
const aedcOcr_js_1 = require("../services/aedcOcr.js");
const upload = zod_1.z.object({
    name: zod_1.z.string().trim().min(1).max(240),
    mime: zod_1.z.enum(['application/pdf', 'image/jpeg', 'image/png']),
    data: zod_1.z.string().max(7_000_000).regex(/^[A-Za-z0-9+/]+={0,2}$/),
    invoice: zod_1.z.boolean()
});
function registerFinancialRoutes(app, pool) {
    const access = async (request, reply) => {
        if (request.staffAccess?.sites !== null)
            return reply.code(403).send({ message: 'All-site finance access is required.' });
        reply.header('Cache-Control', 'private, no-store');
    };
    const read = { onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'payments', 'approver'), access, app.rateLimitGuard('reads')] };
    const write = { onRequest: [app.verifyJwt, (0, permissions_js_1.permit)(pool, 'payments', 'approver'), access, app.rateLimitGuard('management_ops')] };
    const prefix = '/api/v1/ops/financial';
    app.get(prefix + '/register', read, async (request) => {
        const bills = (await pool.query(`SELECT b.id,d.id AS document,
      coalesce(sum(a.amount_kobo) FILTER (WHERE p.confirmed_at IS NOT NULL),0)::float8 AS paid,
      coalesce(sum(a.amount_kobo) FILTER (WHERE p.confirmed_at IS NULL AND p.id IS NOT NULL),0)::float8 AS pending
      FROM aedc_bills b LEFT JOIN aedc_documents d ON d.bill_id=b.id
      LEFT JOIN aedc_allocations a ON a.bill_id=b.id LEFT JOIN aedc_payments p ON p.id=a.payment_id AND p.voided_at IS NULL
      GROUP BY b.id,d.id`)).rows;
        const history = (await pool.query(`SELECT account_number AS account,kind,printed_date::text AS date,
      amount_kobo::float8 AS amount,source_bill AS bill FROM aedc_history ORDER BY printed_date DESC`)).rows;
        return { bills, history, owner: request.staffAccess.owner };
    });
    app.post(prefix + '/upload', { ...write, bodyLimit: 7_100_000 }, async (request, reply) => {
        const parsed = upload.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: 'Upload a PDF, JPEG or PNG of up to 5 MB.' });
        const { name, mime, data, invoice } = parsed.data;
        if (invoice && !request.staffAccess.owner)
            return reply.code(403).send({ message: 'Only an owner can record supplier bills.' });
        const file = Buffer.from(data, 'base64');
        const signature = { 'image/png': '89504e470d0a1a0a', 'image/jpeg': 'ffd8ff', 'application/pdf': '255044462d' }[mime];
        if (file.length > 5 * 1024 * 1024 || !file.subarray(0, 8).toString('hex').startsWith(signature)) {
            return reply.code(400).send({ message: 'Check the file format and size. Use a PDF, JPEG or PNG up to 5 MB.' });
        }
        const id = (0, node_crypto_1.randomUUID)();
        const actor = request.staffAccess.actor;
        let result;
        if (invoice) {
            try {
                result = await (0, aedcOcr_js_1.readInvoice)(file, mime, name);
            }
            catch (err) {
                if (err instanceof financeRecords_js_1.FinanceError)
                    return reply.code(409).send({ message: err.message });
                result = { bill: { sourceReference: name }, history: [], complete: false };
            }
        }
        await pool.query(`DELETE FROM aedc_documents d WHERE bill_id IS NULL AND uploaded_at < now()-interval '1 day'
      AND NOT EXISTS (SELECT 1 FROM aedc_payments WHERE proof_id=d.id)`);
        await pool.query('INSERT INTO aedc_documents(id,actor,name,mime,contents) VALUES($1,$2,$3,$4,$5)', [id, actor, name, mime, file]);
        return { id, ...result };
    });
    app.get(prefix + '/document/:id', read, async (request, reply) => {
        const id = zod_1.z.uuid().safeParse(request.params.id);
        if (!id.success)
            return reply.code(404).send();
        const doc = (await pool.query(`SELECT mime,contents FROM aedc_documents d WHERE id=$1
      AND (bill_id IS NOT NULL OR actor=$2 OR EXISTS (SELECT 1 FROM aedc_payments WHERE proof_id=d.id))`, [id.data, request.staffAccess.actor])).rows[0];
        if (!doc)
            return reply.code(404).send();
        return reply.header('Content-Disposition', 'attachment; filename="AEDC-' + id.data + '.' +
            (doc.mime === 'application/pdf' ? 'pdf' : doc.mime === 'image/png' ? 'png' : 'jpg') + '"')
            .header('X-Content-Type-Options', 'nosniff').type(doc.mime).send(doc.contents);
    });
    app.get(prefix, read, async (request, reply) => {
        const parsed = financialActions_js_1.range.safeParse(request.query);
        if (!parsed.success)
            return reply.code(400).send({ message: 'Choose dates up to today, covering at most 366 days.' });
        const { from, to } = parsed.data;
        const access = request.staffAccess;
        const result = await (0, approval_js_1.transact)(pool, async (db) => {
            await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
            const periods = (await db.query(`SELECT id,starts::text AS start,ends::text AS end,closed_by AS actor,closed_at AS date
        FROM finance_periods WHERE reopened_at IS NULL AND starts <= $2 AND ends >= $1`, [from, to])).rows;
            const closed = periods.find(p => p.start === from && p.end === to);
            const report = closed ? (await db.query('SELECT snapshot FROM finance_periods WHERE id=$1', [closed.id])).rows[0].snapshot
                : await (0, financialReport_js_1.financialReport)(db, from, to);
            return { ...report, periods, closed, approve: (0, access_js_1.can)(access, 'approver'), record: (0, access_js_1.can)(access, 'payments') };
        });
        if (request.query.format === 'csv')
            return reply.type('text/csv; charset=utf-8').send((0, financialReport_js_1.exportReport)(result));
        return result;
    });
    app.post(prefix, write, async (request, reply) => {
        const parsed = financialActions_js_1.action.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: 'Check the dates, references, amounts and required fields.' });
        const staff = request.staffAccess;
        const kind = parsed.data.kind;
        const allowed = kind === 'payment' || kind === 'statement' ? (0, access_js_1.can)(staff, 'payments') : (0, access_js_1.can)(staff, 'approver');
        if (!allowed)
            return reply.code(403).send({ message: 'Your role cannot perform this action.' });
        try {
            await (0, approval_js_1.transact)(pool, db => (0, financialActions_js_1.applyAction)(db, parsed.data, staff.actor));
            return { saved: true };
        }
        catch (error) {
            if (error instanceof financeRecords_js_1.FinanceError)
                return reply.code(409).send({ message: error.message });
            if (error.code === '23505')
                return reply.code(409).send({ message: 'This reference, document or transaction is already in use.' });
            throw error;
        }
    });
}
