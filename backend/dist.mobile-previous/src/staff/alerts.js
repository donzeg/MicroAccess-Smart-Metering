"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentIncident = paymentIncident;
exports.observe = observe;
const access_js_1 = require("../administration/access.js");
const preferences_js_1 = require("./preferences.js");
function paymentIncident(payment) {
    const customer = payment.customerName || payment.customerId || 'Customer unknown';
    const amount = payment.amount ? [payment.currency, payment.amount].filter(Boolean).join(' ') : 'Amount unavailable';
    const date = payment.timestamp ? new Date(payment.timestamp).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' }) + ' WAT' : 'Time unavailable';
    const meter = payment.meterNumber ? 'Assigned meter ' + payment.meterNumber : 'Unmatched — needs review';
    const site = payment.site || 'Site unknown';
    return {
        topic: 'invalid', site, label: 'Invalid provider payment', severity: 'Critical',
        details: [customer, site, meter, amount, payment.reference || 'Reference unavailable', date, payment.reason].join(' · '),
        href: '/provider-intelligence?payment=' + encodeURIComponent(payment.id)
    };
}
async function observe(app, access, profile, immediate = false) {
    const sites = (0, preferences_js_1.allowedSites)(profile, access);
    const topics = (0, preferences_js_1.availableTopics)(access);
    const events = {};
    const checked = new Set();
    const warnings = [];
    const lines = [];
    const inventoryAccess = (0, access_js_1.can)(access, 'operator', 'management');
    const overview = inventoryAccess ? await app.steamaOperationsService?.getOverview().catch(() => null) : null;
    if (inventoryAccess && !overview)
        warnings.push('Meter inventory unavailable');
    if (overview) {
        const meters = overview.meters.filter(m => (0, access_js_1.seesSite)({ ...access, sites }, m.siteName));
        const counts = { online: 0, offline: 0, never_online: 0, unknown: 0 };
        for (const meter of meters) {
            counts[meter.connectivity]++;
            const site = meter.siteName || 'Unassigned site';
            const details = site + ' · Meter ' + meter.meterNumber;
            const href = '/meters/' + encodeURIComponent(meter.providerId);
            const id = meter.providerId;
            for (const [topic, active, label] of [
                ['tamper', meter.lidTamper, 'Tamper indicator'],
                ['fault', meter.criticalError, 'Critical meter fault'],
                ['offline', meter.connectivity === 'unknown' ? null : meter.connectivity === 'never_online', 'Meter never online']
            ]) {
                if (!topics.includes(topic) || active === null)
                    continue;
                const key = topic + ':' + id;
                checked.add(key);
                if (active)
                    events[key] = { topic, site, label, details, href, severity: 'Critical' };
            }
        }
        lines.push('Meters online ' + counts.online + ' of ' + meters.length, 'Offline ' + counts.offline + ' · Never online ' + counts.never_online + ' · Unknown ' + counts.unknown, 'Missing readings ' + meters.filter(m => !m.lastReadingAt).length, 'Last inventory check ' + overview.dataSource.retrievedAt);
        if (!sites && access.owner)
            for (const item of overview.exceptions) {
                if (item.key !== 'safety' && item.key !== 'never_online')
                    lines.push(item.label + ' · ' + item.count + ' · ' + item.action);
            }
    }
    if (topics.includes('invalid') && (!immediate || profile.subscriptions.invalid?.frequency === 'immediate')) {
        const service = app.steamaIntelligenceService;
        const payments = await service?.getInvalidPayments().catch(() => null);
        if (payments) {
            for (const key of Object.keys(profile.incidents)) {
                if (key.startsWith('invalid:'))
                    checked.add(key);
            }
            for (const payment of payments) {
                const key = 'invalid:' + payment.id;
                events[key] = paymentIncident(payment);
                checked.add(key);
            }
        }
        else
            warnings.push('Payment verification unavailable');
        if (!immediate) {
            const snapshot = await service?.getSnapshot(false, 30).catch(() => null);
            if (snapshot?.summary.providerAlerts)
                lines.push('Provider alerts ' + snapshot.summary.providerAlerts);
            if (snapshot?.summary.resourcesUnavailable)
                warnings.push('Provider resources unavailable ' + snapshot.summary.resourcesUnavailable);
        }
    }
    if (!immediate && !sites && access.owner) {
        const mix = await app.steamaOperationsService?.getEnergyMix('hourly').catch(() => null);
        if (!mix)
            warnings.push('Energy status unavailable');
        else {
            if (mix.summary.targetStatus === 'below_target')
                lines.push('Solar below target · ' + mix.summary.solarPercent + '%');
            if (mix.sourceTopology.generatorMeterStatus === 'unconfigured')
                lines.push('Dedicated generator meter pending');
        }
    }
    return { events, checked, warnings, lines };
}
