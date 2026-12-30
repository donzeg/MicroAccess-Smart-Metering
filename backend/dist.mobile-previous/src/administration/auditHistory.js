"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditFilters = void 0;
exports.auditHistory = auditHistory;
const zod_1 = require("zod");
const preferences_js_1 = require("../staff/preferences.js");
exports.auditFilters = {
    q: zod_1.z.string().trim().max(100).optional(),
    action: zod_1.z.string().max(80).optional(),
    page: zod_1.z.coerce.number().int().min(1).max(1000000).default(1)
};
async function auditHistory(pool, sites, filters) {
    const { q = '', action = '', from = '', to = '', page } = filters;
    const pageSize = 25;
    const { rows: [result] } = await pool.query(`WITH scoped AS (
      SELECT a.id, a.actor, a.action, a.target, a.detail, a.created_at, a.site_name,
        o.reference AS order_reference
      FROM msm_portal_audit a
      LEFT JOIN msm_customer_orders o ON o.id = CASE
        WHEN (a.action ~ '^(transfer|payment|refund|bank_refund|meter_reversal)[.]'
          OR (a.action LIKE 'approval.%' AND a.detail->>'kind' IN ('transfer','bank_refund','meter_reversal')))
          AND a.target ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        THEN a.target::uuid END
        AND ($1::text[] IS NULL OR lower(o.site_name)=ANY($1))
      WHERE ($1::text[] IS NULL OR lower(a.site_name)=ANY($1))
    ), matched AS (
      SELECT * FROM scoped
      WHERE ($2::text = '' OR action = $2)
        AND ($3::date IS NULL OR created_at >= ($3::date::timestamp AT TIME ZONE 'Africa/Lagos'))
        AND ($4::date IS NULL OR created_at < (($4::date + 1)::timestamp AT TIME ZONE 'Africa/Lagos'))
        AND ($5::text = '' OR strpos(lower(concat_ws(' ', actor, target, site_name, order_reference,
          detail->>'number', detail#>>'{after,billNumber}', detail->>'reference', detail->>'topic',
          detail->>'reason', detail->>'reviewer', detail#>>'{after,displayName}')), lower($5)) > 0)
    ), entries AS (
      SELECT * FROM matched ORDER BY created_at DESC, id DESC LIMIT $6 OFFSET $7
    )
    SELECT (SELECT count(*)::int FROM matched) AS total,
      ARRAY(SELECT DISTINCT action FROM scoped ORDER BY action) AS actions,
      (SELECT coalesce(jsonb_agg(to_jsonb(entries) || jsonb_build_object('id',id::text)
        ORDER BY created_at DESC, id DESC),'[]') FROM entries) AS entries`, [sites, action, from || null, to || null, q, pageSize, (page - 1) * pageSize]);
    return {
        audit: result.entries,
        auditPage: { q, action, from, to, page, pageSize, total: result.total, actions: result.actions },
        auditTopics: Object.fromEntries(Object.entries(preferences_js_1.topics).map(([key, topic]) => [key, topic[0]]))
    };
}
