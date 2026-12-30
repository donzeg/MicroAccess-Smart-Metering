"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SteamaIntelligenceService = void 0;
const invalidPayments_js_1 = require("./invalidPayments.js");
const steamaReadOnlyClient_js_1 = require("./steamaReadOnlyClient.js");
const ROOT_RESOURCES = [
    { key: 'account', label: 'Service account scope', category: 'scope', path: '/my-account/' },
    { key: 'projects', label: 'Projects', category: 'scope', path: '/projects/' },
    { key: 'sites', label: 'Sites', category: 'topology', path: '/sites/' },
    { key: 'utilities', label: 'Utilities', category: 'energy', path: '/utilities/' },
    { key: 'alerts', label: 'Provider alerts', category: 'connectivity', path: '/alerts/' },
    { key: 'dlmsEvents', label: 'DLMS event logs', category: 'connectivity', path: '/dlms-event-logs/' },
    { key: 'gateways', label: 'Communications gateways', category: 'connectivity', path: '/bitharvesters/' },
    { key: 'communicationMethods', label: 'Communication methods', category: 'reference', path: '/communications/methods/' },
    { key: 'networkProviders', label: 'Network providers', category: 'reference', path: '/network/providers/' },
    { key: 'feeders', label: 'Feeders', category: 'topology', path: '/feeders/' },
    { key: 'inverters', label: 'Inverters', category: 'topology', path: '/inverters/' },
    { key: 'tags', label: 'Tags', category: 'reference', path: '/tags/' },
    { key: 'manufacturers', label: 'Meter manufacturers', category: 'reference', path: '/meters/manufacturers/' },
    { key: 'oems', label: 'Meter OEMs', category: 'reference', path: '/meter-original-equipment-manufacturers/' },
    { key: 'reports', label: 'Provider reports', category: 'reporting', path: '/reports/' },
    { key: 'stats', label: 'Provider statistics', category: 'reporting', path: '/stats/' },
    { key: 'invalidPayments', label: 'Invalid payments', category: 'finance', path: '/payments/invalid/' },
    { key: 'paymentTransactions', label: 'Payment transactions', category: 'finance', path: '/transactions/', query: { category: 'PAY' } },
    { key: 'usageTransactions', label: 'Usage-charge transactions', category: 'finance', path: '/transactions/', query: { category: 'UCH' } },
    { key: 'messages', label: 'Message directories', category: 'reference', path: '/messages/' }
];
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const recordsFrom = (payload) => {
    if (Array.isArray(payload))
        return payload.filter(isRecord);
    if (!isRecord(payload))
        return [];
    if (Array.isArray(payload.results))
        return payload.results.filter(isRecord);
    return [payload];
};
const stringValue = (value) => typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
const booleanValue = (value) => {
    if (typeof value === 'boolean')
        return value;
    if (value === 1 || value === '1' || value === 'true')
        return true;
    if (value === 0 || value === '0' || value === 'false')
        return false;
    return null;
};
const idValue = (record) => {
    const direct = stringValue(record.id ?? record.pk);
    if (direct)
        return direct;
    const url = stringValue(record.url);
    return url.match(/\/([^/]+)\/?$/)?.[1] ?? '';
};
const displayLabel = (record) => {
    for (const key of ['name', 'reference', 'display_name', 'site_name', 'username', 'id']) {
        const value = stringValue(record[key]);
        if (value)
            return value;
    }
    return '';
};
const stateFor = (records) => records.length > 0 ? 'available' : 'empty';
const latestSeriesRecord = (records) => {
    const dated = records
        .map((record) => ({ record, timestamp: stringValue(record.timestamp ?? record.generated_at) }))
        .filter((item) => item.timestamp && Number.isFinite(new Date(item.timestamp).getTime()))
        .sort((left, right) => left.timestamp.localeCompare(right.timestamp));
    return dated.at(-1)?.record ?? records.at(-1) ?? null;
};
const sanitizedLatestValues = (record) => {
    if (!record)
        return {};
    const values = {};
    for (const [key, value] of Object.entries(record)) {
        if (['url', 'customer', 'customer_url', 'raw_input', 'raw_message'].includes(key))
            continue;
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null) {
            values[key] = value;
        }
    }
    return values;
};
const providerErrorCode = (error) => error instanceof steamaReadOnlyClient_js_1.SteamaReadOnlyError
    ? `${error.code}_${error.status ?? 'none'}`
    : error instanceof Error ? error.message.split(':')[0] : 'provider_request_failed';
