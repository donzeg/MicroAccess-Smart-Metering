"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildReport = buildReport;
const access_js_1 = require("../administration/access.js");
const finance_js_1 = require("../customerPortal/finance.js");
const collections_js_1 = require("../customerPortal/collections.js");
const meterViews_js_1 = require("../customerPortal/meterViews.js");
const alerts_js_1 = require("./alerts.js");
const preferences_js_1 = require("./preferences.js");
const money = (value) => value === null ? 'Pending' : '₦' + value.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const energy = (value) => value === null ? 'Unavailable' : value.toLocaleString('en-NG') + ' kWh';
async function buildReport(app, pool, access, profile, schedule, at, origin, event, billId) {
    const { topic, frequency } = schedule;
    const range = (0, preferences_js_1.reportWindow)(frequency === 'weekly' && !event
        ? (0, meterViews_js_1.dayStart)((0, meterViews_js_1.lagosDay)(at)) - ((new Date((0, meterViews_js_1.lagosDay)(at)).getUTCDay() + 6) % 7) * meterViews_js_1.dayMs : at, frequency);
    const sites = (0, preferences_js_1.allowedSites)(profile, access);
    const service = app.steamaOperationsService;
    const report = {
        title: preferences_js_1.topics[topic][0], period: range.from + ' – ' + range.to + ' · WAT', lines: [], charts: [], href: ''
    };
    const { lines, charts } = report;
    if (sites && ['collections', 'health', 'fault', 'tamper', 'offline', 'digest'].includes(topic))
        lines.push('Sites · ' + sites.join(', '));
    const query = '?' + new URLSearchParams({ ...range, period: 'daily' });
    const current = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' }) + ' WAT';
    const link = (href) => { report.href = origin + href; };
    if (event) {
        report.period = current;
        lines.push(event.severity + ' · ' + event.label, event.details);
        link(event.href);
        return report;
    }
    if (['tamper', 'offline', 'fault', 'invalid', 'digest', 'health', 'executive'].includes(topic)) {
        const observed = await (0, alerts_js_1.observe)(app, access, topic === 'executive' ? { ...profile, preferred_site: null } : profile);
        const events = Object.values(observed.events).filter(e => ['digest', 'health', 'executive'].includes(topic) || e.topic === topic);
        if (topic !== 'executive')
            report.period = current;
        if (topic === 'health' || topic === 'digest')
            lines.push(...observed.lines);
        if (topic === 'digest' || topic === 'executive') {
            const scope = topic === 'executive' ? access.sites : sites;
            if ((0, access_js_1.can)(access, 'payments', 'approver', 'management')) {
                const { rows } = await pool.query(`SELECT count(*)::int AS count FROM msm_customer_orders
          WHERE ($1::text[] IS NULL OR lower(site_name)=ANY($1)) AND
          (status='credit_review' OR (paid_at<now()-interval '15 minutes' AND status IN ('paid','posting')))`, [scope]);
                if (rows[0].count)
                    lines.push('Payments requiring credit review · ' + rows[0].count);
            }
            if ((0, access_js_1.can)(access, 'support', 'operator', 'management')) {
                const { rows } = await pool.query(`SELECT count(*)::int AS count FROM msm_customer_meters
          WHERE active AND readings_delayed AND ($1::text[] IS NULL OR lower(site_name)=ANY($1))`, [scope]);
                if (rows[0].count)
                    lines.push('Delayed readings · ' + rows[0].count);
            }
        }
        lines.push('Active critical alerts · ' + events.length, ...events.map(e => e.label + ' · ' + e.details), ...observed.warnings);
        if (topic === 'executive')
            lines.push(...observed.lines.filter(l => l.includes(' · ')));
        if (topic === 'invalid')
            link('/provider-intelligence?payment=all');
        else if (topic === 'digest')
            link(access.owner && !access.sites ? '/alerts' : '/prepaid-purchases?view=alerts');
        else
            link(access.owner && !access.sites ? '/meters' : '/profile');
        if (topic === 'health' && !sites) {
            const status = await service.getArchiveStatus().catch(() => null);
            if (status?.state === 'failed')
                lines.push('Latest provider sync failed · ' + (status.lastErrorCode ?? 'Review provider status'));
            else if (!status)
                lines.push('Provider sync status unavailable');
        }
        if (topic === 'health' && observed.lines.length) {
            const inventory = await service.getOverview();
            const meters = inventory.meters.filter(m => !sites || sites.includes(m.siteName.toLowerCase()));
            charts.push({ label: 'Meter connectivity', values: ['online', 'offline', 'never_online', 'unknown'].map(state => [state.replace('_', ' '), meters.filter(m => m.connectivity === state).length]) });
        }
    }
    if (topic === 'revenue' || topic === 'executive' || topic === 'floors') {
        const usage = await service.getUsagePerformance('daily', false, range);
        const s = usage.summary;
        const grid = usage.sourceTopology.gridSourceIncludesGenerator ? 'AEDC / generator' : 'AEDC';
        if (topic !== 'floors') {
            lines.push('Energy used · ' + energy(s.sourceKwh) + ' · ' + money(s.sourceValueNgn), 'Solar · ' + energy(s.solarKwh) + ' · ' + money(s.solarValueNgn), grid + ' · ' + energy(s.gridKwh) + ' · ' + money(s.gridValueNgn), 'Generator · ' + energy(s.generatorKwh) + ' · ' + money(s.generatorValueNgn), 'Estimated operating profit · ' + money(s.estimatedOperatingProfitNgn), 'Customer usage · ' + energy(s.customerKwh) + ' · ' + money(s.customerValueNgn), 'Usage gap · ' + energy(s.differenceKwh) + ' · ' + money(s.differenceNgn), 'Coverage · ' + s.coveragePercent + '% · ' + s.reportingMeters + ' of ' + usage.customerMeters.length + ' customer meters');
            if (s.unpricedKwh)
                lines.push('Unpriced consumption · ' + energy(s.unpricedKwh));
            const sources = [];
            if (s.solarKwh !== null)
                sources.push(['Solar', s.solarKwh]);
            if (s.gridKwh !== null)
                sources.push([grid, s.gridKwh]);
            if (s.generatorKwh !== null)
                sources.push(['Generator', s.generatorKwh]);
            charts.push({ label: 'Energy by source (kWh)', values: sources }, { label: 'Recorded usage (kWh)', values: [['Supply', s.sourceKwh], ['Customers', s.customerKwh]]
                    .filter((entry) => entry[1] !== null) });
            link('/revenue-costs' + query);
        }
        else {
            const earlier = { from: (0, meterViews_js_1.lagosDay)((0, meterViews_js_1.dayStart)(range.from) - 7 * meterViews_js_1.dayMs), to: (0, meterViews_js_1.lagosDay)((0, meterViews_js_1.dayStart)(range.to) - 7 * meterViews_js_1.dayMs) };
            const [floors, previous, priorUsage] = await Promise.all([
                service.getFloorAnalysis('daily', false, range), service.getFloorAnalysis('daily', false, earlier),
                service.getUsagePerformance('daily', false, earlier)
            ]);
            const ranked = floors.floors.filter(f => f.reportingPositionCount).sort((a, b) => b.usageKwh - a.usageKwh);
            for (const floor of ranked) {
                const prior = previous.floors.find(f => f.key === floor.key && f.reportingPositionCount);
                lines.push(floor.label + ' · ' + energy(floor.usageKwh) + ' · ' + floor.coveragePercent + '% coverage' +
                    (prior ? ' · Prior week ' + energy(prior.usageKwh) : ''));
            }
            const customers = usage.customerMeters.filter(m => m.usageKwh !== null);
            lines.push('Reporting customer meters · ' + customers.length + ' of ' + usage.customerMeters.length);
            for (const customer of customers) {
                const prior = priorUsage.customerMeters.find(m => m.providerId === customer.providerId);
                if (!prior?.usageKwh || customer.usageKwh < prior.usageKwh * 1.5)
                    continue;
                lines.push('Review meter ' + customer.meterNumber + ' · ' + energy(customer.usageKwh) + ' vs ' + energy(prior.usageKwh) + ' last week');
            }
            charts.push({ label: 'Floor usage (kWh)', values: ranked.map(f => [f.label, f.usageKwh]) }, { label: 'Highest customer usage (kWh)', values: customers.slice(0, 5).map(m => [m.meterNumber, m.usageKwh]) });
            link('/floors' + query);
        }
    }
    if (topic === 'energy' || topic === 'executive') {
        const mix = await service.getEnergyMix('daily', false, range);
        const s = mix.summary;
        const grid = mix.sourceTopology.sharedSupplyLabel;
        if (s.totalKwh > 0) {
            lines.push('Solar · ' + s.solarPercent + '% · Target ' + mix.target.solarMinimumPercent + '–' + mix.target.solarMaximumPercent + '%', grid + ' · ' + s.gridPercent + '%', 'Solar during ' + grid + ' hours · ' + (s.solarVsGrid.solarPercent ?? 'Unavailable') +
                (s.solarVsGrid.solarPercent === null ? '' : '%'));
            if (s.generatorConfigured)
                lines.push('Generator · ' + s.generatorPercent + '%');
            if (topic === 'energy')
                charts.push({ label: 'Source shares (%)', values: [['Solar', s.solarPercent], [grid, s.gridPercent],
                        ...(s.generatorConfigured ? [['Generator', s.generatorPercent]] : [])] }, { label: 'Daily supply (kWh)', values: mix.buckets.filter(b => b.matchedIntervals > 0).map(b => [b.label, b.totalKwh]) });
        }
        else
            lines.push('No positive supply recorded for this period.');
        lines.push('Reading coverage · ' + s.coveragePercent + '%', ...mix.warnings);
        link('/energy-mix' + query);
    }
    if (topic === 'collections' || topic === 'executive') {
        const ledger = await (0, collections_js_1.readCollections)(pool, topic === 'executive' ? access.sites : sites, { ...range, page: 1, limit: 0, group: 'day' });
        const s = ledger.summary;
        lines.push('Cash collections · ' + s.payments + ' confirmed payments · ' + money(s.grossKobo / 100), 'Refunds · ' + money(s.refundedKobo / 100), 'Net collections · ' + money(s.netKobo / 100), 'Awaiting credit · ' + s.awaitingCredit);
        charts.push({ label: 'Collections (NGN)', values: [['Received', s.grossKobo / 100], ['Refunds', s.refundedKobo / 100]] });
        if (topic === 'collections') {
            const mismatch = await pool.query(`SELECT count(DISTINCT o.id)::int AS count FROM msm_customer_orders o
        JOIN msm_portal_bank_entries b ON ${finance_js_1.bankOrderMatch}
        WHERE o.paid_at >= $1 AND o.paid_at < $2 AND ($3::text[] IS NULL OR lower(o.site_name)=ANY($3))
        AND (o.amount_kobo<>b.amount_kobo OR regexp_replace(lower(o.transfer_payer),'[^[:alnum:]]','','g')
        <>regexp_replace(lower(b.payer),'[^[:alnum:]]','','g'))`, [new Date((0, meterViews_js_1.dayStart)(range.from)), new Date((0, meterViews_js_1.dayStart)(range.to) + meterViews_js_1.dayMs), sites]);
            lines.push('Bank mismatches · ' + mismatch.rows[0].count);
            charts.push({ label: 'Daily receipts (NGN)', values: ledger.series.map(b => [String(b.start).slice(0, 10), b.grossKobo / 100]) });
            link('/prepaid-purchases?view=collections&' + new URLSearchParams(range));
        }
        else
            link('/executive' + query);
    }
    if (topic === 'bills') {
        const bills = (await app.aedcBillService.list(120)).filter(b => billId ? b.id === billId
            : frequency === 'recorded' || (b.billingPeriodEnd >= range.from && b.billingPeriodEnd <= range.to));
        if (frequency === 'recorded')
            report.period = 'Latest recorded bill';
        if (!bills.length)
            lines.push('No AEDC bills recorded for this period.');
        for (const bill of frequency === 'recorded' ? bills.slice(0, 1) : bills) {
            lines.push(bill.billNumber + ' · ' + bill.billingPeriodStart + ' – ' + bill.billingPeriodEnd, 'Billed · ' + energy(bill.billedUnitsKwh) + ' · Charges ' + money(bill.currentBillNgn), 'Amount due · ' + money(bill.totalAmountDueNgn));
            const mix = await service.getEnergyMix('daily', false, { from: bill.billingPeriodStart, to: bill.billingPeriodEnd }).catch(() => null);
            if (mix && !mix.sourceTopology.gridSourceIncludesGenerator && mix.summary.coveragePercent === 100 &&
                mix.buckets.every(b => b.sourceReadings.grid)) {
                lines.push('Grid readings · ' + energy(mix.summary.gridKwh) + ' · Difference ' + energy(bill.billedUnitsKwh - mix.summary.gridKwh));
            }
            else
                lines.push('Grid comparison pending independent readings with full coverage.');
        }
        link('/aedc-bills');
    }
    report.charts = charts.filter(c => c.values.length > 0);
    return report;
}
