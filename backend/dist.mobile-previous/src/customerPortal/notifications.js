"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PortalNotifications = void 0;
exports.notify = notify;
const orders_js_1 = require("./orders.js");
const meterViews_js_1 = require("./meterViews.js");
async function notify(db, email, key, title, message, href, optional = false) {
    await db.query(`INSERT INTO msm_portal_notifications(email,event_key,title,message,href,delivery_status)
    VALUES ($1,$2,$3,$4,$5,CASE WHEN $6 AND NOT COALESCE((SELECT optional_email FROM msm_portal_preferences WHERE email=$1),false)
      THEN 'in_app' ELSE 'queued' END) ON CONFLICT DO NOTHING`, [email, key, title, message, href, optional]);
}
class PortalNotifications {
    pool;
    vending;
    email;
    origin;
    constructor(pool, vending, email, origin) {
        this.pool = pool;
        this.vending = vending;
        this.email = email;
        this.origin = origin;
    }
    async deliver() {
        const email = this.email;
        if (!email)
            return;
        await this.pool.query(`UPDATE msm_portal_notifications SET delivery_status='send_failed'
      WHERE delivery_status='queued' AND resend_id IS NULL AND created_at<NOW()-INTERVAL '20 hours'`);
        const { rows } = await this.pool.query(`UPDATE msm_portal_notifications SET delivery_check=NOW()+INTERVAL '15 minutes'
      WHERE id IN (SELECT id FROM msm_portal_notifications
        WHERE delivery_check<=NOW() AND delivery_status IN ('queued','sent','delivery_delayed')
        ORDER BY delivery_check FOR UPDATE SKIP LOCKED LIMIT 10) RETURNING *`);
        for (const row of rows) {
            try {
                if (row.resend_id) {
                    const status = await email.status(row.resend_id);
                    await this.pool.query(`UPDATE msm_portal_notifications SET delivery_status=COALESCE($2,delivery_status),
            delivery_check=NOW()+INTERVAL '1 hour' WHERE id=$1`, [row.id, status]);
                }
                else {
                    const link = this.origin && row.href ? '\n\n' + new URL(row.href, this.origin).href : '';
                    const id = await email.send(row.email, (0, orders_js_1.customerFacingText)(row.title), (0, orders_js_1.customerFacingText)(row.message) + link, row.id);
                    await this.pool.query(`UPDATE msm_portal_notifications SET resend_id=$2,delivery_status='sent' WHERE id=$1`, [row.id, id]);
                }
            }
            catch {
                // The provider's send idempotency window is 24 hours. Stop ambiguous sends before that window expires.
                await this.pool.query(`UPDATE msm_portal_notifications SET delivery_status='send_failed'
          WHERE id=$1 AND resend_id IS NULL AND created_at<NOW()-INTERVAL '20 hours'`, [row.id]);
            }
        }
    }
    async checkMeters() {
        if (!this.vending.readMeter || !this.vending.history)
            return;
        const { rows } = await this.pool.query(`UPDATE msm_customer_meters SET watch_at=NOW()+INTERVAL '1 hour'
      WHERE digital_number IN (SELECT digital_number FROM msm_customer_meters WHERE active AND verified_at IS NOT NULL
        AND watch_at<=NOW() ORDER BY watch_at FOR UPDATE SKIP LOCKED LIMIT 4)
      RETURNING *, COALESCE((SELECT monthly_summary FROM msm_portal_preferences WHERE email=msm_customer_meters.email),false) AS monthly_summary`);
        for (const meter of rows) {
            const account = await (this.vending.readAccount ?? this.vending.account)(meter.provider_customer_id).catch(() => null);
            if (!account || account.dataSource.status === 'provider_unavailable' ||
                Date.now() - Date.parse(account.dataSource.retrievedAt) > 30 * 60_000)
                continue;
            const physical = (0, meterViews_js_1.assignedMeter)(account, meter);
            if (!physical)
                continue;
            const reading = await this.vending.readMeter(physical.providerId).catch(() => null);
            const validReading = reading?.meterNumber === meter.meter_number && reading.customerId === meter.provider_customer_id;
            const delayed = validReading && (!reading.lastReadingAt || Date.now() - Date.parse(reading.lastReadingAt) > 6 * 3_600_000);
            const below = meter.low_balance_kobo !== null && account.accountBalance !== null &&
                Math.round(account.accountBalance * 100) < meter.low_balance_kobo;
            const href = '/?tab=meters&meter=' + encodeURIComponent(meter.digital_number);
            const db = await this.pool.connect();
            try {
                await db.query('BEGIN');
                const active = await db.query(`SELECT 1 FROM msm_customer_meters WHERE digital_number=$1 AND active
          AND low_balance_kobo IS NOT DISTINCT FROM $2 FOR UPDATE`, [meter.digital_number, meter.low_balance_kobo]);
                if (!active.rowCount) {
                    await db.query('ROLLBACK');
                    continue;
                }
                if (below && !meter.below_threshold) {
                    await notify(db, meter.email, 'low/' + meter.digital_number + '/' + Date.now(), 'Low meter balance', 'Meter ' + meter.digital_number + ' is below your ₦' + (meter.low_balance_kobo / 100).toFixed(2) + ' threshold.', href, true);
                }
                if (delayed && !meter.readings_delayed) {
                    await notify(db, meter.email, 'readings/' + meter.digital_number + '/' + Date.now(), 'Meter readings delayed', 'MSM has not received a recent reading for meter ' + meter.digital_number + '.', href, true);
                }
                await db.query(`UPDATE msm_customer_meters SET below_threshold=COALESCE($2,below_threshold),
          readings_delayed=COALESCE($3,readings_delayed),site_name=COALESCE($4,site_name) WHERE digital_number=$1`, [meter.digital_number, account.accountBalance === null ? null : below, validReading ? delayed : null, reading?.siteName || account.siteName || null]);
                await db.query('COMMIT');
            }
            catch (error) {
                await db.query('ROLLBACK');
                throw error;
            }
            finally {
                db.release();
            }
            if (meter.monthly_summary) {
                const end = (0, meterViews_js_1.dayStart)((0, meterViews_js_1.lagosDay)(Date.now()).slice(0, 7) + '-01');
                const month = (0, meterViews_js_1.lagosDay)(end - 86_400_000).slice(0, 7);
                const key = 'summary/' + meter.digital_number + '/' + month;
                const existing = await this.pool.query('SELECT 1 FROM msm_portal_notifications WHERE email=$1 AND event_key=$2', [meter.email, key]);
                if (existing.rowCount || meter.occupancy_from.getTime() >= end)
                    continue;
                const history = await this.vending.history(physical.providerId).catch(() => null);
                if (!history || history.meter.meterNumber !== meter.meter_number)
                    continue;
                const summary = (0, meterViews_js_1.usageWithin)(history, meter, (0, meterViews_js_1.dayStart)(month + '-01'), end, 'month')[0];
                if (summary?.kwh != null)
                    await notify(this.pool, meter.email, key, 'Monthly electricity usage', month + ' · Meter ' + meter.digital_number + ' · ' + summary.kwh + ' kWh recorded. Open the portal for reading coverage.', href);
            }
        }
    }
}
exports.PortalNotifications = PortalNotifications;
