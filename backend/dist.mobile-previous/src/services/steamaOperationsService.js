"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SteamaOperationsService = void 0;
const usagePerformance_js_1 = require("./usagePerformance.js");
const node_crypto_1 = require("node:crypto");
const prepaidReference_js_1 = require("../utils/prepaidReference.js");
const steamaReadOnlyClient_js_1 = require("./steamaReadOnlyClient.js");
const inMemoryFloorTenancyRepository_js_1 = require("../repositories/inMemoryFloorTenancyRepository.js");
const inMemoryTariffRepository_js_1 = require("../repositories/inMemoryTariffRepository.js");
const registerUsageRecovery_js_1 = require("./registerUsageRecovery.js");
const HOUR_MS = 3_600_000;
const LAGOS_UTC_OFFSET_MS = HOUR_MS;
const SOLAR_TARGET_MINIMUM = 90;
const SOLAR_TARGET_MAXIMUM = 95;
const DIRECTIVE_PAGE_SIZE = 250;
const OVERVIEW_SNAPSHOT_KEY = 'overview-v2';
const ENERGY_MIX_CACHE_TTL_MS = 10 * 60_000;
const TARIFF_SCOPE_KEY = 'na-aka-hub';
const energyMixTargetStatus = (solarPercent) => {
    if (solarPercent === null)
        return 'no_data';
    if (solarPercent < SOLAR_TARGET_MINIMUM)
        return 'below_target';
    if (solarPercent > SOLAR_TARGET_MAXIMUM)
        return 'above_target';
    return 'within_target';
};
const buildPairComparison = (solarIntervals, companionIntervals, configured, rangeStartMs, rangeEndMs) => {
    if (!configured) {
        return {
            configured: false,
            available: false,
            solarKwh: 0,
            companionKwh: 0,
            totalKwh: 0,
            solarPercent: null,
            companionPercent: null,
            matchedActiveIntervals: 0,
            companionActiveIntervals: 0,
            coveragePercent: 0,
            targetStatus: 'no_data'
        };
    }
    const inRange = (key) => {
        const timestamp = new Date(key).getTime();
        return timestamp >= rangeStartMs && timestamp < rangeEndMs;
    };
    const activeKeys = Array.from(companionIntervals.entries())
        .filter(([key, value]) => inRange(key) && value > 0)
        .map(([key]) => key);
    const matchedActiveKeys = activeKeys.filter((key) => solarIntervals.has(key));
    let solarKwh = 0;
    let companionKwh = 0;
    for (const key of matchedActiveKeys) {
        solarKwh += solarIntervals.get(key) ?? 0;
        companionKwh += companionIntervals.get(key) ?? 0;
    }
    solarKwh = roundEnergy(solarKwh);
    companionKwh = roundEnergy(companionKwh);
    const totalKwh = roundEnergy(solarKwh + companionKwh);
    const solarPercent = totalKwh > 0 ? roundPercent((solarKwh / totalKwh) * 100) : null;
    const companionPercent = totalKwh > 0 ? roundPercent((companionKwh / totalKwh) * 100) : null;
    return {
        configured: true,
        available: totalKwh > 0,
        solarKwh,
        companionKwh,
        totalKwh,
        solarPercent,
        companionPercent,
        matchedActiveIntervals: matchedActiveKeys.length,
        companionActiveIntervals: activeKeys.length,
        coveragePercent: activeKeys.length > 0
            ? roundPercent((matchedActiveKeys.length / activeKeys.length) * 100)
            : 0,
        targetStatus: energyMixTargetStatus(solarPercent)
    };
};
const FRESHNESS_LABELS = {
    online: 'Online now',
    under_24_hours: 'Seen within 24 hours',
    one_to_three_days: 'Offline 1–3 days',
    four_to_seven_days: 'Offline 4–7 days',
    eight_to_fourteen_days: 'Offline 8–14 days',
    over_fourteen_days: 'Offline over 14 days',
    never_online: 'Never online',
    unknown: 'Freshness unknown'
};
const SOURCE_AND_BULK_ROLES = [
    'grid_source', 'solar_source', 'generator_source', 'distribution_or_bulk'
];
const ROLE_LABELS = {
    grid_source: 'Grid source',
    solar_source: 'Solar source',
    generator_source: 'Generator source',
    distribution_or_bulk: 'Distribution / bulk',
    customer_load: 'Customer load',
    unknown: 'Unclassified'
};
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const firstValue = (record, keys) => {
    for (const key of keys) {
        const value = record[key];
        if (value !== undefined && value !== null && value !== '') {
            return value;
        }
    }
    return null;
};
const stringValue = (value) => {
    if (typeof value === 'string') {
        return value.trim();
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
    }
    return '';
};
const numberValue = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.trim().length > 0) {
        const parsed = Number(value.replace(/,/g, ''));
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
};
const booleanValue = (value) => {
    if (typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        return value === 1 ? true : value === 0 ? false : null;
    }
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        if (['true', 'yes', 'on', 'online', '1'].includes(normalized)) {
            return true;
        }
        if (['false', 'no', 'off', 'offline', '0'].includes(normalized)) {
            return false;
        }
    }
    return null;
};
const labelValue = (value) => {
    if (isObject(value)) {
        return stringValue(firstValue(value, ['name', 'display_name', 'label', 'reference', 'number', 'id']));
    }
    return stringValue(value);
};
const providerIdValue = (value) => {
    if (isObject(value)) {
        const id = stringValue(firstValue(value, ['id', 'pk', 'provider_id']));
        return id || null;
    }
    const text = stringValue(value);
    if (!text) {
        return null;
    }
    if (/^https?:\/\//i.test(text) || text.startsWith('/')) {
        const match = text.match(/\/(\d+)\/?$/);
        return match?.[1] ?? null;
    }
    return text;
};
const asCollection = (payload) => {
    if (Array.isArray(payload)) {
        const records = payload.filter(isObject);
        return { count: records.length, records };
    }
    if (!isObject(payload)) {
        return { count: 0, records: [] };
    }
    const paginated = payload;
    const records = Array.isArray(paginated.results) ? paginated.results.filter(isObject) : [];
    const count = numberValue(paginated.count) ?? records.length;
    return { count, records };
};
const isoDateValue = (value) => {
    const text = stringValue(value);
    if (!text) {
        return null;
    }
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
};
const freshnessFromDurationText = (text) => {
    const normalized = text.toLowerCase();
    if (normalized.includes('never')) {
        return 'never_online';
    }
    if (normalized.includes('online') && !normalized.includes('offline')) {
        return 'online';
    }
    const dayMatch = normalized.match(/(\d+(?:\.\d+)?)\s*day/);
    if (dayMatch) {
        const days = Number(dayMatch[1]);
        if (days <= 3)
            return 'one_to_three_days';
        if (days <= 7)
            return 'four_to_seven_days';
        if (days <= 14)
            return 'eight_to_fourteen_days';
        return 'over_fourteen_days';
    }
    if (/\b(hour|hours|minute|minutes)\b/.test(normalized)) {
        return 'under_24_hours';
    }
    return null;
};
const classifyFreshness = (connectivity, lastReadingAt, statusText, nowMs) => {
    if (connectivity === 'online')
        return 'online';
    if (connectivity === 'never_online')
        return 'never_online';
    if (lastReadingAt) {
        const hours = Math.max(0, (nowMs - new Date(lastReadingAt).getTime()) / 3_600_000);
        if (hours < 24)
            return 'under_24_hours';
        if (hours <= 72)
            return 'one_to_three_days';
        if (hours <= 168)
            return 'four_to_seven_days';
        if (hours <= 336)
            return 'eight_to_fourteen_days';
        return 'over_fourteen_days';
    }
    return freshnessFromDurationText(statusText) ?? 'unknown';
};
const classifyConnectivity = (record, statusText) => {
    const explicit = booleanValue(firstValue(record, ['is_online', 'online', 'communication_is_online', 'communications_online', 'currently_online']));
    if (explicit === true)
        return 'online';
    const normalized = statusText.toLowerCase();
    if (normalized.includes('never'))
        return 'never_online';
    if (normalized.includes('online') && !normalized.includes('offline'))
        return 'online';
    if (explicit === false || normalized.includes('offline'))
        return 'offline';
    return 'unknown';
};
const classifyRole = (record, assigned, model) => {
    const searchable = [
        stringValue(firstValue(record, ['name', 'reference', 'description', 'label'])),
        stringValue(firstValue(record, ['customer_name', 'assigned_customer_name'])),
        labelValue(firstValue(record, ['tags', 'meter_role', 'role']))
    ]
        .join(' ')
        .toLowerCase();
    if (searchable.includes('solar'))
        return { operationalRole: 'solar_source', roleEvidence: 'provider_label' };
    if (searchable.includes('grid'))
        return { operationalRole: 'grid_source', roleEvidence: 'provider_label' };
    if (searchable.includes('generator') || searchable.includes('genset') || /\bgen\s+(?:bulk|meter)\b/.test(searchable)) {
        return { operationalRole: 'generator_source', roleEvidence: 'provider_label' };
    }
    if (searchable.includes('bulk') || searchable.includes('distribution')) {
        return { operationalRole: 'distribution_or_bulk', roleEvidence: 'provider_label' };
    }
    if (model.toUpperCase() === 'DS3100') {
        return { operationalRole: 'distribution_or_bulk', roleEvidence: 'model_rule' };
    }
    if (model.toUpperCase() === 'DS3600') {
        return { operationalRole: 'customer_load', roleEvidence: 'model_rule' };
    }
    if (assigned)
        return { operationalRole: 'customer_load', roleEvidence: 'assignment' };
    return { operationalRole: 'unknown', roleEvidence: 'unclassified' };
};
const normalizeMeter = (record, nowMs) => {
    const providerId = stringValue(firstValue(record, ['id', 'pk', 'provider_id']));
    const meterNumber = stringValue(firstValue(record, ['reference', 'meter_number', 'number', 'serial_number', 'name']));
    const name = stringValue(firstValue(record, ['name', 'display_name', 'label'])) || meterNumber || `Meter ${providerId}`;
    const model = labelValue(firstValue(record, ['meter_type_name', 'model', 'meter_model', 'meter_type', 'type']));
    const customerRaw = firstValue(record, ['customer', 'assigned_customer', 'customer_id', 'customer_url']);
    const customerId = providerIdValue(customerRaw);
    const customerName = labelValue(firstValue(record, ['customer_name', 'assigned_customer_name'])) ||
        (isObject(customerRaw) ? labelValue(customerRaw) : '') ||
        null;
    const assigned = Boolean(customerId || customerName);
    const statusText = stringValue(firstValue(record, [
        'offline_duration_status',
        'offline_duration',
        'online_status',
        'communication_status',
        'connection_status',
        'status'
    ]));
    const connectivity = classifyConnectivity(record, statusText);
    const lastReadingAt = isoDateValue(firstValue(record, [
        'latest_meter_reading_timestamp',
        'last_meter_reading_timestamp',
        'latest_reading_timestamp',
        'last_reading_at',
        'last_seen_at'
    ]));
    const role = classifyRole(record, assigned, model);
    return {
        providerId,
        meterNumber,
        name,
        model: model || 'Not provided',
        manufacturer: labelValue(firstValue(record, ['manufacturer', 'manufacturer_name', 'oem'])) || 'Not provided',
        siteName: labelValue(firstValue(record, ['site_name', 'site'])) || 'Not provided',
        customerId,
        customerName,
        assigned,
        ...role,
        connectivity,
        connectivityLabel: statusText ||
            (connectivity === 'online'
                ? 'Online'
                : connectivity === 'never_online'
                    ? 'Never online'
                    : connectivity === 'offline'
                        ? 'Offline'
                        : 'Unknown'),
        freshnessBucket: classifyFreshness(connectivity, lastReadingAt, statusText, nowMs),
        lastReadingAt,
        latestReadingKwh: numberValue(firstValue(record, ['latest_meter_reading', 'last_meter_reading', 'latest_reading', 'meter_reading'])),
        relayOn: booleanValue(firstValue(record, ['connection_is_on', 'relay_is_on', 'relay_on'])),
        communicationMethod: labelValue(firstValue(record, [
            'communication_method_name',
            'communication_method',
            'communications_method',
            'comms_type'
        ])) || 'Not provided',
        signalStrength: numberValue(firstValue(record, ['latest_signal_rssi', 'signal_strength', 'signal', 'gsm_signal'])),
        simProvider: labelValue(firstValue(record, ['sim_card_network_provider_name', 'sim_card_provider', 'sim_provider'])) || 'Not provided',
        simIccid: stringValue(firstValue(record, ['sim_card_iccid', 'sim_iccid', 'iccid'])),
        phase: stringValue(firstValue(record, ['phase', 'meter_phase'])) || 'Not provided',
        criticalError: booleanValue(firstValue(record, ['critical_error_reported', 'critical_error', 'has_critical_error'])),
        lidTamper: booleanValue(firstValue(record, ['lid_tamper_detection_reported', 'lid_tamper', 'tamper_detected', 'is_tampered']))
    };
};
const normalizeCustomer = (record, meterNumbersByCustomer) => {
    const firstName = stringValue(firstValue(record, ['first_name', 'firstname']));
    const lastName = stringValue(firstValue(record, ['last_name', 'lastname']));
    const providerId = stringValue(firstValue(record, ['id', 'pk', 'provider_id']));
    const displayName = stringValue(firstValue(record, ['name', 'display_name', 'full_name'])) ||
        [firstName, lastName].filter(Boolean).join(' ') ||
        `Customer ${providerId}`;
    const meterRaw = firstValue(record, ['meter', 'assigned_meter', 'meter_number', 'meter_reference']);
    const observedMeterNumbers = meterNumbersByCustomer.get(providerId) ?? [];
    const providerEnergyBalanceKwh = numberValue(firstValue(record, ['energy_balance', 'energy_balance_kwh']));
    const energyPrice = numberValue(firstValue(record, ['energy_price', 'unit_price']));
    return {
        providerId,
        firstName,
        lastName,
        displayName,
        accountNumber: stringValue(firstValue(record, ['account_number', 'index_number', 'integration_id'])),
        siteName: labelValue(firstValue(record, ['site_name', 'site'])) || 'Not provided',
        assignedMeterNumber: observedMeterNumbers.join(', ') || labelValue(meterRaw) || null,
        accountBalance: numberValue(firstValue(record, ['account_balance', 'balance'])),
        energyBalanceKwh: providerEnergyBalanceKwh,
        providerEnergyBalanceKwh,
        energyBalanceSource: providerEnergyBalanceKwh === null ? 'unavailable' : 'provider',
        energyBalanceRateNgnPerKwh: providerEnergyBalanceKwh === null ? null : energyPrice,
        energyPrice,
        tariffBand: stringValue(firstValue(record, ['service_based_tariff', 'tariff_band'])) || 'Not configured',
        tariffMismatch: false,
        controlType: stringValue(firstValue(record, ['control_type'])) || 'Not provided'
    };
};
const providerTariffConsensus = (customers) => {
    const priced = customers.filter((customer) => customer.energyPrice !== null && Number.isFinite(customer.energyPrice) && customer.energyPrice > 0);
    const groups = new Map();
    for (const customer of priced) {
        const band = customer.tariffBand === 'Not configured' ? 'A' : customer.tariffBand;
        const key = `${customer.energyPrice.toFixed(6)}:${band}`;
        const group = groups.get(key) ?? { rate: customer.energyPrice, band, count: 0 };
        group.count += 1;
        groups.set(key, group);
    }
    const ordered = Array.from(groups.values()).sort((left, right) => right.count - left.count);
    const leader = ordered[0];
    return {
        retailNgnPerKwh: groups.size === 1 ? leader?.rate ?? null : null,
        tariffBand: groups.size === 1 ? leader?.band ?? null : null,
        pricedCustomerCount: priced.length,
        unpricedCustomerCount: Math.max(0, customers.length - priced.length),
        mismatchedCustomerCount: groups.size <= 1 ? 0 : priced.length - (leader?.count ?? 0),
        consistent: groups.size === 1 && priced.length > 0
    };
};
const applyCustomerTariff = (customer, currentTariff) => {
    const rate = customer.energyPrice && customer.energyPrice > 0
        ? customer.energyPrice
        : currentTariff?.retailNgnPerKwh ?? null;
    const needsDerivedBalance = customer.accountBalance !== null && customer.accountBalance > 0 &&
        rate !== null &&
        (customer.providerEnergyBalanceKwh === null || customer.providerEnergyBalanceKwh <= 0);
    const tariffMismatch = Boolean(currentTariff && customer.energyPrice && customer.energyPrice > 0 &&
        Math.abs(customer.energyPrice - currentTariff.retailNgnPerKwh) > 0.000001);
    return {
        ...customer,
        energyBalanceKwh: needsDerivedBalance
            ? roundEnergy(customer.accountBalance / rate)
            : customer.providerEnergyBalanceKwh,
        energyBalanceSource: needsDerivedBalance
            ? 'derived_from_monetary_balance'
            : customer.providerEnergyBalanceKwh === null
                ? 'unavailable'
                : 'provider',
        energyBalanceRateNgnPerKwh: needsDerivedBalance ? rate : customer.energyPrice,
        tariffMismatch
    };
};
const tariffAt = (versions, timestamp) => {
    const timestampMs = new Date(timestamp).getTime();
    return versions.find((version) => {
        const fromMs = new Date(version.effectiveFrom).getTime();
        const toMs = version.effectiveTo ? new Date(version.effectiveTo).getTime() : Number.POSITIVE_INFINITY;
        return timestampMs >= fromMs && timestampMs < toMs;
    }) ?? null;
};
const canonicalMeterNumber = (value) => value.replace(/\s+/g, '').toLowerCase();
const assignedMeterNumbers = (customer) => (customer.assignedMeterNumber ?? '')
    .split(/[,;|]+/)
    .map((value) => value.trim())
    .filter(Boolean);
/**
 * SteamaCo does not always expose an assignment in both directions. A customer
 * record can identify its meter while the corresponding meter record omits its
 * customer. Reconcile those two read-only views without overriding an explicit
 * assignment returned on the meter itself.
 */