class SteamaIntelligenceService {
    client;
    operations;
    cacheTtlMs;
    pool;
    cached = new Map();
    inFlight = new Map();
    constructor(client, operations, cacheTtlMs = 10 * 60_000, pool) {
        this.client = client;
        this.operations = operations;
        this.cacheTtlMs = cacheTtlMs;
        this.pool = pool;
    }
    paymentRequest;
    paymentExpiry = 0;
    getInvalidPayments(forceRefresh = false) {
        if (this.paymentRequest && (!this.paymentExpiry || (!forceRefresh && this.paymentExpiry > Date.now()))) {
            return this.paymentRequest;
        }
        this.paymentExpiry = 0;
        this.paymentRequest = (0, invalidPayments_js_1.readInvalidPayments)(this.client, this.pool).finally(() => {
            this.paymentExpiry = Date.now() + 45_000;
        });
        return this.paymentRequest;
    }
    async preparePaymentTest(input) {
        const overview = await this.operations.getOverview(false);
        const customer = overview.customers.find((item) => item.providerId === input.customerId);
        const checks = [
            {
                key: 'customer_observed',
                passed: Boolean(customer),
                message: customer
                    ? `Customer ${customer.displayName} is present in the observed SteamaCo tenant.`
                    : 'The named customer is not present in the currently observed SteamaCo tenant.'
            },
            {
                key: 'reference_is_test_scoped',
                passed: input.reference.startsWith('MSM-TEST-'),
                message: input.reference.startsWith('MSM-TEST-')
                    ? 'The reference is visibly scoped as a controlled test.'
                    : 'Use a unique reference beginning with MSM-TEST-.'
            },
            {
                key: 'amount_is_positive',
                passed: input.amountNgn > 0,
                message: input.amountNgn > 0 ? 'The credit amount is positive.' : 'The credit amount must be positive.'
            },
            {
                key: 'amount_is_low_value',
                passed: input.amountNgn <= 1_000,
                message: input.amountNgn <= 1_000
                    ? 'The amount is within the controlled low-value test ceiling of NGN 1,000.'
                    : 'The amount exceeds the controlled low-value test ceiling of NGN 1,000.'
            },
            {
                key: 'balance_baseline_matches',
                passed: customer?.accountBalance !== null && customer?.accountBalance !== undefined
                    ? Math.abs(customer.accountBalance - input.expectedStartingBalanceNgn) < 0.01
                    : false,
                message: customer?.accountBalance !== null && customer?.accountBalance !== undefined
                    ? `Observed balance is NGN ${customer.accountBalance.toFixed(2)}; expected baseline is NGN ${input.expectedStartingBalanceNgn.toFixed(2)}.`
                    : 'A current provider balance was not available for baseline confirmation.'
            },
            {
                key: 'approval_reference_present',
                passed: input.approvalReference.trim().length >= 3,
                message: input.approvalReference.trim().length >= 3
                    ? 'An approval reference has been recorded.'
                    : 'A named approval reference is required before execution can be considered.'
            }
        ];
        return {
            preparedAt: new Date().toISOString(),
            executable: false,
            readyForApproval: checks.every((check) => check.passed),
            customer: {
                providerId: input.customerId,
                displayName: customer?.displayName ?? null,
                currentBalanceNgn: customer?.accountBalance ?? null,
                existsInObservedTenant: Boolean(customer)
            },
            checks,
            requestPreview: {
                method: 'POST',
                path: `/customers/${encodeURIComponent(input.customerId)}/transactions/`,
                body: { amount: input.amountNgn.toFixed(2), category: 'PAY', reference: input.reference }
            },
            nextStep: 'Review this preparation with the named approver. A separate implementation and explicit execution authorization are still required.'
        };
    }
    async getSnapshot(forceRefresh = false, days = 30) {
        const windowDays = Math.max(1, Math.min(days, 366));
        const now = Date.now();
        const cached = this.cached.get(windowDays);
        if (!forceRefresh && cached && cached.expiresAt > now) {
            const payments = await this.getInvalidPayments().catch(() => null);
            const finance = cached.value.energyAndFinance;
            const resources = cached.value.resources.map(resource => resource.key === 'invalidPayments'
                ? { ...resource, state: payments ? (payments.length ? 'available' : 'empty') : 'unavailable',
                    recordCount: payments?.length ?? 0, errorCode: payments ? null : 'invalid_payments_unavailable' }
                : resource);
            return { ...cached.value, dataSource: { ...cached.value.dataSource, cached: true }, resources,
                summary: { ...cached.value.summary, invalidPayments: payments?.length ?? 0,
                    resourcesAvailable: resources.filter(r => r.state === 'available').length,
                    resourcesEmpty: resources.filter(r => r.state === 'empty').length,
                    resourcesUnavailable: resources.filter(r => r.state === 'unavailable').length },
                energyAndFinance: { ...finance, invalidPaymentCount: payments?.length ?? 0, invalidPayments: payments ?? [] } };
        }
        const active = this.inFlight.get(windowDays);
        if (active)
            return active;
        const request = this.buildSnapshot(forceRefresh, windowDays);
        this.inFlight.set(windowDays, request);
        try {
            const value = await request;
            const completedAt = Date.now();
            for (const [key, entry] of this.cached) {
                if (entry.expiresAt <= completedAt)
                    this.cached.delete(key);
            }
            this.cached.delete(windowDays);
            this.cached.set(windowDays, { value, expiresAt: completedAt + this.cacheTtlMs });
            const oldest = this.cached.keys().next().value;
            if (this.cached.size > 12 && oldest !== undefined)
                this.cached.delete(oldest);
            return value;
        }
        finally {
            this.inFlight.delete(windowDays);
        }
    }
    async buildSnapshot(forceRefresh, days) {
        const to = new Date();
        const from = new Date(to.getTime() - days * 86_400_000);
        const range = { from: from.toISOString(), to: to.toISOString(), timezone: 'Africa/Lagos' };
        const [overview, rootResults, payments] = await Promise.all([
            this.operations.getOverview(forceRefresh),
            Promise.all(ROOT_RESOURCES.filter(item => item.key !== 'invalidPayments').map(definition => this.loadResource(definition))),
            this.getInvalidPayments(forceRefresh).catch(() => null)
        ]);
        const invalidResource = ROOT_RESOURCES.find(item => item.key === 'invalidPayments');
        rootResults.push({ records: [], evidence: { ...invalidResource, recordCount: payments?.length ?? 0, sampleLabels: [],
                state: payments ? payments.length ? 'available' : 'empty' : 'unavailable',
                errorCode: payments ? null : 'invalid_payments_unavailable' } });
        const byKey = new Map(rootResults.map((result) => [result.evidence.key, result]));
        const sites = byKey.get('sites')?.records ?? [];
        const siteSeriesDefinitions = sites.flatMap((site) => {
            const siteId = idValue(site);
            if (!siteId)
                return [];
            return [
                ['onlineMeters', 'Online meter counts', `/sites/${siteId}/online-meters-counts/`, 'DAY'],
                ['communications', 'Communications activity', `/sites/${siteId}/comms/`, 'DAY'],
                ['gridMetrics', 'Grid reliability metrics', `/sites/${siteId}/grid-metrics/`, 'DAY'],
                ['paymentCounts', 'Payment counts', `/sites/${siteId}/paymentcounts/`, 'DAY'],
                ['residualBalance', 'Residual energy balance', `/sites/${siteId}/residual-energy-balance/`, 'DAY'],
                ['residualBalanceKwh', 'Residual energy balance kWh', `/sites/${siteId}/residual-energy-balance-kwh/`, 'DAY'],
                ['responseEfficiency', 'Response efficiency', `/sites/${siteId}/response-efficiency/`, 'DAY'],
                ['providerRevenue', 'Provider revenue', `/sites/${siteId}/revenue/`, 'DAY'],
                ['siteForecast', 'Latest site forecast', `/sites/${siteId}/forecasts/latest/`, 'DAY']
            ].map(([key, label, path, dataType]) => ({ key: `${key}:${siteId}`, label, path, dataType }));
        });
        const globalSeriesDefinitions = [
            { key: 'importEnergy', label: 'Import energy', path: '/stats/import-energy/', dataType: 'DAY' },
            { key: 'reactiveEnergy', label: 'Reactive energy', path: '/stats/reactive-energy/', dataType: 'DAY' }
        ];
        const availabilityTargets = overview.meters
            .filter((meter) => meter.connectivity !== 'online' || ['grid_source', 'solar_source', 'generator_source'].includes(meter.operationalRole))
            .slice(0, 50);
        const [series, availability] = await Promise.all([
            Promise.all([...siteSeriesDefinitions, ...globalSeriesDefinitions].map((definition) => this.loadSeries(definition.key, definition.label, definition.path, range.from, range.to, definition.dataType))),
            Promise.all(availabilityTargets.map((meter) => this.loadSeries(`availability:${meter.providerId}`, `${meter.meterNumber || meter.name} availability`, `/meters/${meter.providerId}/availability-hours/`, range.from, range.to, 'DAY')))
        ]);
        const assessments = overview.meters.map((meter) => {
            const issues = [];
            if (!meter.assigned)
                issues.push('unassigned');
            if (meter.operationalRole === 'unknown')
                issues.push('unclassified_role');
            if (meter.connectivity === 'never_online')
                issues.push('never_online');
            else if (meter.connectivity !== 'online')
                issues.push('stale_or_offline');
            if (!meter.lastReadingAt || meter.latestReadingKwh === null)
                issues.push('missing_reading');
            if (!meter.communicationMethod)
                issues.push('missing_communication_method');
            if (!meter.simProvider)
                issues.push('missing_network_provider');
            return {
                providerId: meter.providerId,
                meterNumber: meter.meterNumber,
                name: meter.name,
                customerName: meter.customerName,
                operationalRole: meter.operationalRole,
                connectivity: meter.connectivity,
                readiness: issues.length === 0 ? 'ready_for_observation' : 'needs_attention',
                issues
            };
        });
        const account = byKey.get('account')?.records[0] ?? {};
        const resources = rootResults.map((result) => result.evidence);
        const resourceCount = (key) => byKey.get(key)?.evidence.recordCount ?? 0;
        const labelsFor = (key) => byKey.get(key)?.evidence.sampleLabels ?? [];
        const providerReports = (byKey.get('reports')?.records ?? []).map((record) => ({
            id: idValue(record),
            name: stringValue(record.name) || 'Unnamed provider report',
            reportType: stringValue(record.report_type) || 'unspecified',
            author: stringValue(record.author) || null
        }));
        const snapshot = {
            dataSource: {
                provider: 'SteamaCo', mode: 'live_read_only', retrievedAt: new Date().toISOString(), range, cached: false
            },
            scope: {
                companyName: displayLabel(isRecord(account.company_obj) ? account.company_obj : account) || null,
                currency: stringValue(account.default_currency) || null,
                capabilities: {
                    canRead: booleanValue(account.can_read),
                    canCreate: booleanValue(account.can_create),
                    canEdit: booleanValue(account.can_edit),
                    canReport: booleanValue(account.can_report),
                    canMessage: booleanValue(account.can_message),
                    canManageAccounts: booleanValue(account.can_manage_accounts),
                    canSendUnsafeCommands: booleanValue(account.can_send_unsafe_commands)
                }
            },
            summary: {
                resourcesChecked: resources.length,
                resourcesAvailable: resources.filter((item) => item.state === 'available').length,
                resourcesEmpty: resources.filter((item) => item.state === 'empty').length,
                resourcesUnavailable: resources.filter((item) => item.state === 'unavailable').length,
                metersObserved: overview.meters.length,
                metersOnline: overview.meters.filter((meter) => meter.connectivity === 'online').length,
                metersNeverOnline: overview.meters.filter((meter) => meter.connectivity === 'never_online').length,
                metersNeedingOnboardingAttention: assessments.filter((item) => item.readiness === 'needs_attention').length,
                providerAlerts: resourceCount('alerts'),
                providerReports: resourceCount('reports'),
                invalidPayments: resourceCount('invalidPayments')
            },
            connectivity: {
                communicationMethods: labelsFor('communicationMethods'),
                networkProviders: labelsFor('networkProviders'),
                gatewayCount: resourceCount('gateways'),
                providerAlertCount: resourceCount('alerts'),
                dlmsEventCount: resourceCount('dlmsEvents'),
                availability
            },
            onboarding: {
                readyForObservation: assessments.filter((item) => item.readiness === 'ready_for_observation').length,
                needsAttention: assessments.filter((item) => item.readiness === 'needs_attention').length,
                assessments
            },
            topology: {
                siteCount: resourceCount('sites'), feederCount: resourceCount('feeders'), inverterCount: resourceCount('inverters'),
                utilityCount: resourceCount('utilities'), tagCount: resourceCount('tags'), manufacturerCount: resourceCount('manufacturers'),
                oemCount: resourceCount('oems')
            },
            energyAndFinance: {
                series,
                providerReports,
                providerReportCount: resourceCount('reports'),
                invalidPaymentCount: resourceCount('invalidPayments'),
                invalidPayments: payments ?? [],
                paymentTransactionCount: resourceCount('paymentTransactions'),
                usageChargeTransactionCount: resourceCount('usageTransactions')
            },
            resources,
            writeReadiness: {
                providerWritesEnabled: false,
                paymentPosting: 'disabled_pending_named_test',
                messaging: 'disabled_pending_consent_and_delivery_contract',
                configuration: 'disabled_pending_approval_and_audit',
                deviceCommands: 'disabled_pending_named_device_and_rollback'
            },
            warnings: [
                ...overview.warnings,
                ...resources.filter((item) => item.state === 'unavailable').map((item) => `${item.label} is unavailable to the current tenant or request contract.`),
                'Provider writes remain disabled. This page is an evidence and readiness view only.'
            ]
        };
        return snapshot;
    }
    async loadResource(definition) {
        try {
            const payload = await this.client.request({
                path: definition.path,
                query: { page_size: 500, ...definition.query }
            });
            const records = recordsFrom(payload);
            return {
                records,
                evidence: {
                    ...definition,
                    state: stateFor(records),
                    recordCount: records.length,
                    sampleLabels: records.map(displayLabel).filter(Boolean).slice(0, 8),
                    errorCode: null
                }
            };
        }
        catch (error) {
            return {
                records: [],
                evidence: {
                    ...definition,
                    state: 'unavailable', recordCount: 0, sampleLabels: [],
                    errorCode: providerErrorCode(error)
                }
            };
        }
    }
    async loadSeries(key, label, path, from, to, dataType) {
        try {
            const payload = await this.client.request({
                path,
                query: { start_time: from, end_time: to, resolution: 'daily', data_type: dataType, page_size: 1000 }
            });
            const records = recordsFrom(payload);
            const latest = latestSeriesRecord(records);
            return {
                key, label, path, state: stateFor(records), pointCount: records.length,
                latestTimestamp: latest ? stringValue(latest.timestamp ?? latest.generated_at) || null : null,
                latestValues: sanitizedLatestValues(latest), errorCode: null
            };
        }
        catch (error) {
            if (key.startsWith('siteForecast:') && error instanceof steamaReadOnlyClient_js_1.SteamaReadOnlyError && error.status === 404) {
                return {
                    key, label, path, state: 'empty', pointCount: 0, latestTimestamp: null, latestValues: {}, errorCode: null
                };
            }
            return {
                key, label, path, state: 'unavailable', pointCount: 0, latestTimestamp: null, latestValues: {},
                errorCode: providerErrorCode(error)
            };
        }
    }
}
exports.SteamaIntelligenceService = SteamaIntelligenceService;
