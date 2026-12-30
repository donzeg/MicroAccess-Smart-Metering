"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.agreedTariff = exports.senderName = exports.activeBrand = exports.purchasePolicy = exports.collectionAccount = exports.policyInput = exports.validKobo = exports.defaultPolicy = exports.companyBrand = void 0;
exports.setting = setting;
exports.emailSender = emailSender;
exports.emailFrom = emailFrom;
exports.audit = audit;
const zod_1 = require("zod");
exports.companyBrand = {
    name: 'MicroAccess',
    address: 'Plot 1059, Abutu Garba Street\nOff Odumegwu Ojukwu Crescent\nGudu District\nAbuja, Nigeria',
    logo: null
};
exports.defaultPolicy = { secondApprovalKobo: 5_000_000, minimumKobo: 1, maximumKobo: 2_147_483_647, manualEnabled: true, gatewayEnabled: true };
exports.validKobo = zod_1.z.number().int().min(1).max(2_147_483_647);
exports.policyInput = zod_1.z.object({
    secondApprovalKobo: exports.validKobo, minimumKobo: exports.validKobo, maximumKobo: exports.validKobo,
    manualEnabled: zod_1.z.boolean(), gatewayEnabled: zod_1.z.boolean()
}).refine(value => value.minimumKobo <= value.secondApprovalKobo && value.secondApprovalKobo <= value.maximumKobo, 'The approval threshold must be between the minimum and maximum purchase amounts.');
async function setting(db, name, fallback, site) {
    const row = (await db.query(`SELECT value FROM msm_admin_settings WHERE name=$1
    AND (site_key='' OR site_key=$2) AND effective_at<=NOW() ORDER BY (site_key=$2 AND site_key<>'') DESC,
    effective_at DESC,id DESC LIMIT 1`, [name, site?.toLowerCase() ?? ''])).rows[0];
    return row?.value ?? fallback;
}
const collectionAccount = (db, defaults) => setting(db, 'collection', defaults);
exports.collectionAccount = collectionAccount;
const purchasePolicy = (db) => setting(db, 'policy', exports.defaultPolicy);
exports.purchasePolicy = purchasePolicy;
const activeBrand = (db) => setting(db, 'branding', exports.companyBrand);
exports.activeBrand = activeBrand;
exports.senderName = zod_1.z.string().trim().min(1).max(100).regex(/^[^\p{Cc}\p{Cf}<>"\\,;:]+$/u);
async function emailSender(db, fallback) {
    const saved = await setting(db, 'sender', { from: fallback });
    const name = exports.senderName.safeParse(saved.name);
    if (name.success)
        return { from: saved.from, name: name.data };
    const brand = await (0, exports.activeBrand)(db);
    const branded = exports.senderName.safeParse(brand.name + ' Smart Metering');
    return { from: saved.from, name: branded.success ? branded.data : 'Smart Metering' };
}
async function emailFrom(db, fallback) {
    const { name, from } = await emailSender(db, fallback);
    return name + ' <' + (from ?? fallback) + '>';
}
const agreedTariff = (db, site) => setting(db, 'tariff', null, site);
exports.agreedTariff = agreedTariff;
async function audit(db, actor, action, target, detail = {}, site = null) {
    await db.query('INSERT INTO msm_portal_audit(actor,action,target,detail,site_name) VALUES($1,$2,$3,$4,$5)', [actor, action, target, detail, site]);
}