const reconcileMeterAssignments = (meters, customers) => {
    const customerByMeterNumber = new Map();
    for (const customer of customers) {
        for (const meterNumber of assignedMeterNumbers(customer)) {
            const key = canonicalMeterNumber(meterNumber);
            if (!key)
                continue;
            const current = customerByMeterNumber.get(key);
            customerByMeterNumber.set(key, current && current.providerId !== customer.providerId ? null : customer);
        }
    }
    return meters.map((meter) => {
        if (meter.assigned)
            return meter;
        const customer = customerByMeterNumber.get(canonicalMeterNumber(meter.meterNumber));
        if (!customer)
            return meter;
        return {
            ...meter,
            customerId: customer.providerId,
            customerName: customer.displayName,
            assigned: true,
            operationalRole: meter.operationalRole === 'unknown' ? 'customer_load' : meter.operationalRole,
            roleEvidence: meter.operationalRole === 'unknown' ? 'assignment' : meter.roleEvidence
        };
    });
};
const normalizeReading = (record) => {
    const timestamp = isoDateValue(firstValue(record, ['timestamp', 'recorded_at', 'datetime']));
    if (!timestamp)
        return null;
    const meterRaw = firstValue(record, ['meter', 'meter_id', 'meter_url']);
    const customerRaw = firstValue(record, ['customer', 'customer_id', 'customer_url']);
    return {
        timestamp,
        readingKwh: numberValue(firstValue(record, ['reading', 'meter_reading'])),
        usageKwh: numberValue(firstValue(record, ['usage_amount', 'usage'])),
        anomalous: booleanValue(firstValue(record, ['is_anomalous', 'anomalous'])) === true,
        meterId: providerIdValue(meterRaw) ?? '',
        meterNumber: stringValue(firstValue(record, ['meter_reference', 'meter_number'])),
        customerId: providerIdValue(customerRaw),
        customerName: stringValue(firstValue(record, ['customer_name'])) || null
    };
};
const enrichMetersWithLatestReadings = (meters, readings) => {
    const latestByProviderId = new Map();
    const latestByMeterNumber = new Map();
    const retainLatest = (map, key, reading) => {
        if (!key || reading.readingKwh === null)
            return;
        const current = map.get(key);
        if (!current || reading.timestamp > current.timestamp)
            map.set(key, reading);
    };
    for (const reading of readings) {
        retainLatest(latestByProviderId, reading.meterId, reading);
        retainLatest(latestByMeterNumber, canonicalMeterNumber(reading.meterNumber), reading);
    }
    return meters.map((meter) => {
        if (meter.latestReadingKwh !== null)
            return meter;
        const reading = latestByProviderId.get(meter.providerId) ??
            latestByMeterNumber.get(canonicalMeterNumber(meter.meterNumber));
        return reading?.readingKwh === null || reading?.readingKwh === undefined
            ? meter
            : { ...meter, latestReadingKwh: reading.readingKwh };
    });
};
const parseDirectiveData = (value) => {
    if (isObject(value))
        return value;
    if (typeof value !== 'string' || value.trim().length === 0)
        return {};
    try {
        const parsed = JSON.parse(value);
        return isObject(parsed) ? parsed : {};
    }
    catch {
        return {};
    }
};
const floorHour = (timestampMs) => Math.floor(timestampMs / HOUR_MS) * HOUR_MS;
const startOfEnergyBucket = (timestampMs, period) => {
    if (period === 'hourly')
        return floorHour(timestampMs);
    const local = new Date(timestampMs + LAGOS_UTC_OFFSET_MS);
    if (period === 'daily') {
        return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - LAGOS_UTC_OFFSET_MS;
    }
    if (period === 'weekly') {
        const day = local.getUTCDay();
        const daysSinceMonday = day === 0 ? 6 : day - 1;
        return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysSinceMonday) - LAGOS_UTC_OFFSET_MS;
    }
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - LAGOS_UTC_OFFSET_MS;
};
const nextEnergyBucket = (bucketStartMs, period) => {
    if (period === 'hourly')
        return bucketStartMs + HOUR_MS;
    const local = new Date(bucketStartMs + LAGOS_UTC_OFFSET_MS);
    if (period === 'daily')
        local.setUTCDate(local.getUTCDate() + 1);
    if (period === 'weekly')
        local.setUTCDate(local.getUTCDate() + 7);
    if (period === 'monthly')
        local.setUTCMonth(local.getUTCMonth() + 1);
    return local.getTime() - LAGOS_UTC_OFFSET_MS;
};
const energyMixRangeStart = (rangeEndMs, period) => {
    if (period === 'hourly')
        return rangeEndMs - 24 * HOUR_MS;
    const currentBucketStart = startOfEnergyBucket(rangeEndMs - 1, period);
    if (period === 'daily')
        return currentBucketStart - 29 * 24 * HOUR_MS;
    if (period === 'weekly')
        return currentBucketStart - 11 * 7 * 24 * HOUR_MS;
    const local = new Date(currentBucketStart + LAGOS_UTC_OFFSET_MS);
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - 11, 1) - LAGOS_UTC_OFFSET_MS;
};
const lagosDateStart = (value) => new Date(`${value}T00:00:00+01:00`).getTime();
const resolveEnergyMixRange = (nowMs, period, customRange) => {
    const currentHourEnd = floorHour(nowMs);
    if (!customRange) {
        return { start: energyMixRangeStart(currentHourEnd, period), end: currentHourEnd };
    }
    const requestedStart = lagosDateStart(customRange.from);
    const requestedEnd = lagosDateStart(customRange.to) + 24 * HOUR_MS;
    return { start: requestedStart, end: Math.min(requestedEnd, currentHourEnd) };
};
const roundEnergy = (value) => Number(value.toFixed(2));
const roundPercent = (value) => Number(value.toFixed(1));
const roundMoney = (value) => Number(value.toFixed(2));
const energyBucketLabel = (bucketStartMs, period) => {
    const local = new Date(bucketStartMs + LAGOS_UTC_OFFSET_MS);
    const year = local.getUTCFullYear();
    const month = String(local.getUTCMonth() + 1).padStart(2, '0');
    const day = String(local.getUTCDate()).padStart(2, '0');
    if (period === 'hourly')
        return `${year}-${month}-${day} ${String(local.getUTCHours()).padStart(2, '0')}:00`;
    if (period === 'weekly')
        return `Week of ${year}-${month}-${day}`;
    if (period === 'monthly')
        return `${year}-${month}`;
    return `${year}-${month}-${day}`;
};
const createEnergyBuckets = (period, rangeStartMs, rangeEndMs) => {
    const buckets = [];
    let cursor = startOfEnergyBucket(rangeStartMs, period);
    while (cursor < rangeEndMs) {
        const next = nextEnergyBucket(cursor, period);
        const effectiveFrom = Math.max(cursor, rangeStartMs);
        const effectiveTo = Math.min(next, rangeEndMs);
        buckets.push({
            key: new Date(cursor).toISOString(),
            label: energyBucketLabel(cursor, period),
            from: new Date(effectiveFrom).toISOString(),
            to: new Date(effectiveTo).toISOString(),
            solarKwh: 0,
            gridKwh: 0,
            generatorKwh: 0,
            totalKwh: 0,
            registerRecoveredKwh: 0,
            energyValueNgn: 0,
            solarValueNgn: 0,
            gridValueNgn: 0,
            generatorValueNgn: 0,
            sourceReadings: { solar: false, grid: false, generator: false },
            unpricedKwh: 0,
            solarPercent: 0,
            gridPercent: 0,
            generatorPercent: 0,
            matchedIntervals: 0,
            expectedIntervals: Math.max(0, Math.round((effectiveTo - effectiveFrom) / HOUR_MS)),
            coveragePercent: 0
        });
        cursor = next;
    }
    return buckets;
};
const FLOOR_DEFINITIONS = [
    { key: 'ground-floor', label: 'Ground Floor', level: 0 },
    { key: 'first-floor', label: 'First Floor', level: 1 },
    { key: 'second-floor', label: 'Second Floor', level: 2 },
    { key: 'third-floor', label: 'Third Floor', level: 3 },
    { key: 'fourth-floor', label: 'Fourth Floor', level: 4 },
    { key: 'fifth-floor', label: 'Fifth Floor', level: 5 }
];
const floorDefinitionForLevel = (level) => FLOOR_DEFINITIONS.find((floor) => floor.level === level) ?? null;
const cleanPositionSuffix = (value) => value.replace(/^\s*[-–—]\s*/, '').replace(/\s*[-–—]\s*/g, '–').trim();
const positionLabel = (floor, suffix, fallback) => {
    const cleaned = cleanPositionSuffix(suffix);
    if (!cleaned)
        return `${floor.label} · ${fallback}`;
    const prefix = cleaned.includes('–') ? 'Units' : 'Unit';
    return `${floor.label} · ${prefix} ${cleaned}`;
};
const classifyFloorPosition = (firstName, displayName) => {
    const source = (firstName || displayName).trim().replace(/\s+/g, ' ');
    const groundMatch = source.match(/^(?:g|grd|ground)\s*floor\b(.*)$/i);
    if (groundMatch) {
        const floor = FLOOR_DEFINITIONS[0];
        return {
            floorKey: floor.key,
            floorLabel: floor.label,
            floorLevel: floor.level,
            positionLabel: positionLabel(floor, groundMatch[1], source),
            mappingEvidence: 'structured_name'
        };
    }
    const ordinalMatch = source.match(/^(1st|first|2nd|second|3rd|third|4th|fourth|5th|fifth)\s+floor\b(.*)$/i);
    if (ordinalMatch) {
        const ordinal = ordinalMatch[1].toLowerCase();
        const level = ordinal === '1st' || ordinal === 'first'
            ? 1
            : ordinal === '2nd' || ordinal === 'second'
                ? 2
                : ordinal === '3rd' || ordinal === 'third'
                    ? 3
                    : ordinal === '4th' || ordinal === 'fourth'
                        ? 4
                        : 5;
        const floor = floorDefinitionForLevel(level);
        return {
            floorKey: floor.key,
            floorLabel: floor.label,
            floorLevel: floor.level,
            positionLabel: positionLabel(floor, ordinalMatch[2], source),
            mappingEvidence: 'structured_name'
        };
    }
    const groundCode = source.match(/^G\s*[- ]?0?(\d{1,2})$/i);
    if (groundCode) {
        const floor = FLOOR_DEFINITIONS[0];
        return {
            floorKey: floor.key,
            floorLabel: floor.label,
            floorLevel: floor.level,
            positionLabel: `${floor.label} · Position ${source.toUpperCase().replace(/\s+/g, '')}`,
            mappingEvidence: 'legacy_code'
        };
    }
    const firstFloorCode = source.match(/^F\s*0(\d{1,2})$/i);
    if (firstFloorCode) {
        const floor = FLOOR_DEFINITIONS[1];
        return {
            floorKey: floor.key,
            floorLabel: floor.label,
            floorLevel: floor.level,
            positionLabel: `${floor.label} · Position ${source.toUpperCase().replace(/\s+/g, '')}`,
            mappingEvidence: 'legacy_code'
        };
    }
    const floorCode = source.match(/^F\s*([1-5])(\d{1,2})$/i);
    if (floorCode) {
        const floor = floorDefinitionForLevel(Number(floorCode[1]));
        return {
            floorKey: floor.key,
            floorLabel: floor.label,
            floorLevel: floor.level,
            positionLabel: `${floor.label} · Position ${source.toUpperCase().replace(/\s+/g, '')}`,
            mappingEvidence: 'legacy_code'
        };
    }
    return {
        floorKey: 'unclassified',
        floorLabel: 'Unclassified',
        floorLevel: null,
        positionLabel: source || 'Position not named',
        mappingEvidence: 'unclassified'
    };
};
const isEstatePlaceholder = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '') === 'naakahub';
const buildFloorPositionInputs = (customers, meters) => {
    const metersByCustomer = new Map();
    for (const meter of meters) {
        if (!meter.customerId)
            continue;
        const customerMeters = metersByCustomer.get(meter.customerId) ?? [];
        customerMeters.push(meter);
        metersByCustomer.set(meter.customerId, customerMeters);
    }
    return customers.flatMap((customer) => {
        const customerMeters = metersByCustomer.get(customer.providerId) ?? [];
        const sourceAccount = /^power\s*room$/i.test(customer.firstName) || customerMeters.some((meter) => ['solar_source', 'grid_source', 'generator_source'].includes(meter.operationalRole));
        if (sourceAccount)
            return [];
        return [{
                customer,
                customerMeters,
                identity: classifyFloorPosition(customer.firstName, customer.displayName)
            }];
    });
};
const createFloorUsageBuckets = (period, rangeStartMs, rangeEndMs) => {
    const floorKeys = [
        ...FLOOR_DEFINITIONS.map((floor) => floor.key),
        'unclassified'
    ];
    return createEnergyBuckets(period, rangeStartMs, rangeEndMs).map((bucket) => ({
        key: bucket.key,
        label: bucket.label,
        from: bucket.from,
        to: bucket.to,
        totalKwh: 0,
        registerRecoveredKwh: 0,
        floors: floorKeys.map((floorKey) => ({ floorKey, usageKwh: 0 }))
    }));
};
const normalizeCustomerTransaction = (record) => {
    const customer = firstValue(record, ['customer_id', 'customer', 'customer_provider_id']);
    return {
        providerId: stringValue(firstValue(record, ['id', 'pk', 'provider_id'])),
        timestamp: isoDateValue(firstValue(record, ['timestamp', 'created_at', 'created'])) ?? '',
        category: (stringValue(firstValue(record, ['category', 'type'])) || 'Unknown').toUpperCase(),
        amount: numberValue(firstValue(record, ['amount'])) ?? 0,
        accountBalance: numberValue(firstValue(record, ['account_balance', 'balance'])),
        customerId: providerIdValue(customer) ?? '',
        meterNumber: stringValue(firstValue(record, ['meter_number', 'meter_reference'])),
        reference: stringValue(firstValue(record, ['reference']))
    };
};
const countBy = (records, key) => {
    const counts = new Map();
    for (const record of records) {
        const value = key(record);
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return counts;
};
const countSeries = (counts, labels) => Array.from(counts.entries())
    .map(([key, count]) => ({ key, label: labels[key] ?? key, count }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
const buildExceptions = (meters, customers) => {
    const neverOnline = meters.filter((meter) => meter.freshnessBucket === 'never_online').length;
    const stale = meters.filter((meter) => ['eight_to_fourteen_days', 'over_fourteen_days'].includes(meter.freshnessBucket)).length;
    const unassigned = meters.filter((meter) => !meter.assigned).length;
    const customerWithoutMeter = customers.filter((customer) => !customer.assignedMeterNumber).length;
    const unclassified = meters.filter((meter) => meter.operationalRole === 'unknown').length;
    const safety = meters.filter((meter) => meter.criticalError === true || meter.lidTamper === true).length;
    const tariffMismatch = customers.filter((customer) => customer.tariffMismatch).length;
    const exceptions = [
        {
            key: 'never_online',
            label: 'Meters never online',
            severity: 'critical',
            count: neverOnline,
            action: 'Verify installation, SIM, firmware identity and provider mapping.'
        },
        {
            key: 'safety',
            label: 'Safety or tamper indicators',
            severity: 'critical',
            count: safety,
            action: 'Inspect the device and retain field evidence before clearing the exception.'
        },
        {
            key: 'unassigned_meters',
            label: 'Meters without an observed customer assignment',
            severity: 'high',
            count: unassigned,
            action: 'Assign to a service account or classify as source, spare or non-billable.'
        },
        {
            key: 'stale_telemetry',
            label: 'Meters stale for at least eight days',
            severity: 'high',
            count: stale,
            action: 'Diagnose power, network coverage, SIM state and device communication.'
        },
        {
            key: 'customers_without_meter',
            label: 'Customers without an observed meter',
            severity: 'high',
            count: customerWithoutMeter,
            action: 'Confirm the customer lifecycle and approve the correct meter assignment.'
        },
        {
            key: 'unclassified_role',
            label: 'Meters with no operational role',
            severity: 'medium',
            count: unclassified,
            action: 'Classify each meter as source, bulk, customer load, spare or retired.'
        },
        {
            key: 'tariff_mismatch',
            label: 'Customer tariffs differ from the effective MSM rate',
            severity: 'high',
            count: tariffMismatch,
            action: 'Complete the SteamaCo bulk tariff update or correct the affected customer accounts.'
        }
    ];
    return exceptions.filter((exception) => exception.count > 0);
};
class SteamaOperationsService {
    client;
    cacheTtlMs;
    cachedOverview = null;
    cachedReadingWindow = null;
    cachedSourcePower = null;
    cachedSourceIntervals = null;
    sourceReadingCadences;
    cachedEnergyMix = new Map();
    cachedUsagePerformance;
    cachedRevenueAnalysis = new Map();
    cachedFloorAnalysis = new Map();
    inFlightRequests = new Map();
    configuredRetailTariffNgnPerKwh;
    configuredRetailTariffBand;
    tariffEffectiveFrom;
    tariffRepository;
    dedicatedGridFromMs;
    relocatedGenerator;
    floorTenancyRepository;
    meterArchiveRepository;
    meterArchiveSyncEnabled;
    meterArchiveInitialBackfillDays;
    commissioningEpochAt;
    meterRegisterBaselines;
    constructor(client, cacheTtlMs = 60_000, options = {}) {
        this.client = client;
        this.cacheTtlMs = cacheTtlMs;
        this.configuredRetailTariffNgnPerKwh = options.retailTariffNgnPerKwh ?? null;
        this.configuredRetailTariffBand = options.retailTariffBand ?? 'A';
        this.tariffEffectiveFrom = options.tariffEffectiveFrom ?? null;
        this.tariffRepository = options.tariffRepository ?? new inMemoryTariffRepository_js_1.InMemoryTariffRepository();
        this.dedicatedGridFromMs = options.dedicatedGridFrom
            ? Date.parse(options.dedicatedGridFrom)
            : (options.gridSourceIncludesGenerator ?? true) ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
        this.relocatedGenerator = options.relocatedGenerator ?? null;
        this.floorTenancyRepository = options.floorTenancyRepository ?? new inMemoryFloorTenancyRepository_js_1.InMemoryFloorTenancyRepository();
        this.meterArchiveRepository = options.meterArchiveRepository ?? null;
        this.meterArchiveSyncEnabled = options.meterArchiveSyncEnabled ?? false;
        this.meterArchiveInitialBackfillDays = options.meterArchiveInitialBackfillDays ?? 3650;
        this.commissioningEpochAt = options.commissioningEpochAt ?? null;
        this.meterRegisterBaselines = options.meterRegisterBaselines ?? [];
        this.sourceReadingCadences = options.sourceReadingCadences ?? [];
    }
    async synchronizeTariff(customers, observedAt) {
        const previous = await this.tariffRepository.getCurrent(TARIFF_SCOPE_KEY);
        if (this.configuredRetailTariffNgnPerKwh !== null) {
            await this.tariffRepository.ensureBootstrap({
                scopeKey: TARIFF_SCOPE_KEY,
                tariffBand: this.configuredRetailTariffBand,
                retailNgnPerKwh: this.configuredRetailTariffNgnPerKwh,
                effectiveFrom: this.tariffEffectiveFrom ?? '1970-01-01T00:00:00.000Z',
                observedAt
            });
        }
        const consensus = providerTariffConsensus(customers);
        if (consensus.consistent &&
            consensus.retailNgnPerKwh !== null &&
            consensus.tariffBand !== null) {
            await this.tariffRepository.observeProviderTariff({
                scopeKey: TARIFF_SCOPE_KEY,
                tariffBand: consensus.tariffBand,
                retailNgnPerKwh: consensus.retailNgnPerKwh,
                providerCustomerCount: consensus.pricedCustomerCount,
                observedAt
            });
        }
        const current = await this.tariffRepository.getCurrent(TARIFF_SCOPE_KEY);
        if (previous?.id !== current?.id ||
            previous?.providerCustomerCount !== current?.providerCustomerCount) {
            this.cachedOverview = null;
            this.cachedEnergyMix.clear();
            this.cachedRevenueAnalysis.clear();
            this.cachedFloorAnalysis.clear();
        }
        return {
            current,
            consensus,
            customers: customers.map((customer) => applyCustomerTariff(customer, current))
        };
    }
    async tariffSnapshotVersion() {
        return (await this.tariffRepository.getCurrent(TARIFF_SCOPE_KEY))?.id ?? 'unconfigured';
    }
    async tariffContext(from, to, customers) {
        const current = await this.tariffRepository.getCurrent(TARIFF_SCOPE_KEY);
        if (!current)
            throw new Error('retail_tariff_not_configured');
        const versions = await this.tariffRepository.listForRange(TARIFF_SCOPE_KEY, from, to);
        const mismatchedCustomerCount = customers.filter((customer) => customer.tariffMismatch).length;
        return {
            current,
            versions,
            mismatchedCustomerCount,
            status: mismatchedCustomerCount > 0
                ? 'provider_mismatch'
                : current.providerCustomerCount > 0
                    ? 'provider_synchronized'
                    : 'configured_bootstrap'
        };
    }
    registerBaselineFor(meter) {
        const meterNumber = canonicalMeterNumber(meter.meterNumber);
        const explicit = this.meterRegisterBaselines.find((baseline) => (baseline.providerId && baseline.providerId === meter.providerId) ||
            (baseline.meterNumber && canonicalMeterNumber(baseline.meterNumber) === meterNumber));
        if (explicit)
            return explicit;
        return this.commissioningEpochAt
            ? {
                providerId: meter.providerId,
                meterNumber: meter.meterNumber,
                readingKwh: 0,
                effectiveAt: this.commissioningEpochAt
            }
            : undefined;
    }
    observeProviderTenancies(positionInputs, observedAt) {
        return Promise.all(positionInputs.map(({ customer, identity }) => this.floorTenancyRepository.observeProviderPosition({
            providerCustomerId: customer.providerId,
            siteKey: 'na-aka-hub',
            floorKey: identity.floorKey,
            floorLevel: identity.floorLevel,
            positionLabel: identity.positionLabel,
            providerPositionName: customer.firstName || customer.displayName,
            mappingEvidence: identity.mappingEvidence,
            providerTenantName: customer.lastName,
            observedAt
        })));
    }
    generatorAssignmentStart(meterNumber) {
        if (this.relocatedGenerator &&
            canonicalMeterNumber(meterNumber) === canonicalMeterNumber(this.relocatedGenerator.meterNumber)) {
            return Date.parse(this.relocatedGenerator.effectiveFrom);
        }
        return Number.NEGATIVE_INFINITY;
    }
    sourceTopology(generatorMeters, from, to) {
        const gridSourceIncludesGenerator = from < this.dedicatedGridFromMs && to <= this.dedicatedGridFromMs;
        const includesSharedHistory = from < this.dedicatedGridFromMs;
        const generatorSeparatelyMetered = !gridSourceIncludesGenerator && generatorMeters.length > 0;
        const reporting = generatorMeters.some((meter) => meter.lastReadingAt &&
            Date.parse(meter.lastReadingAt) >= this.generatorAssignmentStart(meter.meterNumber));
        return {
            gridSourceIncludesGenerator,
            generatorSeparatelyMetered,
            generatorMeterStatus: reporting ? 'reporting' : generatorMeters.length ? 'awaiting_first_reading' : 'unconfigured',
            sharedSupplyLabel: gridSourceIncludesGenerator ? 'AEDC / generator supply'
                : includesSharedHistory ? 'Conventional supply' : 'AEDC grid',
            state: generatorSeparatelyMetered
                ? 'separate_aedc_and_generator_meters'
                : gridSourceIncludesGenerator
                    ? 'shared_aedc_generator_meter'
                    : 'aedc_only',
            externalAedcReconciliation: includesSharedHistory
                ? 'unavailable_while_shared'
                : 'ready_for_md_meter_comparison'
        };
    }
    sourceSnapshotVersion() {
        const version = [this.dedicatedGridFromMs, this.relocatedGenerator?.meterNumber,
            this.relocatedGenerator?.effectiveFrom].join(':');
        return this.sourceReadingCadences.length
            ? version + ':' + JSON.stringify(this.sourceReadingCadences)
            : version;
    }
    async synchronizeArchive() {
        if (!this.meterArchiveRepository) {
            throw new Error('meter_archive_not_configured');
        }
        const runId = (0, node_crypto_1.randomUUID)();
        const startedAt = new Date().toISOString();
        await this.meterArchiveRepository.beginSync(runId, startedAt);
        try {
            const [readings, metersPayload, customersPayload] = await Promise.all([
                this.getReadingWindow(true, false),
                this.client.request({ path: '/meters/', query: { page_size: 500 } }),
                this.client.request({ path: '/customers/', query: { page_size: 500 } }).catch(() => null)
            ]);
            const archiveReadings = this.toArchiveReadings(readings, 'utility_reading');
            const observedAt = new Date().toISOString();
            const meters = asCollection(metersPayload).records.map((record) => normalizeMeter(record, Date.now()));
            const meterNumbersByCustomer = new Map();
            for (const meter of meters) {
                if (!meter.customerId)
                    continue;
                const meterNumbers = meterNumbersByCustomer.get(meter.customerId) ?? [];
                if (meter.meterNumber && !meterNumbers.includes(meter.meterNumber))
                    meterNumbers.push(meter.meterNumber);
                meterNumbersByCustomer.set(meter.customerId, meterNumbers);
            }
            if (customersPayload !== null) {
                const customers = asCollection(customersPayload).records.map((record) => normalizeCustomer(record, meterNumbersByCustomer));
                await Promise.all([
                    this.synchronizeTariff(customers, observedAt),
                    this.observeProviderTenancies(buildFloorPositionInputs(customers, meters), observedAt)
                ]);
            }
            const statuses = meters.map((meter) => ({
                observedAt,
                providerMeterId: meter.providerId,
                meterNumber: meter.meterNumber,
                meterName: meter.name,
                model: meter.model,
                customerId: meter.customerId,
                customerName: meter.customerName,
                connectivity: meter.connectivity,
                connectivityLabel: meter.connectivityLabel,
                lastReadingAt: meter.lastReadingAt,
                relayOn: meter.relayOn
            }));
            const [utilityReadingsStored, statusesStored] = await Promise.all([
                this.meterArchiveRepository.upsertReadings(archiveReadings),
                this.meterArchiveRepository.recordStatuses(statuses)
            ]);
            let directiveReadingsObserved = 0;
            const syncEndMs = Date.now();
            for (const meter of meters) {
                const latestUsageAt = await this.meterArchiveRepository.latestUsageRecordedAt(meter.providerId);
                const initialStartMs = syncEndMs - this.meterArchiveInitialBackfillDays * 24 * HOUR_MS;
                const latestStartMs = latestUsageAt
                    ? new Date(latestUsageAt).getTime() - 2 * HOUR_MS
                    : initialStartMs;
                const directiveReadings = await this.getDirectiveMeterReadings(meter, Math.max(initialStartMs, latestStartMs), syncEndMs, true, false);
                directiveReadingsObserved += directiveReadings.length;
            }
            const initialStartMs = syncEndMs - this.meterArchiveInitialBackfillDays * 24 * HOUR_MS;
            let transactionsObserved = 0;
            let transactionsStored = 0;
            for (const category of ['UCH', 'PAY']) {
                const latestTransactionAt = await this.meterArchiveRepository.latestTransactionAt(category);
                const syncCursor = await this.meterArchiveRepository.getTransactionSyncCursor(category);
                const resumeAt = latestTransactionAt ?? syncCursor;
                const transactionStartMs = resumeAt
                    ? Math.max(initialStartMs, new Date(resumeAt).getTime() - 2 * HOUR_MS)
                    : initialStartMs;
                const transactions = await this.fetchProviderTransactionsFromProvider(category, transactionStartMs);
                transactionsObserved += transactions.length;
                transactionsStored += await this.meterArchiveRepository.upsertTransactions(transactions.map((transaction) => ({ ...transaction, category })));
                await this.meterArchiveRepository.saveTransactionSyncCursor(category, new Date(syncEndMs).toISOString());
            }
            const counts = {
                readingsObserved: archiveReadings.length + directiveReadingsObserved,
                readingsStored: utilityReadingsStored + directiveReadingsObserved,
                statusesObserved: statuses.length,
                statusesStored,
                transactionsObserved,
                transactionsStored
            };
            await this.meterArchiveRepository.completeSync(runId, new Date().toISOString(), counts);
            return counts;
        }
        catch (error) {
            const safeErrorCode = error instanceof Error ? error.message.split(':')[0] : 'unknown_error';
            await this.meterArchiveRepository.failSync(runId, new Date().toISOString(), safeErrorCode);
            throw error;
        }
    }
    getArchiveStatus() {
        if (!this.meterArchiveRepository) {
            return Promise.resolve({
                enabled: false,
                state: 'not_started',
                lastStartedAt: null,
                lastCompletedAt: null,
                lastSuccessfulAt: null,
                lastErrorCode: null,
                lastCounts: {
                    readingsObserved: 0,
                    readingsStored: 0,
                    statusesObserved: 0,
                    statusesStored: 0,
                    transactionsObserved: 0,
                    transactionsStored: 0
                },
                totalArchivedReadings: 0,
                earliestReadingAt: null,
                latestReadingAt: null,
                totalArchivedTransactions: 0,
                earliestTransactionAt: null,
                latestTransactionAt: null
            });
        }
        return this.meterArchiveRepository.getSyncStatus(this.meterArchiveSyncEnabled);
    }
    getFloorTenancyTimeline(providerCustomerId) {
        return this.floorTenancyRepository.getTimeline(providerCustomerId);
    }
    async recordFloorTenancy(input) {
        const timeline = await this.floorTenancyRepository.recordManagementTenancy(input);
        this.cachedFloorAnalysis.clear();
        return timeline;
    }
    async getOverview(forceRefresh = false) {
        if (!forceRefresh && this.cachedOverview && this.cachedOverview.expiresAt > Date.now()) {
            return this.asCached(this.cachedOverview.value);
        }
        if (!forceRefresh) {
            const retained = await this.getRetainedSnapshot(OVERVIEW_SNAPSHOT_KEY);
            if (retained) {
                this.cachedOverview = {
                    value: retained.value,
                    expiresAt: new Date(retained.retrievedAt).getTime() + this.cacheTtlMs
                };
                if (this.snapshotIsStale(retained.retrievedAt, this.cacheTtlMs)) {
                    this.refreshInBackground(OVERVIEW_SNAPSHOT_KEY, () => this.buildOverview(true));
                }
                return this.asCached(retained.value);
            }
        }
        return this.runSingleFlight(OVERVIEW_SNAPSHOT_KEY, () => this.buildOverview(forceRefresh));
    }
    async buildOverview(forceRefresh = false) {
        if (!forceRefresh && this.cachedOverview && this.cachedOverview.expiresAt > Date.now()) {
            return this.asCached(this.cachedOverview.value);
        }
        const [metersResult, customersResult, sitesResult] = await Promise.allSettled([
            this.client.request({ path: '/meters/', query: { page_size: 500 } }),
            this.client.request({ path: '/customers/', query: { page_size: 500 } }),
            this.client.request({ path: '/sites/', query: { page_size: 100 } })
        ]);
        if (metersResult.status === 'rejected') {
            throw metersResult.reason;
        }
        const warnings = [];
        if (customersResult.status === 'rejected')
            warnings.push('customers_unavailable');
        if (sitesResult.status === 'rejected')
            warnings.push('sites_unavailable');
        const now = Date.now();
        const meterCollection = asCollection(metersResult.value);
        const customerCollection = customersResult.status === 'fulfilled' ? asCollection(customersResult.value) : { count: 0, records: [] };
        const siteCollection = sitesResult.status === 'fulfilled' ? asCollection(sitesResult.value) : { count: 0, records: [] };
        const providerMeters = meterCollection.records.map((record) => normalizeMeter(record, now));
        const meterNumbersByCustomer = new Map();
        for (const meter of providerMeters) {
            if (!meter.customerId)
                continue;
            const meterNumbers = meterNumbersByCustomer.get(meter.customerId) ?? [];
            if (meter.meterNumber && !meterNumbers.includes(meter.meterNumber)) {
                meterNumbers.push(meter.meterNumber);
            }
            meterNumbersByCustomer.set(meter.customerId, meterNumbers);
        }
        const normalizedCustomers = customerCollection.records.map((record) => normalizeCustomer(record, meterNumbersByCustomer));
        const retrievedAt = new Date(now).toISOString();
        const tariffSync = await this.synchronizeTariff(normalizedCustomers, retrievedAt);
        const customers = tariffSync.customers;
        if (tariffSync.consensus.mismatchedCustomerCount > 0) {
            warnings.push('provider_tariff_mismatch');
        }
        if (tariffSync.consensus.unpricedCustomerCount > 0) {
            warnings.push('provider_tariff_missing_for_some_customers');
        }
        let meters = reconcileMeterAssignments(providerMeters, customers);
        try {
            const readingWindow = await this.getReadingWindow(forceRefresh);
            meters = enrichMetersWithLatestReadings(meters, readingWindow);
        }
        catch {
            warnings.push('meter_readings_unavailable');
        }
        const freshnessCounts = countBy(meters, (meter) => meter.freshnessBucket);
        const roleCounts = countBy(meters, (meter) => meter.operationalRole);
        const modelCounts = countBy(meters, (meter) => meter.model || 'Not provided');
        const assignedMeters = meters.filter((meter) => meter.assigned).length;
        const overview = {
            dataSource: {
                provider: 'SteamaCo',
                mode: 'live_read_only',
                retrievedAt,
                cached: false
            },
            summary: {
                totalMeters: meterCollection.count,
                onlineMeters: meters.filter((meter) => meter.connectivity === 'online').length,
                neverOnlineMeters: meters.filter((meter) => meter.freshnessBucket === 'never_online').length,
                assignedMeters,
                unassignedMeters: Math.max(0, meterCollection.count - assignedMeters),
                sourceMeters: meters.filter((meter) => SOURCE_AND_BULK_ROLES.includes(meter.operationalRole)).length,
                customerLoadMeters: meters.filter((meter) => meter.operationalRole === 'customer_load').length,
                unclassifiedMeters: meters.filter((meter) => meter.operationalRole === 'unknown').length,
                totalCustomers: customerCollection.count,
                customersWithoutMeter: customers.filter((customer) => !customer.assignedMeterNumber).length,
                totalSites: siteCollection.count
            },
            freshnessDistribution: countSeries(freshnessCounts, FRESHNESS_LABELS),
            assignmentDistribution: [
                { key: 'assigned', label: 'Assigned', count: assignedMeters },
                { key: 'unassigned', label: 'Unassigned', count: Math.max(0, meterCollection.count - assignedMeters) }
            ],
            roleDistribution: countSeries(roleCounts, ROLE_LABELS),
            modelDistribution: countSeries(modelCounts, {}),
            exceptions: buildExceptions(meters, customers),
            meters,
            customers,
            warnings
        };
        this.cachedOverview = { value: overview, expiresAt: now + this.cacheTtlMs };
        await this.retainSnapshot(OVERVIEW_SNAPSHOT_KEY, overview, retrievedAt);
        return overview;
    }
    async getMeterUsageReport(scope, meterIds, forceRefresh, customRange) {
        const now = Date.now();
        const range = resolveEnergyMixRange(now, 'daily', customRange);
        if (!Number.isFinite(range.start) || !Number.isFinite(range.end) || range.end <= range.start) {
            throw new Error('invalid_meter_report_range');
        }
        const overview = await this.getOverview(forceRefresh);
        const requestedIds = new Set(meterIds);
        const roleMatchesScope = (meter) => {
            if (scope === 'all')
                return true;
            if (scope === 'customer_load')
                return meter.operationalRole === 'customer_load';
            if (scope === 'unclassified')
                return meter.operationalRole === 'unknown';
            if (scope === 'bulk')
                return meter.operationalRole === 'distribution_or_bulk';
            return ['grid_source', 'solar_source', 'generator_source'].includes(meter.operationalRole);
        };
        const selectedMeters = overview.meters.filter((meter) => roleMatchesScope(meter) && (requestedIds.size === 0 || requestedIds.has(meter.providerId)));
        const tariff = await this.tariffContext(new Date(range.start).toISOString(), new Date(range.end).toISOString(), overview.customers);
        const expectedHours = Math.max(0, Math.round((range.end - range.start) / HOUR_MS));
        const rows = [];
        let unavailableMeterCount = 0;
        const buildRow = async (meter) => {
            const assignedFrom = this.generatorAssignmentStart(meter.meterNumber);
            const [usage, history] = await Promise.all([
                this.getAuthoritativeMeterUsage(meter, range.start, range.end, forceRefresh),
                this.getMeterHistory(meter.providerId, false)
            ]);
            const assignedReadings = history.readings.filter((reading) => Date.parse(reading.timestamp) >= assignedFrom);
            const rangeReadings = assignedReadings
                .filter((reading) => {
                const timestamp = new Date(reading.timestamp).getTime();
                return Number.isFinite(timestamp) && timestamp >= range.start && timestamp < range.end;
            })
                .sort((left, right) => left.timestamp.localeCompare(right.timestamp));
            const predecessor = assignedReadings
                .filter((reading) => {
                const timestamp = new Date(reading.timestamp).getTime();
                return Number.isFinite(timestamp) && timestamp < range.start;
            })
                .sort((left, right) => left.timestamp.localeCompare(right.timestamp))
                .at(-1);
            const validRegisterReadings = [...(predecessor ? [predecessor] : []), ...rangeReadings].filter((reading) => reading.readingKwh !== null &&
                Number.isFinite(reading.readingKwh) &&
                reading.readingKwh >= 0 &&
                !reading.anomalous);
            const recordedUsageKwh = usage.recordedUsageKwh;
            const registerRecoveredKwh = usage.registerRecoveredKwh;
            const usageKwh = roundEnergy(recordedUsageKwh + registerRecoveredKwh);
            const estimatedValueNgn = roundMoney(usage.readings.reduce((sum, reading) => {
                const version = tariffAt(tariff.versions, reading.intervalStart);
                return sum + reading.usageKwh * (version?.retailNgnPerKwh ?? tariff.current.retailNgnPerKwh);
            }, 0));
            const observedIntervals = usage.recordedIntervalKeys.size;
            const firstUsageReading = usage.readings[0];
            const latestUsageReading = usage.readings.at(-1);
            return {
                providerId: meter.providerId,
                meterNumber: meter.meterNumber,
                name: meter.name,
                operationalRole: meter.operationalRole,
                customerId: meter.customerId,
                customerName: meter.customerName,
                connectivity: meter.connectivity,
                connectivityLabel: meter.connectivityLabel,
                openingRegisterKwh: validRegisterReadings[0]?.readingKwh ?? null,
                closingRegisterKwh: validRegisterReadings.at(-1)?.readingKwh ?? null,
                recordedUsageKwh,
                registerRecoveredKwh,
                usageKwh,
                estimatedValueNgn,
                observedIntervals,
                expectedIntervals: expectedHours,
                coveragePercent: expectedHours > 0 ? roundPercent((observedIntervals / expectedHours) * 100) : 0,
                recoveryEvents: usage.recoveryEvents.length,
                anomalyCount: rangeReadings.filter((reading) => reading.anomalous).length,
                ignoredRegisterDrops: usage.ignoredRegisterDrops,
                firstReadingAt: firstUsageReading?.timestamp ?? rangeReadings[0]?.timestamp ?? null,
                latestReadingAt: latestUsageReading?.timestamp ?? rangeReadings.at(-1)?.timestamp ?? null
            };
        };
        const batchSize = 6;
        for (let index = 0; index < selectedMeters.length; index += batchSize) {
            const results = await Promise.allSettled(selectedMeters.slice(index, index + batchSize).map(buildRow));
            for (const result of results) {
                if (result.status === 'fulfilled')
                    rows.push(result.value);
                else
                    unavailableMeterCount += 1;
            }
        }
        rows.sort((left, right) => left.meterNumber.localeCompare(right.meterNumber, undefined, { numeric: true }));
        const recordedUsageKwh = roundEnergy(rows.reduce((sum, row) => sum + row.recordedUsageKwh, 0));
        const registerRecoveredKwh = roundEnergy(rows.reduce((sum, row) => sum + row.registerRecoveredKwh, 0));
        const totalUsageKwh = roundEnergy(rows.reduce((sum, row) => sum + row.usageKwh, 0));
        const observedIntervals = rows.reduce((sum, row) => sum + row.observedIntervals, 0);
        const expectedIntervals = rows.reduce((sum, row) => sum + row.expectedIntervals, 0);
        const warnings = [];
        const sharedSourceOverlap = range.start < this.dedicatedGridFromMs &&
            selectedMeters.some((meter) => meter.operationalRole === 'grid_source') &&
            selectedMeters.some((meter) => meter.operationalRole === 'generator_source' &&
                this.generatorAssignmentStart(meter.meterNumber) < this.dedicatedGridFromMs);
        const aggregateComparable = scope !== 'all' && scope !== 'unclassified' && !sharedSourceOverlap;
        if (scope === 'all') {
            warnings.push('Source, bulk and downstream customer meters are listed together for comparison; their kWh must not be treated as one physical energy total.');
        }
        if (sharedSourceOverlap) {
            warnings.push('The shared supply and generator readings are shown per meter. A combined total would count generator energy twice.');
        }
        if (unavailableMeterCount > 0)
            warnings.push(`${unavailableMeterCount} selected meter(s) could not be reported.`);
        const missingRequestedIds = meterIds.filter((meterId) => !selectedMeters.some((meter) => meter.providerId === meterId));
        if (missingRequestedIds.length > 0)
            warnings.push(`${missingRequestedIds.length} requested meter(s) did not match the selected scope.`);
        return {
            dataSource: {
                provider: 'SteamaCo',
                mode: 'live_read_only',
                retrievedAt: new Date(now).toISOString(),
                scope: 'meter_usage_report'
            },
            range: {
                from: new Date(range.start).toISOString(),
                to: new Date(range.end - 1).toISOString(),
                timezone: 'Africa/Lagos'
            },
            filters: { scope, meterIds },
            tariff: {
                retailNgnPerKwh: tariff.current.retailNgnPerKwh,
                tariffBand: tariff.current.tariffBand,
                currency: 'NGN',
                status: tariff.status,
                effectiveFrom: tariff.current.effectiveFrom,
                source: tariff.current.source,
                versionsApplied: tariff.versions.length,
                mismatchedCustomerCount: tariff.mismatchedCustomerCount
            },
            summary: {
                aggregateComparable,
                meterCount: selectedMeters.length,
                reportingMeterCount: rows.filter((row) => row.usageKwh > 0 || row.observedIntervals > 0).length,
                totalUsageKwh,
                recordedUsageKwh,
                registerRecoveredKwh,
                estimatedValueNgn: roundMoney(rows.reduce((sum, row) => sum + row.estimatedValueNgn, 0)),
                observedIntervals,
                expectedIntervals,
                coveragePercent: expectedIntervals > 0 ? roundPercent((observedIntervals / expectedIntervals) * 100) : 0,
                recoveryEvents: rows.reduce((sum, row) => sum + row.recoveryEvents, 0),
                anomalyCount: rows.reduce((sum, row) => sum + row.anomalyCount, 0),
                unavailableMeterCount
            },
            rows,
            warnings
        };
    }
    async getMeter(providerId) {
        const payload = await this.client.request({ path: `/meters/${providerId}/` });
        if (!isObject(payload)) {
            throw new Error('provider_meter_invalid_response');
        }
        return normalizeMeter(payload, Date.now());
    }
    async getMeterHistory(providerId, forceRefresh = false) {
        let meter;
        const archivedIdentity = !forceRefresh
            ? await this.meterArchiveRepository?.findMeterIdentity(providerId)
            : null;
        if (archivedIdentity) {
            meter = archivedIdentity;
        }
        else {
            try {
                meter = await this.getMeter(providerId);
            }
            catch (error) {
                const fallbackIdentity = await this.meterArchiveRepository?.findMeterIdentity(providerId);
                if (!fallbackIdentity)
                    throw error;
                meter = fallbackIdentity;
            }
        }
        let readings = [];
        const warnings = [];
        if (this.meterArchiveRepository) {
            if (forceRefresh) {
                try {
                    await this.getReadingWindow(true);
                }
                catch {
                    warnings.push('The provider refresh failed; the locally retained archive is being shown.');
                }
            }
            readings = await this.meterArchiveRepository.listMeterReadings(providerId, meter.meterNumber);
            if (readings.length === 0) {
                const providerWindow = await this.getReadingWindow(false);
                readings = await this.meterArchiveRepository.listMeterReadings(providerId, meter.meterNumber);
                if (readings.length === 0) {
                    readings = providerWindow.filter((reading) => reading.meterId === providerId || reading.meterNumber === meter.meterNumber);
                }
            }
            warnings.push('History is served from the local MSM archive and is retained beyond the provider recent window.');
        }
        else {
            const readingWindow = await this.getReadingWindow(forceRefresh);
            readings = readingWindow.filter((reading) => reading.meterId === providerId || reading.meterNumber === meter.meterNumber);
            warnings.push('The provider reading endpoint exposes a recent window; a permanent local archive is not configured.');
        }
        readings.sort((left, right) => left.timestamp.localeCompare(right.timestamp));
        const first = readings[0] ?? null;
        const latest = readings.at(-1) ?? null;
        const usageValues = readings.map((reading) => reading.usageKwh).filter((value) => value !== null);
        const baseline = this.registerBaselineFor(meter);
        const registerValues = readings
            .filter((reading) => reading.readingKwh !== null &&
            Number.isFinite(reading.readingKwh) &&
            reading.readingKwh >= 0 &&
            !reading.anomalous)
            .map((reading) => ({ timestamp: reading.timestamp, readingKwh: reading.readingKwh }));
        if (baseline && registerValues.length > 0 && baseline.effectiveAt <= registerValues[0].timestamp) {
            registerValues.unshift({ timestamp: baseline.effectiveAt, readingKwh: baseline.readingKwh });
        }
        let registerAnchor = registerValues[0] ?? null;
        let registerChangeKwh = 0;
        let ignoredRegisterDrops = 0;
        for (const reading of registerValues.slice(1)) {
            if (!registerAnchor)
                break;
            if (reading.readingKwh < registerAnchor.readingKwh - 0.005) {
                ignoredRegisterDrops += 1;
                continue;
            }
            if (reading.readingKwh > registerAnchor.readingKwh) {
                registerChangeKwh += reading.readingKwh - registerAnchor.readingKwh;
            }
            registerAnchor = reading;
        }
        const negativeValues = readings.some((reading) => (reading.readingKwh !== null && reading.readingKwh < 0) || (reading.usageKwh !== null && reading.usageKwh < 0));
        if (readings.length === 0)
            warnings.push('No reading was returned for this meter in the current provider window.');
        if (negativeValues)
            warnings.push('Negative meter data is present and must be reviewed before interpretation.');
        if (ignoredRegisterDrops > 0) {
            warnings.push(`${ignoredRegisterDrops} lower cumulative-register reading(s) were ignored pending reset or data-quality review.`);
        }
        return {
            dataSource: {
                provider: 'SteamaCo',
                mode: this.meterArchiveRepository ? 'local_archive' : 'live_read_only',
                retrievedAt: new Date().toISOString(),
                scope: this.meterArchiveRepository ? 'local_historical_archive' : 'provider_recent_window'
            },
            meter: { providerId, meterNumber: meter.meterNumber, name: meter.name },
            coverage: {
                from: first?.timestamp ?? null,
                to: latest?.timestamp ?? null,
                readingCount: readings.length
            },
            summary: {
                firstReadingKwh: registerValues[0]?.readingKwh ?? first?.readingKwh ?? null,
                latestReadingKwh: registerAnchor?.readingKwh ?? latest?.readingKwh ?? null,
                registerChangeKwh: registerValues.length > 1 ? roundEnergy(registerChangeKwh) : null,
                intervalUsageKwh: usageValues.length > 0 ? usageValues.reduce((sum, value) => sum + value, 0) : null,
                anomalyCount: readings.filter((reading) => reading.anomalous).length
            },
            readings,
            warnings
        };
    }
    async getSourcePower() {
        const cached = this.cachedSourcePower;
        if (cached && cached.expiresAt > Date.now())
            return cached.value;
        return this.runSingleFlight('source-power', async () => {
            const checkedAt = Date.now();
            const overview = await this.getOverview();
            const meters = overview.meters.filter((meter) => meter.siteName.toLowerCase() === 'na-aka hub' &&
                (meter.operationalRole === 'solar_source' || meter.operationalRole === 'grid_source'));
            const readings = await Promise.all(meters.map(async (meter) => {
                const previous = cached?.value.readings.find(row => row.meterNumber === meter.meterNumber);
                const base = { role: meter.operationalRole, meterNumber: meter.meterNumber,
                    cadenceMinutes: this.readingCadence(meter.meterNumber, floorHour(checkedAt))?.minutes ?? 60,
                    name: meter.operationalRole === 'solar_source' ? 'Inverter output' :
                        checkedAt < this.dedicatedGridFromMs ? 'Shared grid / generator' : 'AEDC grid' };
                try {
                    const entries = asCollection(await this.client.request({
                        path: `/meters/${encodeURIComponent(meter.providerId)}/metrics/PACT/readings/`,
                        query: { start_time: new Date(checkedAt - 3 * HOUR_MS).toISOString(), end_time: new Date(checkedAt).toISOString() }
                    })).records;
                    const sample = entries.reduce((latest, entry) => {
                        const measuredAt = isoDateValue(entry.timestamp);
                        const watts = numberValue(entry.reading);
                        if (!measuredAt || Date.parse(measuredAt) > checkedAt || watts === null || (latest && latest.measuredAt >= measuredAt)) {
                            return latest;
                        }
                        return { measuredAt, powerKw: watts / 1000 };
                    }, null);
                    return { ...base, sample: sample ?? previous?.sample ?? null, status: sample ? 'available' : 'missing' };
                }
                catch {
                    return { ...base, sample: previous?.sample ?? null, status: 'unavailable' };
                }
            }));
            const value = { readings };
            this.cachedSourcePower = { value, expiresAt: Date.now() + 55_000 };
            return value;
        });
    }
    async getSourceIntervals(forceRefresh = false) {
        const now = Date.now();
        const end = floorHour(now);
        const start = end - 24 * HOUR_MS;
        const to = new Date(end).toISOString();
        const cached = this.cachedSourceIntervals;
        if (!forceRefresh && cached && cached.expiresAt > now && cached.value.to === to)
            return cached.value;
        return this.runSingleFlight(`source-intervals:${to}:${forceRefresh}`, async () => {
            const overview = await this.getOverview();
            const sources = overview.meters.filter(meter => SOURCE_AND_BULK_ROLES.includes(meter.operationalRole));
            const meters = await Promise.all(sources.map(async (meter) => {
                const identity = { providerId: meter.providerId, meterNumber: meter.meterNumber };
                try {
                    const usage = await this.getAuthoritativeMeterUsage(meter, start, end, forceRefresh);
                    let latest = null;
                    for (const reading of usage.readings) {
                        const time = Date.parse(reading.intervalStart);
                        if (!Number.isFinite(time) || time < start || time + HOUR_MS > end ||
                            !usage.recordedIntervalKeys.has(reading.intervalStart))
                            continue;
                        if (!latest || reading.intervalStart > latest.intervalStart)
                            latest = reading;
                    }
                    if (!latest)
                        return { ...identity, status: 'missing', interval: null };
                    const intervalStart = Date.parse(latest.intervalStart);
                    return { ...identity, status: 'available', interval: {
                            from: latest.intervalStart, to: new Date(intervalStart + HOUR_MS).toISOString(),
                            kwh: roundEnergy(latest.recordedUsageKwh),
                            sharedSupply: meter.operationalRole === 'grid_source' && intervalStart < this.dedicatedGridFromMs
                        } };
                }
                catch {
                    return { ...identity, status: 'unavailable', interval: null };
                }
            }));
            const value = { from: new Date(start).toISOString(), to, meters };
            if (!this.cachedSourceIntervals || this.cachedSourceIntervals.value.to <= to) {
                this.cachedSourceIntervals = { value, expiresAt: now + this.cacheTtlMs };
            }
            return value;
        });
    }
    async getEnergyMix(period, forceRefresh = false, customRange) {
        const cacheKey = `${period}:${customRange?.from ?? 'preset'}:${customRange?.to ?? 'preset'}`;
        const cached = this.cachedEnergyMix.get(cacheKey);
        const completedThrough = resolveEnergyMixRange(Date.now(), period, customRange).end;
        if (!forceRefresh && cached && cached.expiresAt > Date.now() && Date.parse(cached.value.range.to) >= completedThrough) {
            return this.asCached(cached.value);
        }
        const snapshotKey = `energy-mix-v7:${this.sourceSnapshotVersion()}:${await this.tariffSnapshotVersion()}:${cacheKey}`;
        if (!forceRefresh) {
            const retained = await this.getRetainedSnapshot(snapshotKey);
            if (retained && retained.value.summary.solarVsGrid && retained.value.summary.solarVsGenerator) {
                if (Date.parse(retained.value.range.to) < completedThrough) {
                    try {
                        return await this.runSingleFlight(snapshotKey, () => this.buildEnergyMix(period, true, customRange));
                    }
                    catch {
                        return this.asCached(retained.value);
                    }
                }
                if (!retained.value.hourlyProfile || this.snapshotIsStale(retained.retrievedAt, Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS))) {
                    this.refreshInBackground(snapshotKey, () => this.buildEnergyMix(period, true, customRange));
                }
                return this.asCached(retained.value);
            }
        }
        return this.runSingleFlight(snapshotKey, () => this.buildEnergyMix(period, forceRefresh, customRange));
    }
    async buildEnergyMix(period, forceRefresh = false, customRange) {
        const now = Date.now();
        const cacheKey = `${period}:${customRange?.from ?? 'preset'}:${customRange?.to ?? 'preset'}`;
        const cached = this.cachedEnergyMix.get(cacheKey);
        const range = resolveEnergyMixRange(now, period, customRange);
        const rangeStartMs = range.start;
        const rangeEndMs = range.end;
        if (!forceRefresh && cached && cached.expiresAt > now && Date.parse(cached.value.range.to) >= rangeEndMs) {
            return this.asCached(cached.value);
        }
        if (!Number.isFinite(rangeStartMs) || !Number.isFinite(rangeEndMs) || rangeEndMs < rangeStartMs) {
            throw new Error('invalid_energy_mix_range');
        }
        const overview = await this.getOverview(forceRefresh);
        const sourceMeters = overview.meters.filter((meter) => meter.operationalRole === 'solar_source' ||
            meter.operationalRole === 'grid_source' ||
            meter.operationalRole === 'generator_source');
        const solarConfigured = sourceMeters.some((meter) => meter.operationalRole === 'solar_source');
        const gridConfigured = sourceMeters.some((meter) => meter.operationalRole === 'grid_source');
        const generatorMeters = sourceMeters.filter((meter) => meter.operationalRole === 'generator_source');
        const generatorConfigured = generatorMeters.length > 0;
        const sourceTopology = this.sourceTopology(generatorMeters, rangeStartMs, rangeEndMs);
        const { gridSourceIncludesGenerator } = sourceTopology;
        const topologyWarnings = [
            ...(gridSourceIncludesGenerator
                ? ['The conventional meter measures shared AEDC/generator supply. Dedicated generator readings are shown independently and excluded from the combined total while the feeds overlap.']
                : rangeStartMs < this.dedicatedGridFromMs
                    ? ['Conventional supply includes historical shared readings. The AEDC contribution chart uses dedicated readings only.']
                    : []),
            ...(sourceTopology.generatorMeterStatus === 'awaiting_first_reading'
                ? ['The generator meter is assigned and awaiting its first reading.']
                : !generatorConfigured ? ['No dedicated generator source meter is currently classified.'] : [])
        ];
        // During the first hour after midnight in Lagos, "Today" has no completed
        // hourly interval yet. That is a valid empty reporting window, not a
        // provider outage or an invalid request.
        if (rangeEndMs === rangeStartMs) {
            const emptyIntervals = new Map();
            const result = {
                dataSource: {
                    provider: 'SteamaCo',
                    mode: 'live_read_only',
                    retrievedAt: new Date(now).toISOString(),
                    scope: 'provider_meter_directives',
                    cached: false
                },
                period,
                range: {
                    from: new Date(rangeStartMs).toISOString(),
                    to: new Date(rangeEndMs).toISOString(),
                    timezone: 'Africa/Lagos'
                },
                target: {
                    solarMinimumPercent: SOLAR_TARGET_MINIMUM,
                    solarMaximumPercent: SOLAR_TARGET_MAXIMUM
                },
                sourceTopology,
                summary: {
                    solarKwh: 0,
                    gridKwh: 0,
                    generatorKwh: 0,
                    totalKwh: 0,
                    registerRecoveredKwh: 0,
                    registerRecoveryEvents: 0,
                    ignoredRegisterDrops: 0,
                    solarPercent: 0,
                    gridPercent: 0,
                    generatorPercent: 0,
                    generatorConfigured,
                    generatorActiveIntervals: generatorConfigured ? 0 : null,
                    estimatedGeneratorRuntimeHours: generatorConfigured ? 0 : null,
                    targetStatus: 'no_data',
                    solarVsGrid: buildPairComparison(emptyIntervals, emptyIntervals, solarConfigured && gridConfigured, rangeStartMs, rangeEndMs),
                    solarVsGenerator: buildPairComparison(emptyIntervals, emptyIntervals, solarConfigured && generatorConfigured, rangeStartMs, rangeEndMs),
                    matchedIntervals: 0,
                    expectedIntervals: 0,
                    coveragePercent: 0
                },
                sourceMeters: sourceMeters.map((meter) => ({
                    providerId: meter.providerId,
                    meterNumber: meter.meterNumber,
                    name: meter.name,
                    role: meter.operationalRole,
                    observedIntervals: 0,
                    recordedUsageKwh: 0,
                    registerRecoveredKwh: 0,
                    registerRecoveryEvents: 0,
                    ignoredRegisterDrops: 0,
                    firstReadingAt: null,
                    latestReadingAt: null
                })),
                buckets: [],
                hourlyProfile: [],
                warnings: [
                    'No completed hourly interval exists yet for the selected day. Today begins after the first hour is completed in Africa/Lagos.',
                    ...topologyWarnings
                ]
            };
            this.cachedEnergyMix.set(cacheKey, {
                value: result,
                expiresAt: now + Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS)
            });
            await this.retainSnapshot(`energy-mix-v7:${this.sourceSnapshotVersion()}:${await this.tariffSnapshotVersion()}:${cacheKey}`, result, result.dataSource.retrievedAt);
            return result;
        }
        const tariffVersions = await this.tariffRepository.listForRange(TARIFF_SCOPE_KEY, new Date(rangeStartMs).toISOString(), new Date(rangeEndMs).toISOString());
        const histories = await Promise.all(sourceMeters.map(async (meter) => ({
            meter,
            usage: await this.getAuthoritativeMeterUsage(meter, rangeStartMs, rangeEndMs, forceRefresh)
        })));
        const roleIntervals = {
            solar_source: new Map(),
            grid_source: new Map(),
            generator_source: new Map()
        };
        const comparisonRoleIntervals = {
            solar_source: new Map(),
            grid_source: new Map(),
            generator_source: new Map()
        };
        const roleRecoveredIntervals = {
            solar_source: new Map(),
            grid_source: new Map(),
            generator_source: new Map()
        };
        const sourceSummaries = [];
        for (const history of histories) {
            const meterIntervals = new Map();
            for (const reading of history.usage.readings) {
                meterIntervals.set(reading.intervalStart, reading);
            }
            for (const [intervalStart, reading] of meterIntervals) {
                const roleMap = roleIntervals[history.meter.operationalRole];
                roleMap.set(intervalStart, (roleMap.get(intervalStart) ?? 0) + reading.usageKwh);
                const recoveredMap = roleRecoveredIntervals[history.meter.operationalRole];
                recoveredMap.set(intervalStart, (recoveredMap.get(intervalStart) ?? 0) + reading.registerRecoveredKwh);
                if (history.usage.recordedIntervalKeys.has(intervalStart)) {
                    const comparisonMap = comparisonRoleIntervals[history.meter.operationalRole];
                    comparisonMap.set(intervalStart, (comparisonMap.get(intervalStart) ?? 0) + reading.recordedUsageKwh);
                }
            }
            const ordered = Array.from(meterIntervals.values()).sort((left, right) => left.timestamp.localeCompare(right.timestamp));
            sourceSummaries.push({
                providerId: history.meter.providerId,
                meterNumber: history.meter.meterNumber,
                name: history.meter.name,
                role: history.meter.operationalRole,
                observedIntervals: history.usage.recordedIntervalKeys.size,
                recordedUsageKwh: history.usage.recordedUsageKwh,
                registerRecoveredKwh: history.usage.registerRecoveredKwh,
                registerRecoveryEvents: history.usage.recoveryEvents.length,
                ignoredRegisterDrops: history.usage.ignoredRegisterDrops,
                firstReadingAt: ordered[0]?.timestamp ?? null,
                latestReadingAt: ordered.at(-1)?.timestamp ?? null
            });
        }
        const buckets = createEnergyBuckets(period, rangeStartMs, rangeEndMs);
        const bucketsByKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
        const matchedIntervalKeys = Array.from(comparisonRoleIntervals.solar_source.keys()).filter((key) => comparisonRoleIntervals.grid_source.has(key) ||
            (Date.parse(key) >= this.dedicatedGridFromMs && comparisonRoleIntervals.generator_source.has(key)));
        const addRoleToBuckets = (intervals, recoveredIntervals, role) => {
            let total = 0;
            for (const [intervalKey, usageKwh] of intervals) {
                const intervalMs = new Date(intervalKey).getTime();
                if (intervalMs < rangeStartMs || intervalMs >= rangeEndMs ||
                    (role === 'generator_source' && intervalMs < this.dedicatedGridFromMs))
                    continue;
                total += usageKwh;
                const bucketKey = new Date(startOfEnergyBucket(intervalMs, period)).toISOString();
                const bucket = bucketsByKey.get(bucketKey);
                if (!bucket)
                    continue;
                if (role === 'solar_source') {
                    bucket.solarKwh += usageKwh;
                    bucket.sourceReadings.solar = true;
                }
                else if (role === 'grid_source') {
                    bucket.gridKwh += usageKwh;
                    bucket.sourceReadings.grid = true;
                }
                else {
                    bucket.generatorKwh += usageKwh;
                    bucket.sourceReadings.generator = true;
                }
                const tariff = tariffAt(tariffVersions, intervalKey);
                const valueNgn = tariff ? usageKwh * tariff.retailNgnPerKwh : 0;
                if (!tariff)
                    bucket.unpricedKwh += usageKwh;
                bucket.energyValueNgn += valueNgn;
                if (role === 'solar_source')
                    bucket.solarValueNgn += valueNgn;
                if (role === 'grid_source')
                    bucket.gridValueNgn += valueNgn;
                if (role === 'generator_source')
                    bucket.generatorValueNgn += valueNgn;
                bucket.registerRecoveredKwh += recoveredIntervals.get(intervalKey) ?? 0;
            }
            return roundEnergy(total);
        };
        let solarKwh = addRoleToBuckets(roleIntervals.solar_source, roleRecoveredIntervals.solar_source, 'solar_source');
        let gridKwh = addRoleToBuckets(roleIntervals.grid_source, roleRecoveredIntervals.grid_source, 'grid_source');
        let generatorKwh = addRoleToBuckets(roleIntervals.generator_source, roleRecoveredIntervals.generator_source, 'generator_source');
        for (const intervalKey of matchedIntervalKeys) {
            const intervalMs = new Date(intervalKey).getTime();
            if (intervalMs < rangeStartMs || intervalMs >= rangeEndMs)
                continue;
            const bucketKey = new Date(startOfEnergyBucket(intervalMs, period)).toISOString();
            const bucket = bucketsByKey.get(bucketKey);
            if (bucket)
                bucket.matchedIntervals += 1;
        }
        const generatorActiveIntervals = Array.from(comparisonRoleIntervals.generator_source.entries()).filter(([key, usageKwh]) => {
            const intervalMs = new Date(key).getTime();
            return intervalMs >= rangeStartMs && intervalMs < rangeEndMs && usageKwh > 0;
        }).length;
        for (const bucket of buckets) {
            bucket.solarKwh = roundEnergy(bucket.solarKwh);
            bucket.gridKwh = roundEnergy(bucket.gridKwh);
            bucket.generatorKwh = roundEnergy(bucket.generatorKwh);
            bucket.registerRecoveredKwh = roundEnergy(bucket.registerRecoveredKwh);
            bucket.unpricedKwh = roundEnergy(bucket.unpricedKwh);
            bucket.energyValueNgn = roundMoney(bucket.energyValueNgn);
            bucket.solarValueNgn = roundMoney(bucket.solarValueNgn);
            bucket.gridValueNgn = roundMoney(bucket.gridValueNgn);
            bucket.generatorValueNgn = roundMoney(bucket.generatorValueNgn);
            bucket.totalKwh = roundEnergy(bucket.solarKwh + bucket.gridKwh + bucket.generatorKwh);
            bucket.solarPercent = bucket.totalKwh > 0 ? roundPercent((bucket.solarKwh / bucket.totalKwh) * 100) : 0;
            bucket.gridPercent = bucket.totalKwh > 0 ? roundPercent((bucket.gridKwh / bucket.totalKwh) * 100) : 0;
            bucket.generatorPercent = bucket.totalKwh > 0
                ? roundPercent((bucket.generatorKwh / bucket.totalKwh) * 100)
                : 0;
            bucket.coveragePercent = bucket.expectedIntervals > 0
                ? roundPercent((bucket.matchedIntervals / bucket.expectedIntervals) * 100)
                : 0;
        }
        solarKwh = roundEnergy(solarKwh);
        gridKwh = roundEnergy(gridKwh);
        generatorKwh = roundEnergy(generatorKwh);
        const totalKwh = roundEnergy(solarKwh + gridKwh + generatorKwh);
        const solarPercent = totalKwh > 0 ? roundPercent((solarKwh / totalKwh) * 100) : 0;
        const gridPercent = totalKwh > 0 ? roundPercent((gridKwh / totalKwh) * 100) : 0;
        const generatorPercent = totalKwh > 0 ? roundPercent((generatorKwh / totalKwh) * 100) : 0;
        const solarVsGrid = buildPairComparison(comparisonRoleIntervals.solar_source, comparisonRoleIntervals.grid_source, solarConfigured && gridConfigured, gridSourceIncludesGenerator ? rangeStartMs : Math.max(rangeStartMs, this.dedicatedGridFromMs), rangeEndMs);
        const solarVsGenerator = buildPairComparison(comparisonRoleIntervals.solar_source, comparisonRoleIntervals.generator_source, solarConfigured && generatorConfigured, gridSourceIncludesGenerator ? rangeStartMs : Math.max(rangeStartMs, this.dedicatedGridFromMs), rangeEndMs);
        const expectedIntervals = Math.max(0, Math.round((rangeEndMs - rangeStartMs) / HOUR_MS));
        const matchedIntervals = matchedIntervalKeys.filter((key) => {
            const timestamp = new Date(key).getTime();
            return timestamp >= rangeStartMs && timestamp < rangeEndMs;
        }).length;
        const registerRecoveredKwh = roundEnergy(buckets.reduce((sum, bucket) => sum + bucket.registerRecoveredKwh, 0));
        const accountedSources = sourceSummaries.filter((source) => !gridSourceIncludesGenerator || source.role !== 'generator_source');
        const registerRecoveryEvents = accountedSources.reduce((sum, source) => sum + source.registerRecoveryEvents, 0);
        const ignoredRegisterDrops = sourceSummaries.reduce((sum, source) => sum + source.ignoredRegisterDrops, 0);
        const intervalExcessEvents = histories.reduce((sum, history) => sum + history.usage.intervalExcessEvents, 0);
        const targetStatus = energyMixTargetStatus(totalKwh > 0 ? solarPercent : null);
        const warnings = [
            'Overall energy totals use recorded interval consumption plus cumulative-register movement recovered after connectivity gaps.',
            'Pairwise solar-complement percentages use only genuinely time-matched interval readings; recovered register jumps are excluded because their original hourly timing is unknown.'
        ];
        if (registerRecoveredKwh > 0) {
            warnings.push(`${registerRecoveredKwh.toFixed(2)} kWh was recovered from ${registerRecoveryEvents} cumulative-register movement event(s) and posted when each higher reading arrived.`);
        }
        if (ignoredRegisterDrops > 0) {
            warnings.push(`${ignoredRegisterDrops} lower cumulative-register reading(s) were ignored to prevent malformed or reset values from creating false energy increases.`);
        }
        if (intervalExcessEvents > 0) {
            warnings.push(`${intervalExcessEvents} register segment(s) contained more interval usage than register movement; recorded intervals were retained and no negative recovery was applied.`);
        }
        if (!sourceMeters.some((meter) => meter.operationalRole === 'solar_source')) {
            warnings.push('No solar source meter is currently classified.');
        }
        if (!sourceMeters.some((meter) => meter.operationalRole === 'grid_source')) {
            warnings.push('No grid source meter is currently classified.');
        }
        warnings.push(...topologyWarnings);
        const intervalKeysByRole = {
            solar_source: histories.filter(({ meter }) => meter.operationalRole === 'solar_source'),
            grid_source: histories.filter(({ meter }) => meter.operationalRole === 'grid_source'),
            generator_source: histories.filter(({ meter }) => meter.operationalRole === 'generator_source')
        };
        const recordedKwh = (role, key) => {
            const meters = intervalKeysByRole[role];
            if (!meters.length || !meters.every(({ usage }) => usage.recordedIntervalKeys.has(key)))
                return null;
            const value = comparisonRoleIntervals[role].get(key);
            return value === undefined ? null : roundEnergy(value);
        };
        const profileStartMs = Math.max(rangeStartMs, startOfEnergyBucket(rangeEndMs - 1, 'daily'));
        const hourlyProfile = [];
        for (let hour = profileStartMs; hour < rangeEndMs; hour += HOUR_MS) {
            const from = new Date(hour).toISOString();
            hourlyProfile.push({
                from,
                to: new Date(hour + HOUR_MS).toISOString(),
                solarKwh: recordedKwh('solar_source', from),
                gridKwh: recordedKwh('grid_source', from),
                generatorKwh: recordedKwh('generator_source', from)
            });
        }
        const result = {
            dataSource: {
                provider: 'SteamaCo',
                mode: 'live_read_only',
                retrievedAt: new Date(now).toISOString(),
                scope: 'provider_meter_directives',
                cached: false
            },
            period,
            range: {
                from: new Date(rangeStartMs).toISOString(),
                to: new Date(rangeEndMs).toISOString(),
                timezone: 'Africa/Lagos'
            },
            target: {
                solarMinimumPercent: SOLAR_TARGET_MINIMUM,
                solarMaximumPercent: SOLAR_TARGET_MAXIMUM
            },
            sourceTopology,
            summary: {
                solarKwh,
                gridKwh,
                generatorKwh,
                totalKwh,
                registerRecoveredKwh,
                registerRecoveryEvents,
                ignoredRegisterDrops,
                solarPercent,
                gridPercent,
                generatorPercent,
                generatorConfigured,
                generatorActiveIntervals: generatorConfigured ? generatorActiveIntervals : null,
                estimatedGeneratorRuntimeHours: generatorConfigured ? generatorActiveIntervals : null,
                targetStatus,
                solarVsGrid,
                solarVsGenerator,
                matchedIntervals,
                expectedIntervals,
                coveragePercent: expectedIntervals > 0 ? roundPercent((matchedIntervals / expectedIntervals) * 100) : 0
            },
            sourceMeters: sourceSummaries,
            buckets,
            hourlyProfile,
            warnings
        };
        this.cachedEnergyMix.set(cacheKey, {
            value: result,
            expiresAt: now + Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS)
        });
        await this.retainSnapshot(`energy-mix-v7:${this.sourceSnapshotVersion()}:${await this.tariffSnapshotVersion()}:${cacheKey}`, result, result.dataSource.retrievedAt);
        return result;
    }
    async getUsagePerformance(period, forceRefresh, customRange) {
        const { start, end } = resolveEnergyMixRange(Date.now(), period, customRange);
        const key = `usage:${period}:${start}:${end}:${await this.tariffSnapshotVersion()}`;
        const cached = this.cachedUsagePerformance;
        if (!forceRefresh && cached?.key === key && cached.expiresAt > Date.now()) {
            return this.asCached(cached.value);
        }
        return this.runSingleFlight(key, async () => {
            const mix = await this.getEnergyMix(period, forceRefresh, customRange);
            const overview = await this.getOverview(false);
            const tariff = await this.tariffContext(mix.range.from, mix.range.to, overview.customers);
            const from = Date.parse(mix.range.from);
            const to = Date.parse(mix.range.to);
            const customerBuckets = new Map();
            const customerMeters = [];
            const meters = overview.meters.filter(meter => meter.operationalRole === 'customer_load');
            const charges = from < to
                ? this.getProviderTransactions('UCH', from).then(rows => this.usageChargeTotals(rows, overview, from, to))
                    .catch(() => null)
                : null;
            for (let index = 0; index < meters.length; index += 6) {
                const batch = meters.slice(index, index + 6);
                const results = await Promise.allSettled(batch.map(meter => from < to ? this.getAuthoritativeMeterUsage(meter, from, to, forceRefresh) : null));
                for (const [i, result] of results.entries()) {
                    const meter = batch[i];
                    const usage = result.status === 'fulfilled' ? result.value : null;
                    const row = {
                        providerId: meter.providerId, meterNumber: meter.meterNumber, customerName: meter.customerName,
                        usageKwh: null, valueNgn: null, observedIntervals: usage?.recordedIntervalKeys.size ?? 0,
                        status: result.status === 'rejected' ? 'unavailable' : 'missing'
                    };
                    customerMeters.push(row);
                    if (!usage?.readings.length)
                        continue;
                    let value = 0;
                    let unpriced = false;
                    for (const reading of usage.readings) {
                        const time = Date.parse(reading.intervalStart);
                        if (time < from || time >= to)
                            continue;
                        const bucketKey = new Date(startOfEnergyBucket(time, period)).toISOString();
                        const bucket = customerBuckets.get(bucketKey) ?? (0, usagePerformance_js_1.emptyCustomerUsage)();
                        customerBuckets.set(bucketKey, bucket);
                        bucket.meters.add(meter.providerId);
                        bucket.kwh += reading.usageKwh;
                        bucket.recoveredKwh += reading.registerRecoveredKwh;
                        if (usage.recordedIntervalKeys.has(reading.intervalStart))
                            bucket.intervals++;
                        const rate = tariffAt(tariff.versions, reading.intervalStart);
                        if (!rate && reading.usageKwh > 0) {
                            bucket.unpricedKwh += reading.usageKwh;
                            unpriced = true;
                        }
                        const amount = reading.usageKwh * (rate?.retailNgnPerKwh ?? 0);
                        bucket.valueNgn += amount;
                        value += amount;
                        row.usageKwh = (row.usageKwh ?? 0) + reading.usageKwh;
                    }
                    if (row.usageKwh !== null) {
                        row.usageKwh = roundEnergy(row.usageKwh);
                        row.valueNgn = unpriced ? null : roundMoney(value);
                        row.status = 'reported';
                    }
                }
            }
            customerMeters.sort((a, b) => (b.usageKwh ?? -1) - (a.usageKwh ?? -1) ||
                a.meterNumber.localeCompare(b.meterNumber, undefined, { numeric: true }));
            const value = {
                dataSource: { retrievedAt: mix.dataSource.retrievedAt, cached: mix.dataSource.cached },
                period, range: mix.range, sourceTopology: mix.sourceTopology,
                tariff: { band: tariff.versions[0]?.tariffBand ?? tariff.current.tariffBand,
                    rates: Array.from(new Set(tariff.versions.map(version => version.retailNgnPerKwh))) },
                ...(0, usagePerformance_js_1.usagePeriods)(mix, customerBuckets, this.dedicatedGridFromMs),
                customerMeters, usageCharges: await charges
            };
            const ttl = value.usageCharges && !customerMeters.some(meter => meter.status === 'unavailable')
                ? ENERGY_MIX_CACHE_TTL_MS : this.cacheTtlMs;
            this.cachedUsagePerformance = { key, value, expiresAt: Date.now() + ttl };
            return value;
        });
    }
    usageChargeTotals(rows, overview, from, to) {
        const transactionRole = this.transactionRoleResolver(overview);
        let source = 0;
        let customer = 0;
        let sourceEntries = 0;
        let customerEntries = 0;
        let unmappedEntries = 0;
        for (const row of rows) {
            const interval = floorHour(Date.parse(row.timestamp)) - HOUR_MS;
            if (interval < from || interval >= to)
                continue;
            const role = transactionRole(row);
            if (role === 'customer_load') {
                customer -= row.amount;
                customerEntries++;
            }
            else if (role === 'solar_source' || role === 'grid_source' || role === 'generator_source') {
                if (role === 'generator_source' && interval < this.dedicatedGridFromMs)
                    continue;
                source -= row.amount;
                sourceEntries++;
            }
            else {
                unmappedEntries++;
            }
        }
        return {
            sourceNgn: sourceEntries ? roundMoney(source) : null,
            customerNgn: customerEntries ? roundMoney(customer) : null,
            sourceEntries, customerEntries, unmappedEntries
        };
    }
    transactionRoleResolver(overview) {
        const roleByMeterNumber = new Map(overview.meters.map((meter) => [canonicalMeterNumber(meter.meterNumber), meter.operationalRole]));
        const roleByCustomerId = new Map();
        for (const meter of overview.meters) {
            if (meter.customerId)
                roleByCustomerId.set(meter.customerId, meter.operationalRole);
        }
        for (const customer of overview.customers) {
            const roles = assignedMeterNumbers(customer)
                .map((meterNumber) => roleByMeterNumber.get(canonicalMeterNumber(meterNumber)))
                .filter((role) => Boolean(role));
            if (roles.length === 1)
                roleByCustomerId.set(customer.providerId, roles[0]);
        }
        const transactionRole = (transaction) => {
            const customerRole = roleByCustomerId.get(transaction.customerId);
            const meterRole = roleByMeterNumber.get(canonicalMeterNumber(transaction.meterNumber));
            if (meterRole === 'generator_source' && Date.parse(transaction.timestamp) <
                this.generatorAssignmentStart(transaction.meterNumber))
                return customerRole ?? 'distribution_or_bulk';
            return customerRole ?? meterRole ?? 'unknown';
        };
        return transactionRole;
    }
    async getRevenueAnalysis(period, forceRefresh = false, customRange) {
        const cacheKey = `${period}:${customRange?.from ?? 'preset'}:${customRange?.to ?? 'preset'}`;
        const cached = this.cachedRevenueAnalysis.get(cacheKey);
        if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
            return this.asCached(cached.value);
        }
        const snapshotKey = `revenue-v7:${this.sourceSnapshotVersion()}:${await this.tariffSnapshotVersion()}:${cacheKey}`;
        if (!forceRefresh) {
            const retained = await this.getRetainedSnapshot(snapshotKey);
            if (retained) {
                if (this.snapshotIsStale(retained.retrievedAt, Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS))) {
                    this.refreshInBackground(snapshotKey, () => this.buildRevenueAnalysis(period, true, customRange));
                }
                return this.asCached(retained.value);
            }
        }
        return this.runSingleFlight(snapshotKey, () => this.buildRevenueAnalysis(period, forceRefresh, customRange));
    }
    async buildRevenueAnalysis(period, forceRefresh = false, customRange) {
        const now = Date.now();
        const cacheKey = `${period}:${customRange?.from ?? 'preset'}:${customRange?.to ?? 'preset'}`;
        const cached = this.cachedRevenueAnalysis.get(cacheKey);
        if (!forceRefresh && cached && cached.expiresAt > now) {
            return { ...cached.value, dataSource: { ...cached.value.dataSource, cached: true } };
        }
        const energyMix = await this.getEnergyMix(period, forceRefresh, customRange);
        const rangeStartMs = new Date(energyMix.range.from).getTime();
        const rangeEndMs = new Date(energyMix.range.to).getTime();
        const [usageChargesResult, paymentsResult, overviewResult] = await Promise.allSettled([
            this.getProviderTransactions('UCH', rangeStartMs),
            this.getProviderTransactions('PAY', rangeStartMs),
            this.getOverview(false)
        ]);
        if (usageChargesResult.status === 'rejected')
            throw usageChargesResult.reason;
        if (overviewResult.status === 'rejected')
            throw overviewResult.reason;
        const usageCharges = usageChargesResult.value;
        const payments = paymentsResult.status === 'fulfilled'
            ? paymentsResult.value.filter((transaction) => !(0, prepaidReference_js_1.isPrepaidTestReference)(transaction.reference)) : [];
        const overview = overviewResult.value;
        const tariff = await this.tariffContext(energyMix.range.from, energyMix.range.to, overview.customers);
        const transactionRole = this.transactionRoleResolver(overview);
        const buckets = energyMix.buckets.map((bucket) => ({
            key: bucket.key,
            label: bucket.label,
            from: bucket.from,
            to: bucket.to,
            solarKwh: bucket.solarKwh,
            gridKwh: bucket.gridKwh,
            generatorKwh: bucket.generatorKwh,
            totalKwh: bucket.totalKwh,
            registerRecoveredKwh: bucket.registerRecoveredKwh,
            coveragePercent: bucket.coveragePercent,
            customerUsageChargeNgn: 0,
            usageChargeTransactions: 0,
            sourceAccountChargeNgn: 0,
            sourceAccountTransactions: 0,
            solarSourceAccountChargeNgn: 0,
            gridSourceAccountChargeNgn: 0,
            generatorSourceAccountChargeNgn: 0,
            unclassifiedUsageChargeNgn: 0,
            unclassifiedUsageChargeTransactions: 0,
            recordedPaymentNgn: null,
            paymentTransactions: 0,
            solarAttributedChargeNgn: 0,
            gridAttributedChargeNgn: 0,
            generatorAttributedChargeNgn: 0,
            energyValueNgn: bucket.energyValueNgn,
            accruedEnergyRevenueNgn: bucket.energyValueNgn,
            solarAccruedRevenueNgn: bucket.solarValueNgn,
            sharedSupplyAccruedRevenueNgn: bucket.gridValueNgn,
            generatorAccruedRevenueNgn: bucket.generatorValueNgn
        }));
        const bucketsByKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
        let latestCustomerUsageChargeAt = null;
        let latestSourceAccountChargeAt = null;
        for (const transaction of usageCharges) {
            const timestampMs = new Date(transaction.timestamp).getTime();
            const intervalStartMs = floorHour(timestampMs) - HOUR_MS;
            if (intervalStartMs < rangeStartMs || intervalStartMs >= rangeEndMs)
                continue;
            const bucket = bucketsByKey.get(new Date(startOfEnergyBucket(intervalStartMs, period)).toISOString());
            if (!bucket)
                continue;
            const role = transactionRole(transaction);
            if (role === 'customer_load') {
                bucket.customerUsageChargeNgn += -transaction.amount;
                bucket.usageChargeTransactions += 1;
                if (!latestCustomerUsageChargeAt || transaction.timestamp > latestCustomerUsageChargeAt) {
                    latestCustomerUsageChargeAt = transaction.timestamp;
                }
            }
            else if (role === 'solar_source' || role === 'grid_source' || role === 'generator_source') {
                const amount = -transaction.amount;
                bucket.sourceAccountChargeNgn += amount;
                bucket.sourceAccountTransactions += 1;
                if (role === 'solar_source')
                    bucket.solarSourceAccountChargeNgn += amount;
                if (role === 'grid_source')
                    bucket.gridSourceAccountChargeNgn += amount;
                if (role === 'generator_source')
                    bucket.generatorSourceAccountChargeNgn += amount;
                if (!latestSourceAccountChargeAt || transaction.timestamp > latestSourceAccountChargeAt) {
                    latestSourceAccountChargeAt = transaction.timestamp;
                }
            }
            else {
                bucket.unclassifiedUsageChargeNgn += -transaction.amount;
                bucket.unclassifiedUsageChargeTransactions += 1;
            }
        }
        for (const transaction of payments) {
            const timestampMs = new Date(transaction.timestamp).getTime();
            if (timestampMs < rangeStartMs || timestampMs >= rangeEndMs)
                continue;
            const bucket = bucketsByKey.get(new Date(startOfEnergyBucket(timestampMs, period)).toISOString());
            if (!bucket)
                continue;
            if (transactionRole(transaction) !== 'customer_load')
                continue;
            bucket.recordedPaymentNgn = (bucket.recordedPaymentNgn ?? 0) + transaction.amount;
            bucket.paymentTransactions += 1;
        }
        for (const bucket of buckets) {
            bucket.customerUsageChargeNgn = roundMoney(Math.max(0, bucket.customerUsageChargeNgn));
            bucket.sourceAccountChargeNgn = roundMoney(Math.max(0, bucket.sourceAccountChargeNgn));
            bucket.solarSourceAccountChargeNgn = roundMoney(Math.max(0, bucket.solarSourceAccountChargeNgn));
            bucket.gridSourceAccountChargeNgn = roundMoney(Math.max(0, bucket.gridSourceAccountChargeNgn));
            bucket.generatorSourceAccountChargeNgn = roundMoney(Math.max(0, bucket.generatorSourceAccountChargeNgn));
            bucket.unclassifiedUsageChargeNgn = roundMoney(Math.max(0, bucket.unclassifiedUsageChargeNgn));
            if (bucket.recordedPaymentNgn !== null) {
                bucket.recordedPaymentNgn = roundMoney(Math.max(0, bucket.recordedPaymentNgn));
            }
            if (bucket.totalKwh > 0) {
                bucket.solarAttributedChargeNgn = roundMoney(bucket.customerUsageChargeNgn * (bucket.solarKwh / bucket.totalKwh));
                bucket.gridAttributedChargeNgn = roundMoney(bucket.customerUsageChargeNgn * (bucket.gridKwh / bucket.totalKwh));
                bucket.generatorAttributedChargeNgn = roundMoney(Math.max(0, bucket.customerUsageChargeNgn - bucket.solarAttributedChargeNgn - bucket.gridAttributedChargeNgn));
            }
        }
        const customerUsageChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.customerUsageChargeNgn, 0));
        const sourceAccountChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.sourceAccountChargeNgn, 0));
        const solarSourceAccountChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.solarSourceAccountChargeNgn, 0));
        const gridSourceAccountChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.gridSourceAccountChargeNgn, 0));
        const generatorSourceAccountChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.generatorSourceAccountChargeNgn, 0));
        const unclassifiedUsageChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.unclassifiedUsageChargeNgn, 0));
        const customerPaymentTransactions = buckets.reduce((sum, bucket) => sum + bucket.paymentTransactions, 0);
        const collectionsAvailable = customerPaymentTransactions > 0;
        const recordedPaymentNgn = collectionsAvailable
            ? roundMoney(buckets.reduce((sum, bucket) => sum + (bucket.recordedPaymentNgn ?? 0), 0))
            : null;
        const solarAttributedChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.solarAttributedChargeNgn, 0));
        const gridAttributedChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.gridAttributedChargeNgn, 0));
        const generatorAttributedChargeNgn = roundMoney(buckets.reduce((sum, bucket) => sum + bucket.generatorAttributedChargeNgn, 0));
        const allocatedCustomerChargeNgn = roundMoney(solarAttributedChargeNgn + gridAttributedChargeNgn + generatorAttributedChargeNgn);
        const unallocatedCustomerChargeNgn = roundMoney(Math.max(0, customerUsageChargeNgn - allocatedCustomerChargeNgn));
        const chargeAllocationCoveragePercent = customerUsageChargeNgn > 0
            ? roundPercent((allocatedCustomerChargeNgn / customerUsageChargeNgn) * 100)
            : null;
        const warnings = [
            'Accrued energy revenue is measured consumption multiplied by the configured Band A retail tariff; it does not depend on when customers purchase credit or make payment.',
            energyMix.sourceTopology.gridSourceIncludesGenerator
                ? 'The conventional-supply meter is valued as shared supply. Generator meter readings are excluded from that value while the feeds overlap.'
                : 'AEDC grid and generator energy are reported separately when both dedicated source meters are configured.',
            'Customer UCH and PAY entries are retained as separate ledger and collections evidence; they do not drive accrued energy revenue.',
            'Actual AEDC, generator and solar operating costs are not configured. Energy revenue is an operational valuation, not a supplier payable or profit figure.',
            `${tariff.versions.length} effective tariff version(s) were applied to this reporting window. The current ${tariff.current.tariffBand} rate is NGN ${tariff.current.retailNgnPerKwh.toFixed(2)} per kWh.`,
            ...energyMix.warnings
        ];
        if (!collectionsAvailable) {
            warnings.unshift('No customer-load PAY transaction was returned for this period, so actual cash collections are unavailable.');
        }
        if (tariff.mismatchedCustomerCount > 0) {
            warnings.unshift(`${tariff.mismatchedCustomerCount} customer tariff(s) differ from the current effective MSM rate; the existing tariff version remains active until the provider accounts agree.`);
        }
        if (paymentsResult.status === 'rejected') {
            warnings.unshift('The provider payment ledger could not be retrieved; collections remain unavailable.');
        }
        if (sourceAccountChargeNgn > 0) {
            warnings.unshift(`${sourceAccountChargeNgn.toFixed(2)} NGN of source-account UCH debits was retained and excluded from customer revenue.`);
        }
        if (unclassifiedUsageChargeNgn > 0) {
            warnings.unshift(`${unclassifiedUsageChargeNgn.toFixed(2)} NGN of UCH entries could not be mapped to a meter role and was excluded pending classification.`);
        }
        const result = {
            dataSource: {
                provider: 'SteamaCo',
                mode: 'live_read_only',
                retrievedAt: new Date(now).toISOString(),
                scope: 'provider_usage_charge_ledger_and_meter_directives',
                cached: false
            },
            period,
            range: energyMix.range,
            tariff: {
                retailNgnPerKwh: tariff.current.retailNgnPerKwh,
                tariffBand: tariff.current.tariffBand,
                currency: 'NGN',
                status: tariff.status,
                effectiveFrom: tariff.current.effectiveFrom,
                source: tariff.current.source,
                versionsApplied: tariff.versions.length,
                mismatchedCustomerCount: tariff.mismatchedCustomerCount
            },
            sourceTopology: energyMix.sourceTopology,
            costs: {
                status: 'not_configured',
                aedcSupplierPayableNgn: null,
                generatorFuelCostNgn: null,
                solarOperatingCostNgn: null
            },
            summary: {
                customerUsageChargeNgn,
                usageChargeTransactions: buckets.reduce((sum, bucket) => sum + bucket.usageChargeTransactions, 0),
                sourceAccountChargeNgn,
                sourceAccountTransactions: buckets.reduce((sum, bucket) => sum + bucket.sourceAccountTransactions, 0),
                solarSourceAccountChargeNgn,
                gridSourceAccountChargeNgn,
                generatorSourceAccountChargeNgn,
                unclassifiedUsageChargeNgn,
                unclassifiedUsageChargeTransactions: buckets.reduce((sum, bucket) => sum + bucket.unclassifiedUsageChargeTransactions, 0),
                excludedUsageChargeNgn: roundMoney(sourceAccountChargeNgn + unclassifiedUsageChargeNgn),
                latestCustomerUsageChargeAt,
                latestSourceAccountChargeAt,
                recordedPaymentNgn,
                paymentTransactions: customerPaymentTransactions,
                collectionsAvailable,
                energyValueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.energyValueNgn, 0)),
                accruedEnergyRevenueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.accruedEnergyRevenueNgn, 0)),
                solarAccruedRevenueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.solarAccruedRevenueNgn, 0)),
                sharedSupplyAccruedRevenueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.sharedSupplyAccruedRevenueNgn, 0)),
                generatorAccruedRevenueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.generatorAccruedRevenueNgn, 0)),
                solarAttributedChargeNgn,
                gridAttributedChargeNgn,
                generatorAttributedChargeNgn,
                unallocatedCustomerChargeNgn,
                chargeAllocationCoveragePercent,
                solarEnergyValueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.solarAccruedRevenueNgn, 0)),
                gridEnergyValueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.sharedSupplyAccruedRevenueNgn, 0)),
                generatorEnergyValueNgn: roundMoney(buckets.reduce((sum, bucket) => sum + bucket.generatorAccruedRevenueNgn, 0)),
                solarKwh: energyMix.summary.solarKwh,
                gridKwh: energyMix.summary.gridKwh,
                generatorKwh: energyMix.summary.generatorKwh,
                totalKwh: energyMix.summary.totalKwh,
                registerRecoveredKwh: energyMix.summary.registerRecoveredKwh,
                registerRecoveryEvents: energyMix.summary.registerRecoveryEvents,
                ignoredRegisterDrops: energyMix.summary.ignoredRegisterDrops,
                solarPercent: energyMix.summary.solarPercent,
                gridPercent: energyMix.summary.gridPercent,
                generatorPercent: energyMix.summary.generatorPercent,
                matchedIntervals: energyMix.summary.matchedIntervals,
                expectedIntervals: energyMix.summary.expectedIntervals,
                coveragePercent: energyMix.summary.coveragePercent
            },
            buckets,
            warnings: Array.from(new Set(warnings))
        };
        this.cachedRevenueAnalysis.set(cacheKey, {
            value: result,
            expiresAt: now + Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS)
        });
        await this.retainSnapshot(`revenue-v7:${this.sourceSnapshotVersion()}:${await this.tariffSnapshotVersion()}:${cacheKey}`, result, result.dataSource.retrievedAt);
        return result;
    }
    async getFloorAnalysis(period, forceRefresh = false, customRange) {
        const cacheKey = `${period}:${customRange?.from ?? 'preset'}:${customRange?.to ?? 'preset'}`;
        const cached = this.cachedFloorAnalysis.get(cacheKey);
        if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
            return this.asCached(cached.value);
        }
        const snapshotKey = `floors-v5:${await this.tariffSnapshotVersion()}:${cacheKey}`;
        if (!forceRefresh) {
            const retained = await this.getRetainedSnapshot(snapshotKey);
            if (retained) {
                if (this.snapshotIsStale(retained.retrievedAt, Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS))) {
                    this.refreshInBackground(snapshotKey, () => this.buildFloorAnalysis(period, true, customRange));
                }
                return this.asCached(retained.value);
            }
        }
        return this.runSingleFlight(snapshotKey, () => this.buildFloorAnalysis(period, forceRefresh, customRange));
    }
    async buildFloorAnalysis(period, forceRefresh = false, customRange) {
        const now = Date.now();
        const cacheKey = `${period}:${customRange?.from ?? 'preset'}:${customRange?.to ?? 'preset'}`;
        const cached = this.cachedFloorAnalysis.get(cacheKey);
        if (!forceRefresh && cached && cached.expiresAt > now) {
            return { ...cached.value, dataSource: { ...cached.value.dataSource, cached: true } };
        }
        const range = resolveEnergyMixRange(now, period, customRange);
        if (!Number.isFinite(range.start) || !Number.isFinite(range.end) || range.end <= range.start) {
            throw new Error('invalid_floor_analysis_range');
        }
        const overview = await this.getOverview(forceRefresh);
        const tariff = await this.tariffContext(new Date(range.start).toISOString(), new Date(range.end).toISOString(), overview.customers);
        const positionInputs = buildFloorPositionInputs(overview.customers, overview.meters);
        const observedAt = new Date(now).toISOString();
        const tenancyTimelines = await this.observeProviderTenancies(positionInputs, observedAt);
        const tenancyTimelineByCustomer = new Map(tenancyTimelines.map((timeline) => [timeline.providerCustomerId, timeline]));
        const meterRequests = positionInputs.flatMap(({ customer, customerMeters }) => customerMeters.map((meter) => ({ customerId: customer.providerId, meter })));
        const historyResults = await Promise.allSettled(meterRequests.map(async ({ meter }) => ({
            meterId: meter.providerId,
            usage: await this.getAuthoritativeMeterUsage(meter, range.start, range.end, forceRefresh)
        })));
        const historiesByMeter = new Map();
        let unavailableMeterCount = 0;
        historyResults.forEach((result, index) => {
            const meterId = meterRequests[index]?.meter.providerId;
            if (!meterId)
                return;
            if (result.status === 'fulfilled')
                historiesByMeter.set(meterId, result.value.usage);
            else
                unavailableMeterCount += 1;
        });
        const expectedHours = Math.max(0, Math.round((range.end - range.start) / HOUR_MS));
        const buckets = createFloorUsageBuckets(period, range.start, range.end);
        const bucketsByKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
        const positions = [];
        for (const { customer, customerMeters, identity } of positionInputs) {
            const uniqueReadings = [];
            let observedIntervalCount = 0;
            for (const meter of customerMeters) {
                const meterUsage = historiesByMeter.get(meter.providerId);
                const meterIntervals = new Map();
                for (const reading of meterUsage?.readings ?? []) {
                    meterIntervals.set(reading.intervalStart, reading);
                }
                observedIntervalCount += meterUsage?.recordedIntervalKeys.size ?? 0;
                for (const reading of meterIntervals.values()) {
                    uniqueReadings.push({
                        ...reading,
                        meterId: meter.providerId,
                        recordedInterval: meterUsage?.recordedIntervalKeys.has(reading.intervalStart) ?? false
                    });
                    const intervalMs = new Date(reading.intervalStart).getTime();
                    const bucket = bucketsByKey.get(new Date(startOfEnergyBucket(intervalMs, period)).toISOString());
                    const floorValue = bucket?.floors.find((entry) => entry.floorKey === identity.floorKey);
                    if (bucket && floorValue) {
                        floorValue.usageKwh += reading.usageKwh;
                        bucket.totalKwh += reading.usageKwh;
                        bucket.registerRecoveredKwh += reading.registerRecoveredKwh;
                    }
                }
            }
            uniqueReadings.sort((left, right) => left.timestamp.localeCompare(right.timestamp));
            const usageKwh = roundEnergy(uniqueReadings.reduce((sum, reading) => sum + reading.usageKwh, 0));
            const registerRecoveredKwh = roundEnergy(uniqueReadings.reduce((sum, reading) => sum + reading.registerRecoveredKwh, 0));
            const expectedIntervals = expectedHours * customerMeters.length;
            const tenancyTimeline = tenancyTimelineByCustomer.get(customer.providerId);
            const attributionByKey = new Map();
            const addAttribution = (key, details, usage, valueNgn, observed) => {
                const item = attributionByKey.get(key) ?? {
                    ...details,
                    usageKwh: 0,
                    estimatedValueNgn: 0,
                    observedIntervals: 0
                };
                item.usageKwh += usage;
                item.estimatedValueNgn += valueNgn;
                if (observed)
                    item.observedIntervals += 1;
                attributionByKey.set(key, item);
            };
            for (const reading of uniqueReadings) {
                const intervalMs = new Date(reading.intervalStart).getTime();
                const effectiveTariff = tariffAt(tariff.versions, reading.intervalStart);
                const rate = effectiveTariff?.retailNgnPerKwh ?? tariff.current.retailNgnPerKwh;
                const tenancy = tenancyTimeline?.tenancies.find((entry) => {
                    const fromMs = new Date(entry.effectiveFrom).getTime();
                    const toMs = entry.effectiveTo ? new Date(entry.effectiveTo).getTime() : Number.POSITIVE_INFINITY;
                    return intervalMs >= fromMs && intervalMs < toMs;
                });
                if (reading.recordedInterval) {
                    addAttribution(tenancy?.id ?? 'unattributed', {
                        tenantName: tenancy?.tenantName ?? 'Historical tenant not recorded',
                        source: tenancy?.source ?? 'unattributed',
                        effectiveFrom: tenancy?.effectiveFrom ?? null,
                        effectiveTo: tenancy?.effectiveTo ?? null
                    }, reading.recordedUsageKwh, reading.recordedUsageKwh * rate, true);
                }
                if (reading.registerRecoveredKwh > 0) {
                    addAttribution('register-recovery-unattributed', {
                        tenantName: 'Connectivity-gap energy (original hour unknown)',
                        source: 'unattributed',
                        effectiveFrom: null,
                        effectiveTo: null
                    }, reading.registerRecoveredKwh, reading.registerRecoveredKwh * rate, false);
                }
            }
            const tenantUsage = Array.from(attributionByKey.values()).map((item) => ({
                ...item,
                usageKwh: roundEnergy(item.usageKwh),
                estimatedValueNgn: roundMoney(item.estimatedValueNgn)
            }));
            const estimatedValueNgn = roundMoney(uniqueReadings.reduce((sum, reading) => {
                const version = tariffAt(tariff.versions, reading.intervalStart);
                return sum + reading.usageKwh * (version?.retailNgnPerKwh ?? tariff.current.retailNgnPerKwh);
            }, 0));
            const attributedUsageKwh = roundEnergy(tenantUsage.filter((item) => item.source !== 'unattributed').reduce((sum, item) => sum + item.usageKwh, 0));
            const unattributedUsageKwh = roundEnergy(Math.max(0, usageKwh - attributedUsageKwh));
            const attributedIntervals = tenantUsage
                .filter((item) => item.source !== 'unattributed')
                .reduce((sum, item) => sum + item.observedIntervals, 0);
            const tenantName = tenancyTimeline?.currentTenantName || customer.lastName || 'No tenant recorded';
            positions.push({
                customerId: customer.providerId,
                providerPositionName: customer.firstName || customer.displayName,
                positionLabel: identity.positionLabel,
                tenantName,
                providerTenantName: customer.lastName,
                tenantRecordSource: tenancyTimeline?.currentTenantSource ?? null,
                providerTenantDrift: tenancyTimeline?.providerDrift ?? false,
                historyTrackedFrom: tenancyTimeline?.historyTrackedFrom ?? null,
                tenancyHistory: tenancyTimeline?.tenancies ?? [],
                tenantUsage,
                attributedUsageKwh,
                unattributedUsageKwh,
                tenantAttributionCoveragePercent: observedIntervalCount > 0
                    ? roundPercent((attributedIntervals / observedIntervalCount) * 100)
                    : 0,
                occupancyStatus: tenantName === 'No tenant recorded'
                    ? 'not_recorded'
                    : isEstatePlaceholder(tenantName)
                        ? 'estate_placeholder'
                        : 'named_tenant',
                floorKey: identity.floorKey,
                floorLabel: identity.floorLabel,
                floorLevel: identity.floorLevel,
                mappingEvidence: identity.mappingEvidence,
                meterIds: customerMeters.map((meter) => meter.providerId),
                meterNumbers: customerMeters.map((meter) => meter.meterNumber).filter(Boolean),
                meterCount: customerMeters.length,
                onlineMeterCount: customerMeters.filter((meter) => meter.connectivity === 'online').length,
                usageKwh,
                registerRecoveredKwh,
                estimatedValueNgn,
                observedIntervals: observedIntervalCount,
                expectedIntervals,
                coveragePercent: expectedIntervals > 0
                    ? roundPercent((observedIntervalCount / expectedIntervals) * 100)
                    : 0,
                firstReadingAt: uniqueReadings[0]?.timestamp ?? null,
                latestReadingAt: uniqueReadings.at(-1)?.timestamp ?? null
            });
        }
        for (const bucket of buckets) {
            bucket.totalKwh = roundEnergy(bucket.totalKwh);
            bucket.registerRecoveredKwh = roundEnergy(bucket.registerRecoveredKwh);
            for (const floor of bucket.floors)
                floor.usageKwh = roundEnergy(floor.usageKwh);
        }
        positions.sort((left, right) => (left.floorLevel ?? 99) - (right.floorLevel ?? 99) || left.positionLabel.localeCompare(right.positionLabel));
        const totalUsageKwh = roundEnergy(positions.reduce((sum, position) => sum + position.usageKwh, 0));
        const unclassifiedUsageKwh = roundEnergy(positions.filter((position) => position.floorKey === 'unclassified').reduce((sum, position) => sum + position.usageKwh, 0));
        const createFloorSummary = (key, label, level) => {
            const floorPositions = positions.filter((position) => position.floorKey === key);
            const usageKwh = roundEnergy(floorPositions.reduce((sum, position) => sum + position.usageKwh, 0));
            const registerRecoveredKwh = roundEnergy(floorPositions.reduce((sum, position) => sum + position.registerRecoveredKwh, 0));
            const attributedUsageKwh = roundEnergy(floorPositions.reduce((sum, position) => sum + position.attributedUsageKwh, 0));
            const unattributedUsageKwh = roundEnergy(Math.max(0, usageKwh - attributedUsageKwh));
            const observedIntervals = floorPositions.reduce((sum, position) => sum + position.observedIntervals, 0);
            const expectedIntervals = floorPositions.reduce((sum, position) => sum + position.expectedIntervals, 0);
            return {
                key,
                label,
                level,
                positionCount: floorPositions.length,
                meteredPositionCount: floorPositions.filter((position) => position.meterCount > 0).length,
                reportingPositionCount: floorPositions.filter((position) => position.observedIntervals > 0).length,
                meterCount: floorPositions.reduce((sum, position) => sum + position.meterCount, 0),
                onlineMeterCount: floorPositions.reduce((sum, position) => sum + position.onlineMeterCount, 0),
                usageKwh,
                registerRecoveredKwh,
                attributedUsageKwh,
                unattributedUsageKwh,
                tenantAttributionCoveragePercent: usageKwh > 0
                    ? roundPercent((attributedUsageKwh / usageKwh) * 100)
                    : 0,
                sharePercent: totalUsageKwh > 0 ? roundPercent((usageKwh / totalUsageKwh) * 100) : 0,
                estimatedValueNgn: roundMoney(floorPositions.reduce((sum, position) => sum + position.estimatedValueNgn, 0)),
                observedIntervals,
                expectedIntervals,
                coveragePercent: expectedIntervals > 0 ? roundPercent((observedIntervals / expectedIntervals) * 100) : 0
            };
        };
        const floors = FLOOR_DEFINITIONS.map((floor) => createFloorSummary(floor.key, floor.label, floor.level));
        if (positions.some((position) => position.floorKey === 'unclassified')) {
            floors.push(createFloorSummary('unclassified', 'Unclassified', null));
        }
        const observedIntervals = positions.reduce((sum, position) => sum + position.observedIntervals, 0);
        const expectedIntervals = positions.reduce((sum, position) => sum + position.expectedIntervals, 0);
        const attributedUsageKwh = roundEnergy(positions.reduce((sum, position) => sum + position.attributedUsageKwh, 0));
        const unattributedUsageKwh = roundEnergy(Math.max(0, totalUsageKwh - attributedUsageKwh));
        const registerRecoveredKwh = roundEnergy(positions.reduce((sum, position) => sum + position.registerRecoveredKwh, 0));
        const registerRecoveryEvents = Array.from(historiesByMeter.values()).reduce((sum, history) => sum + history.recoveryEvents.length, 0);
        const warnings = [
            'Floor consumption uses recorded intervals plus cumulative-register movement recovered after connectivity gaps; recovered energy is kept unattributed when its original hour is unknown.',
            'The first name is treated as the permanent floor or unit position and the last name as the current tenant snapshot.',
            'Tenant history begins when MSM first observes the SteamaCo position and customer name; earlier usage remains explicitly unattributed.',
            'Legacy position codes are interpreted using the observed Na-Aka Hub convention: G codes are Ground Floor, F0 codes are First Floor, and F2–F5 identify Floors 2–5.',
            'SteamaCo exposes limited timestamped interval history; cumulative-register recovery preserves total energy but cannot reconstruct the original missing hours.',
            'Estimated Naira values use the effective-dated retail tariff for each recorded or recovered interval and are not cash collections.'
        ];
        if (registerRecoveredKwh > 0) {
            warnings.unshift(`${registerRecoveredKwh.toFixed(2)} kWh was recovered from ${registerRecoveryEvents} customer-meter register movement event(s).`);
        }
        if (positions.some((position) => position.floorKey === 'unclassified')) {
            warnings.push('Some customer positions could not be classified from their current names and remain in the Unclassified group.');
        }
        if (unavailableMeterCount > 0) {
            warnings.push(`${unavailableMeterCount} assigned meter reading request(s) were unavailable during this refresh.`);
        }
        if (positions.some((position) => position.meterCount === 0)) {
            warnings.push('Positions without an assigned meter remain visible but contribute no energy until a provider assignment exists.');
        }
        if (positions.some((position) => position.providerTenantDrift)) {
            warnings.push('A newly observed SteamaCo customer name is being reconciled into the retained position history.');
        }
        if (tariff.mismatchedCustomerCount > 0) {
            warnings.push(`${tariff.mismatchedCustomerCount} customer tariff(s) differ from the current effective MSM tariff.`);
        }
        const result = {
            dataSource: {
                provider: 'SteamaCo',
                mode: 'live_read_only',
                retrievedAt: new Date(now).toISOString(),
                scope: 'provider_customer_meter_directives',
                cached: false
            },
            site: { name: 'Na-Aka Hub', structure: 'Ground floor plus Floors 1–5' },
            period,
            range: {
                from: new Date(range.start).toISOString(),
                to: new Date(range.end).toISOString(),
                timezone: 'Africa/Lagos'
            },
            tariff: {
                retailNgnPerKwh: tariff.current.retailNgnPerKwh,
                tariffBand: tariff.current.tariffBand,
                currency: 'NGN',
                status: tariff.status,
                effectiveFrom: tariff.current.effectiveFrom,
                source: tariff.current.source,
                versionsApplied: tariff.versions.length,
                mismatchedCustomerCount: tariff.mismatchedCustomerCount
            },
            summary: {
                totalPositions: positions.length,
                classifiedPositions: positions.filter((position) => position.floorKey !== 'unclassified').length,
                unclassifiedPositions: positions.filter((position) => position.floorKey === 'unclassified').length,
                meteredPositions: positions.filter((position) => position.meterCount > 0).length,
                reportingPositions: positions.filter((position) => position.observedIntervals > 0).length,
                totalMeters: positions.reduce((sum, position) => sum + position.meterCount, 0),
                onlineMeters: positions.reduce((sum, position) => sum + position.onlineMeterCount, 0),
                totalUsageKwh,
                registerRecoveredKwh,
                registerRecoveryEvents,
                attributedUsageKwh,
                unattributedUsageKwh,
                tenantAttributionCoveragePercent: totalUsageKwh > 0
                    ? roundPercent((attributedUsageKwh / totalUsageKwh) * 100)
                    : 0,
                classifiedUsageKwh: roundEnergy(totalUsageKwh - unclassifiedUsageKwh),
                unclassifiedUsageKwh,
                estimatedValueNgn: roundMoney(positions.reduce((sum, position) => sum + position.estimatedValueNgn, 0)),
                observedIntervals,
                expectedIntervals,
                coveragePercent: expectedIntervals > 0 ? roundPercent((observedIntervals / expectedIntervals) * 100) : 0
            },
            floors,
            positions,
            buckets,
            warnings: Array.from(new Set(warnings))
        };
        this.cachedFloorAnalysis.set(cacheKey, {
            value: result,
            expiresAt: now + Math.max(this.cacheTtlMs, ENERGY_MIX_CACHE_TTL_MS)
        });
        await this.retainSnapshot(`floors-v4:${await this.tariffSnapshotVersion()}:${cacheKey}`, result, result.dataSource.retrievedAt);
        return result;
    }
    async getCustomer(providerId, forceRefresh = false) {
        const snapshotKey = `customer-v2:${await this.tariffSnapshotVersion()}:${providerId}`;
        const retained = await this.getRetainedSnapshot(snapshotKey);
        if (!forceRefresh && retained && !this.snapshotIsStale(retained.retrievedAt, this.cacheTtlMs)) {
            return { ...retained.value, dataSource: { retrievedAt: retained.retrievedAt, status: 'cached' } };
        }
        try {
            return await this.runSingleFlight(snapshotKey, () => this.buildCustomer(providerId, snapshotKey));
        }
        catch (error) {
            if (!retained || (error instanceof steamaReadOnlyClient_js_1.SteamaReadOnlyError && error.status === 404 &&
                error.requestPath === `/customers/${providerId}/`))
                throw error;
            return { ...retained.value, dataSource: { retrievedAt: retained.retrievedAt, status: 'provider_unavailable' } };
        }
    }
    async buildCustomer(providerId, snapshotKey) {
        const [customerPayload, balancesPayload, transactionsPayload, metersPayload] = await Promise.all([
            this.client.request({ path: `/customers/${providerId}/` }),
            this.client.request({ path: `/customers/${providerId}/balances/`, query: { page_size: 500 } }),
            this.client.request({ path: `/customers/${providerId}/transactions/`, query: { page_size: 500 } }),
            this.client.request({ path: `/customers/${providerId}/meters/`, query: { page_size: 100 } })
        ]);
        if (!isObject(customerPayload))
            throw new Error('provider_customer_invalid_response');
        const meterRecords = asCollection(metersPayload).records;
        const meterNumbers = meterRecords
            .map((record) => stringValue(firstValue(record, ['reference', 'meter_number', 'number'])))
            .filter(Boolean);
        const rawSummary = normalizeCustomer(customerPayload, new Map([[providerId, meterNumbers]]));
        const tariffSync = await this.synchronizeTariff([], new Date().toISOString());
        const summary = applyCustomerTariff(rawSummary, tariffSync.current);
        const balances = asCollection(balancesPayload).records
            .map((record) => ({
            timestamp: isoDateValue(firstValue(record, ['timestamp', 'created_at', 'created'])) ?? '',
            accountBalance: numberValue(firstValue(record, ['account_balance', 'balance']))
        }))
            .filter((point) => Boolean(point.timestamp) && point.accountBalance !== null)
            .sort((left, right) => left.timestamp.localeCompare(right.timestamp));
        const transactions = asCollection(transactionsPayload).records
            .map(normalizeCustomerTransaction)
            .filter((transaction) => Boolean(transaction.timestamp))
            .sort((left, right) => right.timestamp.localeCompare(left.timestamp));
        const chronological = [...transactions].sort((left, right) => left.timestamp.localeCompare(right.timestamp));
        const usageCharges = transactions.filter((transaction) => transaction.category.toUpperCase() === 'UCH');
        const payments = transactions.filter((transaction) => transaction.category.toUpperCase() === 'PAY' && !(0, prepaidReference_js_1.isPrepaidTestReference)(transaction.reference));
        const result = {
            ...summary,
            dataSource: { retrievedAt: new Date().toISOString(), status: 'live' },
            meters: meterRecords.map((record) => ({
                providerId: stringValue(firstValue(record, ['id', 'pk', 'provider_id'])),
                meterNumber: stringValue(firstValue(record, ['reference', 'meter_number', 'number'])),
                name: stringValue(firstValue(record, ['name', 'display_name', 'label'])) || stringValue(firstValue(record, ['reference']))
            })),
            balances,
            transactions,
            transactionSummary: {
                retrievedCount: transactions.length,
                totalAmount: transactions.reduce((sum, transaction) => sum + transaction.amount, 0),
                usageChargeAmount: usageCharges.reduce((sum, transaction) => sum + transaction.amount, 0),
                paymentAmount: payments.reduce((sum, transaction) => sum + transaction.amount, 0),
                from: chronological[0]?.timestamp ?? null,
                to: chronological.at(-1)?.timestamp ?? null
            },
            warnings: [
                'The provider returns at most the requested transaction page; totals shown here describe only the retrieved window.',
                ...(summary.energyBalanceSource === 'derived_from_monetary_balance'
                    ? [`Energy balance is derived from the monetary balance at NGN ${summary.energyBalanceRateNgnPerKwh?.toFixed(2)} per kWh because the provider energy balance is missing or inconsistent.`]
                    : []),
                ...(summary.tariffMismatch
                    ? ['The customer energy price differs from the current effective MSM tariff and requires reconciliation.']
                    : []),
                ...(summary.accountBalance !== null && summary.accountBalance < 0
                    ? ['A negative account balance means provider-posted charges currently exceed credited payments on this account.']
                    : [])
            ]
        };
        await this.retainSnapshot(snapshotKey, result, result.dataSource.retrievedAt);
        return result;
    }
    async getReadingWindow(forceRefresh, persist = true) {
        const now = Date.now();
        if (!forceRefresh && this.cachedReadingWindow && this.cachedReadingWindow.expiresAt > now) {
            return this.cachedReadingWindow.value;
        }
        const sites = asCollection(await this.client.request({ path: '/sites/', query: { page_size: 100 } })).records;
        const readings = [];
        for (const site of sites) {
            const siteId = providerIdValue(firstValue(site, ['id', 'url']));
            if (!siteId)
                continue;
            const utilities = asCollection(await this.client.request({ path: `/sites/${siteId}/utilities/`, query: { page_size: 100 } })).records;
            for (const utility of utilities) {
                const utilityId = providerIdValue(firstValue(utility, ['id', 'url']));
                if (!utilityId)
                    continue;
                const records = await this.getPagedRecords(`/sites/${siteId}/utilities/${utilityId}/readings/`, 1000);
                for (const record of records) {
                    const reading = normalizeReading(record);
                    if (reading)
                        readings.push(reading);
                }
            }
        }
        if (persist && this.meterArchiveRepository) {
            await this.meterArchiveRepository.upsertReadings(this.toArchiveReadings(readings, 'utility_reading'));
        }
        this.cachedReadingWindow = { value: readings, expiresAt: now + this.cacheTtlMs };
        return readings;
    }
    readingCadence(meterNumber, hour) {
        return this.sourceReadingCadences.find(schedule => schedule.meterNumber === meterNumber &&
            hour >= Date.parse(schedule.from) && (!schedule.to || hour < Date.parse(schedule.to)));
    }
    usageIntervalStart(meterNumber, timestamp) {
        const hourlyStart = floorHour(timestamp) - HOUR_MS;
        for (const schedule of this.sourceReadingCadences) {
            if (schedule.meterNumber !== meterNumber)
                continue;
            const intervalMs = schedule.minutes * 60_000;
            const start = Math.floor(timestamp / intervalMs) * intervalMs - intervalMs;
            if (start >= Date.parse(schedule.from) && (!schedule.to || start < Date.parse(schedule.to)))
                return start;
        }
        return hourlyStart;
    }
    hourlyUsage(meterNumber, readings) {
        const slots = new Map();
        for (const reading of readings) {
            const previous = slots.get(reading.intervalStart);
            if (!previous || reading.timestamp > previous.timestamp)
                slots.set(reading.intervalStart, reading);
        }
        const hours = new Map();
        for (const reading of slots.values()) {
            const intervalStart = new Date(floorHour(Date.parse(reading.intervalStart))).toISOString();
            const previous = hours.get(intervalStart);
            hours.set(intervalStart, {
                intervalStart, timestamp: previous && previous.timestamp > reading.timestamp ? previous.timestamp : reading.timestamp,
                usageKwh: (previous?.usageKwh ?? 0) + reading.usageKwh, count: (previous?.count ?? 0) + 1
            });
        }
        const hourly = [...hours.values()];
        return {
            readings: hourly.map(({ count: _count, ...hour }) => hour),
            complete: new Set(hourly.filter(hour => {
                const cadence = this.readingCadence(meterNumber, Date.parse(hour.intervalStart));
                return hour.count === 60 / (cadence?.minutes ?? 60);
            }).map(hour => hour.intervalStart))
        };
    }
    async getDirectiveMeterReadings(meter, rangeStartMs, rangeEndMs, forceRefresh, allowArchivedFallback = true) {
        const providerId = meter.providerId;
        const from = new Date(rangeStartMs).toISOString();
        const to = new Date(rangeEndMs).toISOString();
        const archived = this.meterArchiveRepository
            ? await this.meterArchiveRepository.listUsageIntervals(providerId, from, to)
            : [];
        if (archived.length > 0 && !forceRefresh)
            return archived;
        const records = [];
        let providerReadings;
        try {
            let page = 1;
            let pageCount = 1;
            do {
                const payload = await this.client.request({
                    path: `/meters/${providerId}/directives/`,
                    query: {
                        nature: 'MR',
                        created_after: new Date(rangeStartMs).toISOString(),
                        created_before: new Date(rangeEndMs + 10 * 60_000).toISOString(),
                        sort_by: '-timestamp',
                        page_size: DIRECTIVE_PAGE_SIZE,
                        page
                    }
                });
                const collection = asCollection(payload);
                records.push(...collection.records);
                pageCount = Math.max(1, Math.ceil(collection.count / DIRECTIVE_PAGE_SIZE));
                page += 1;
            } while (page <= pageCount && page <= 100);
            providerReadings = records.flatMap((record) => {
                const timestamp = isoDateValue(firstValue(record, ['timestamp', 'message_timestamp', 'created_at']));
                if (!timestamp)
                    return [];
                const data = parseDirectiveData(firstValue(record, ['data', 'payload', 'message_data']));
                const usageKwh = numberValue(firstValue(data, ['usage_amount', 'usage', 'usage_kwh']));
                if (usageKwh === null || usageKwh < 0)
                    return [];
                const intervalStartMs = this.usageIntervalStart(meter.meterNumber, Date.parse(timestamp));
                if (intervalStartMs < rangeStartMs || intervalStartMs >= rangeEndMs)
                    return [];
                return [{ timestamp, intervalStart: new Date(intervalStartMs).toISOString(), usageKwh }];
            });
        }
        catch (error) {
            if (allowArchivedFallback && archived.length > 0)
                return archived;
            throw error;
        }
        if (this.meterArchiveRepository && providerReadings.length > 0) {
            await this.meterArchiveRepository.upsertReadings(providerReadings.map((reading) => ({
                timestamp: reading.timestamp,
                intervalStart: reading.intervalStart,
                readingKwh: null,
                usageKwh: reading.usageKwh,
                anomalous: false,
                meterId: providerId,
                meterNumber: meter.meterNumber,
                customerId: meter.customerId,
                customerName: meter.customerName,
                source: 'meter_directive'
            })));
            return this.meterArchiveRepository.listUsageIntervals(providerId, from, to);
        }
        return providerReadings;
    }
    async getAuthoritativeMeterUsage(meter, rangeStartMs, rangeEndMs, forceRefresh) {
        const assignedFrom = this.generatorAssignmentStart(meter.meterNumber);
        const relocated = Number.isFinite(assignedFrom);
        let recordedReadings = [];
        if (!relocated) {
            recordedReadings = await this.getDirectiveMeterReadings(meter, rangeStartMs, rangeEndMs, forceRefresh);
        }
        else if (rangeEndMs > assignedFrom) {
            const assignedReadings = (await this.getDirectiveMeterReadings(meter, floorHour(assignedFrom) - HOUR_MS, rangeEndMs, forceRefresh)).filter((reading) => Date.parse(reading.timestamp) >= assignedFrom);
            // The first reading can include the previous installation's register movement.
            const firstHourEnd = assignedReadings.reduce((earliest, reading) => Math.min(earliest, floorHour(Date.parse(reading.timestamp))), Number.POSITIVE_INFINITY);
            recordedReadings = assignedReadings.filter((reading) => Date.parse(reading.intervalStart) >= Math.max(rangeStartMs, firstHourEnd));
        }
        const hourly = this.hourlyUsage(meter.meterNumber, recordedReadings);
        if (!this.meterArchiveRepository) {
            return {
                readings: hourly.readings.map((reading) => ({
                    ...reading,
                    recordedUsageKwh: reading.usageKwh,
                    registerRecoveredKwh: 0
                })),
                recordedUsageKwh: roundEnergy(hourly.readings.reduce((sum, reading) => sum + reading.usageKwh, 0)),
                registerRecoveredKwh: 0,
                recoveryEvents: [],
                ignoredRegisterDrops: 0,
                ignoredAnomalousReadings: 0,
                intervalExcessEvents: 0,
                recordedIntervalKeys: hourly.complete
            };
        }
        const from = new Date(rangeStartMs).toISOString();
        const to = new Date(rangeEndMs).toISOString();
        const archivedRegisterReadings = await this.meterArchiveRepository.listRegisterReadings(meter.providerId, from, to);
        const registerByTimestamp = new Map(archivedRegisterReadings
            .filter((reading) => Date.parse(reading.timestamp) >= assignedFrom)
            .map((reading) => [reading.timestamp, reading]));
        if (meter.latestReadingKwh !== null &&
            meter.lastReadingAt &&
            Number.isFinite(new Date(meter.lastReadingAt).getTime()) &&
            new Date(meter.lastReadingAt).getTime() >= assignedFrom &&
            new Date(meter.lastReadingAt).getTime() < rangeEndMs) {
            registerByTimestamp.set(meter.lastReadingAt, {
                timestamp: meter.lastReadingAt,
                readingKwh: meter.latestReadingKwh,
                anomalous: false
            });
        }
        // Recovery works on hourly anchors. Intermediate register readings during a
        // short cadence would otherwise be counted as additional recovered energy.
        const hourlyRegisterReadings = Array.from(registerByTimestamp.values()).filter(reading => {
            const timestamp = Date.parse(reading.timestamp);
            const hour = floorHour(timestamp);
            const cadence = this.readingCadence(meter.meterNumber, hour);
            return !cadence || timestamp - hour < cadence.minutes * 60_000;
        });
        const recovery = (0, registerUsageRecovery_js_1.recoverUsageFromRegister)({
            intervals: hourly.readings,
            registerReadings: hourlyRegisterReadings,
            baseline: relocated ? undefined : this.registerBaselineFor(meter),
            rangeStartMs,
            rangeEndMs,
            registerBoundaryMs: meter.operationalRole === 'grid_source' ? this.dedicatedGridFromMs : undefined
        });
        return {
            ...recovery,
            recordedIntervalKeys: hourly.complete,
            readings: recovery.intervals.map((reading) => ({
                timestamp: reading.timestamp,
                intervalStart: reading.intervalStart,
                usageKwh: reading.usageKwh,
                recordedUsageKwh: reading.recordedUsageKwh,
                registerRecoveredKwh: reading.registerRecoveredKwh
            }))
        };
    }
    toArchiveReadings(readings, source) {
        return readings.flatMap((reading) => {
            if (!reading.meterId || (reading.readingKwh === null && reading.usageKwh === null))
                return [];
            const intervalStart = reading.usageKwh === null
                ? null
                : new Date(this.usageIntervalStart(reading.meterNumber, Date.parse(reading.timestamp))).toISOString();
            return [{ ...reading, source, intervalStart }];
        });
    }
    async getPagedRecords(path, pageSize) {
        const records = [];
        let page = 1;
        let pageCount = 1;
        do {
            const payload = await this.client.request({ path, query: { page_size: pageSize, page } });
            const collection = asCollection(payload);
            records.push(...collection.records);
            pageCount = Math.max(1, Math.ceil(collection.count / pageSize));
            page += 1;
        } while (page <= pageCount && page <= 100);
        return records;
    }
    async getProviderTransactions(category, rangeStartMs) {
        const requestKey = `transactions:${category}:${rangeStartMs}`;
        return this.runSingleFlight(requestKey, async () => {
            const rangeStart = new Date(rangeStartMs).toISOString();
            const rangeEnd = new Date(Date.now() + HOUR_MS).toISOString();
            const archived = this.meterArchiveRepository
                ? await this.meterArchiveRepository.listTransactions(category, rangeStart, rangeEnd)
                : [];
            let providerTransactions = [];
            try {
                providerTransactions = await this.fetchProviderTransactionsFromProvider(category, rangeStartMs);
            }
            catch (error) {
                if (archived.length > 0)
                    return archived;
                throw error;
            }
            if (!this.meterArchiveRepository)
                return providerTransactions;
            await this.meterArchiveRepository.upsertTransactions(providerTransactions.map((transaction) => ({ ...transaction, category })));
            const merged = new Map();
            for (const transaction of [...archived, ...providerTransactions]) {
                const key = transaction.providerId || `${category}:${transaction.timestamp}:${transaction.customerId}:${transaction.amount}:${transaction.reference}`;
                merged.set(key, transaction);
            }
            return Array.from(merged.values()).sort((left, right) => left.timestamp.localeCompare(right.timestamp));
        });
    }
    async fetchProviderTransactionsFromProvider(category, rangeStartMs) {
        const records = [];
        let page = 1;
        let pageCount = 1;
        do {
            const payload = await this.client.request({
                path: '/transactions/',
                query: {
                    category,
                    created_after: new Date(rangeStartMs).toISOString(),
                    page_size: DIRECTIVE_PAGE_SIZE,
                    page
                }
            });
            const collection = asCollection(payload);
            records.push(...collection.records);
            pageCount = Math.max(1, Math.ceil(collection.count / DIRECTIVE_PAGE_SIZE));
            page += 1;
        } while (page <= pageCount && page <= 100);
        return records
            .map(normalizeCustomerTransaction)
            .filter((transaction) => transaction.category.toUpperCase() === category && Boolean(transaction.timestamp));
    }
    asCached(value) {
        return {
            ...value,
            dataSource: { ...value.dataSource, cached: true }
        };
    }
    snapshotIsStale(retrievedAt, ttlMs) {
        const retrievedAtMs = new Date(retrievedAt).getTime();
        return !Number.isFinite(retrievedAtMs) || retrievedAtMs + ttlMs <= Date.now();
    }
    async getRetainedSnapshot(key) {
        if (!this.meterArchiveRepository)
            return null;
        try {
            return await this.meterArchiveRepository.getOperationalSnapshot(key);
        }
        catch {
            return null;
        }
    }
    async retainSnapshot(key, value, retrievedAt) {
        if (!this.meterArchiveRepository)
            return;
        try {
            await this.meterArchiveRepository.saveOperationalSnapshot(key, value, retrievedAt);
        }
        catch {
            // A snapshot write must never make the live read-only page fail.
        }
    }
    runSingleFlight(key, operation) {
        const current = this.inFlightRequests.get(key);
        if (current)
            return current;
        const request = operation();
        this.inFlightRequests.set(key, request);
        void request.then(() => {
            if (this.inFlightRequests.get(key) === request)
                this.inFlightRequests.delete(key);
        }, () => {
            if (this.inFlightRequests.get(key) === request)
                this.inFlightRequests.delete(key);
        });
        return request;
    }
    refreshInBackground(key, operation) {
        void this.runSingleFlight(key, operation).catch(() => undefined);
    }
}
exports.SteamaOperationsService = SteamaOperationsService;
