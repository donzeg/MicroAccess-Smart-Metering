"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.identityFor = exports.subscription = exports.topicKeys = exports.topics = void 0;
exports.availableTopics = availableTopics;
exports.landingPages = landingPages;
exports.effectiveSubscriptions = effectiveSubscriptions;
exports.nextSend = nextSend;
exports.reportWindow = reportWindow;
exports.allowedSites = allowedSites;
const zod_1 = require("zod");
const access_js_1 = require("../administration/access.js");
const meterViews_js_1 = require("../customerPortal/meterViews.js");
exports.topics = {
    tamper: ['Meter tampering', 'immediate', 'daily', 'weekly'],
    fault: ['Critical meter faults', 'immediate', 'daily', 'weekly'],
    offline: ['Meters never online', 'immediate', 'daily', 'weekly'],
    invalid: ['Invalid provider payments', 'immediate', 'daily', 'weekly'],
    digest: ['Active alerts digest', 'daily', 'weekly'],
    revenue: ['Revenue & Cost', 'daily', 'weekly'],
    energy: ['Energy performance', 'daily', 'weekly'],
    health: ['Meter health', 'daily'],
    collections: ['Collections & credit', 'daily', 'weekly'],
    floors: ['Floor and customer usage', 'weekly'],
    executive: ['Executive summary', 'weekly'],
    bills: ['AEDC bills', 'monthly', 'recorded']
};
exports.topicKeys = Object.keys(exports.topics);
exports.subscription = zod_1.z.object({
    topic: zod_1.z.enum(exports.topicKeys),
    frequency: zod_1.z.enum(['off', 'immediate', 'daily', 'weekly', 'monthly', 'recorded']),
    time: zod_1.z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    attachment: zod_1.z.enum(['none', 'pdf', 'excel', 'both'])
});
const identityFor = (role, actor) => role + ':' + actor;
exports.identityFor = identityFor;
function availableTopics(access) {
    const estate = access.owner && access.sites === null;
    return exports.topicKeys.filter(topic => {
        if (topic === 'digest')
            return (0, access_js_1.can)(access, 'operator', 'management', 'support', 'payments', 'approver', 'admin');
        if (topic === 'collections')
            return (0, access_js_1.can)(access, 'payments', 'approver', 'management');
        if (topic === 'revenue')
            return (0, access_js_1.can)(access, 'revenue_reports') && access.sites === null;
        if (topic === 'executive')
            return (0, access_js_1.can)(access, 'management') && access.sites === null;
        if (['health', 'tamper', 'fault', 'offline'].includes(topic))
            return (0, access_js_1.can)(access, 'operator', 'management');
        return estate;
    });
}
function landingPages(access) {
    const view = (0, access_js_1.staffView)(access);
    return [
        ...(access.owner && !access.sites ? ['/', '/revenue-costs', '/energy-mix', '/alerts', '/floors', '/meters', '/reports', '/aedc-bills'] : []),
        ...(view.revenueReports && !access.owner ? ['/revenue-costs'] : []),
        ...(view.executive ? ['/executive'] : []),
        ...(view.administrators ? ['/administration'] : []),
        ...(view.finance || view.buildings || view.support ? ['/prepaid-purchases'] : []),
        '/profile'
    ];
}
function effectiveSubscriptions(profile) {
    return { ...(profile.paused ? {} : profile.subscriptions), ...profile.assigned };
}
function nextSend(now, frequency, time) {
    if (!['daily', 'weekly', 'monthly'].includes(frequency))
        return null;
    const day = (0, meterViews_js_1.lagosDay)(now);
    const today = (0, meterViews_js_1.dayStart)(day);
    const [hour, minute] = time.split(':').map(Number);
    const offset = (hour * 60 + minute) * 60_000;
    let start = today;
    if (frequency === 'weekly')
        start += ((8 - new Date(day).getUTCDay()) % 7) * meterViews_js_1.dayMs;
    if (frequency === 'monthly')
        start = (0, meterViews_js_1.dayStart)(day.slice(0, 7) + '-01');
    if (start + offset <= now) {
        if (frequency === 'monthly') {
            const month = new Date(day);
            month.setUTCMonth(month.getUTCMonth() + 1, 1);
            start = (0, meterViews_js_1.dayStart)(month.toISOString().slice(0, 10));
        }
        else
            start += (frequency === 'daily' ? 1 : 7) * meterViews_js_1.dayMs;
    }
    return start + offset;
}
function reportWindow(at, frequency) {
    const end = (0, meterViews_js_1.dayStart)((0, meterViews_js_1.lagosDay)(at));
    const to = (0, meterViews_js_1.lagosDay)(end - meterViews_js_1.dayMs);
    const from = frequency === 'monthly' ? to.slice(0, 7) + '-01'
        : (0, meterViews_js_1.lagosDay)(end - (frequency === 'weekly' ? 7 : 1) * meterViews_js_1.dayMs);
    return { from, to };
}
function allowedSites(profile, access) {
    if (!profile.preferred_site)
        return access.sites;
    return !access.sites || access.sites.includes(profile.preferred_site) ? [profile.preferred_site] : [];
}
