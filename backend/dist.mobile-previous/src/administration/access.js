"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffRoles = void 0;
exports.getStaffAccess = getStaffAccess;
exports.namedAccess = namedAccess;
exports.can = can;
exports.seesSite = seesSite;
exports.staffView = staffView;
exports.staffRoles = ['owner', 'admin', 'payments', 'approver', 'operator', 'support', 'management', 'audit', 'revenue_reports'];
async function getStaffAccess(pool, request) {
    if (request.staffAccess)
        return request.staffAccess;
    const user = request.user;
    if (!user)
        return null;
    const actor = user.sub.trim().toLowerCase();
    if (user.role === 'management')
        return { actor, roles: ['owner'], sites: null, owner: true };
    if (user.role !== 'portal_staff' || !user.sessionVersion)
        return null;
    return namedAccess(pool, actor, user.sessionVersion);
}
async function namedAccess(pool, actor, version) {
    const row = (await pool.query(`SELECT permissions,sites FROM msm_portal_staff WHERE username=$1 AND active
      AND ($2::text IS NULL OR session_version::text=$2)`, [actor, version])).rows[0];
    return row ? { actor, roles: row.permissions, sites: row.sites, owner: row.permissions.includes('owner') } : null;
}
function can(access, ...roles) {
    return access.owner || roles.some(role => access.roles.includes(role));
}
function seesSite(access, site) {
    return access.sites === null || (Boolean(site) && access.sites.includes(site.toLowerCase()));
}
function staffView(access) {
    return {
        ...access,
        finance: can(access, 'payments', 'approver'),
        review: can(access, 'payments'),
        approve: can(access, 'approver'),
        buildings: can(access, 'operator', 'admin'),
        support: can(access, 'support'),
        administrators: can(access, 'admin', 'audit', 'approver', 'payments', 'operator', 'support'),
        executive: can(access, 'management'),
        revenueReports: can(access, 'revenue_reports') && access.sites === null
    };
}
