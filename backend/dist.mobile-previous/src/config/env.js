"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
// Automated tests must never inherit service credentials or database settings
// from a developer's real .env file. Tests can still opt into explicit values
// (for example TEST_POSTGRES_URL) through the process environment.
if (process.env.NODE_ENV !== 'test') {
    dotenv_1.default.config();
}
const toNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const toOptionalPositiveNumber = (value) => {
    if (!value?.trim())
        return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
const toIsoDate = (value, fallback) => {
    const candidate = value?.trim() || fallback;
    const parsed = new Date(candidate);
    if (Number.isNaN(parsed.getTime())) {
        throw new Error('MSM_COMMISSIONING_EPOCH_AT must be a valid date and time.');
    }
    return parsed.toISOString();
};
const toBoolean = (value, fallback) => {
    if (!value) {
        return fallback;
    }
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
        return false;
    }
    return fallback;
};
const prepaidLiveApproval = () => {
    if (!toBoolean(process.env.MSM_PREPAID_LIVE_ENABLED, false))
        return null;
    const reference = process.env.MSM_PREPAID_LIVE_APPROVAL_REFERENCE?.trim();
    const amount = process.env.MSM_PREPAID_LIVE_AMOUNT_NGN?.trim();
    if (!reference || !amount || !/^\d{1,7}(?:\.\d{1,2})?$/.test(amount))
        return null;
    const amountKobo = Math.round(Number(amount) * 100);
    return amountKobo > 0 ? { reference, amountKobo } : null;
};
const relocatedGenerator = () => {
    const meterNumber = process.env.MSM_RELOCATED_GENERATOR_METER?.trim();
    const effectiveFrom = process.env.MSM_RELOCATED_GENERATOR_EFFECTIVE_FROM?.trim();
    if (!meterNumber && !effectiveFrom)
        return null;
    if (!meterNumber || !effectiveFrom || !/(Z|[+-]\d{2}:\d{2})$/i.test(effectiveFrom) ||
        !Number.isFinite(Date.parse(effectiveFrom))) {
        throw new Error('Configure the relocated generator meter number and its effective timestamp with a time zone.');
    }
    return { meterNumber, effectiveFrom: new Date(effectiveFrom).toISOString() };
};
const dedicatedGridFrom = () => {
    const value = process.env.MSM_DEDICATED_GRID_FROM?.trim();
    if (!value)
        return null;
    if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(Date.parse(value)) ||
        Date.parse(value) % 3_600_000 !== 0) {
        throw new Error('MSM_DEDICATED_GRID_FROM must identify a completed-hour boundary with a time zone.');
    }
    return new Date(value).toISOString();
};
const toMeterRegisterBaselines = (value) => {
    if (!value?.trim())
        return [];
    try {
        const parsed = JSON.parse(value);
        if (!Array.isArray(parsed))
            throw new Error('not_array');
        return parsed.map((item) => {
            if (!item || typeof item !== 'object' || Array.isArray(item))
                throw new Error('invalid_item');
            const record = item;
            const providerId = typeof record.providerId === 'string' ? record.providerId.trim() : '';
            const meterNumber = typeof record.meterNumber === 'string' ? record.meterNumber.trim() : '';
            const readingKwh = Number(record.readingKwh);
            const effectiveAt = typeof record.effectiveAt === 'string' ? record.effectiveAt.trim() : '';
            if ((!providerId && !meterNumber) ||
                !Number.isFinite(readingKwh) ||
                readingKwh < 0 ||
                !effectiveAt ||
                !Number.isFinite(new Date(effectiveAt).getTime()))
                throw new Error('invalid_item');
            return {
                ...(providerId ? { providerId } : {}),
                ...(meterNumber ? { meterNumber } : {}),
                readingKwh,
                effectiveAt: new Date(effectiveAt).toISOString()
            };
        });
    }
    catch {
        throw new Error('MSM_METER_REGISTER_BASELINES_JSON must be a valid array of meter register baselines.');
    }
};
const sourceReadingCadences = () => {
    const input = process.env.MSM_SOURCE_READING_CADENCES_JSON?.trim();
    if (!input)
        return [];
    const cadences = [];
    try {
        const values = JSON.parse(input);
        if (!Array.isArray(values))
            throw new Error();
        for (const { meterNumber, minutes, from, to } of values) {
            const start = Date.parse(from);
            const stop = to === undefined ? Infinity : Date.parse(to);
            if (typeof meterNumber !== 'string' || !/^\d{4,32}$/.test(meterNumber) ||
                !Number.isInteger(minutes) || minutes < 1 || minutes >= 60 || 60 % minutes !== 0 ||
                !Number.isFinite(start) || start % 3_600_000 !== 0 || stop <= start ||
                (to !== undefined && (!Number.isFinite(stop) || stop % 3_600_000 !== 0)) ||
                cadences.some(previous => previous.meterNumber === meterNumber &&
                    Date.parse(previous.from) < stop && (!previous.to || Date.parse(previous.to) > start)))
                throw new Error();
            cadences.push({ meterNumber, minutes, from: new Date(start).toISOString(),
                ...(to === undefined ? {} : { to: new Date(stop).toISOString() }) });
        }
        return cadences;
    }
    catch {
        throw new Error('MSM_SOURCE_READING_CADENCES_JSON requires non-overlapping meter schedules on hour boundaries.');
    }
};
exports.env = {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    operationMode: process.env.MSM_OPERATION_MODE ?? (process.env.NODE_ENV === 'test' ? 'legacy_prototype' : 'phase1_read_only'),
    host: process.env.HOST ?? '0.0.0.0',
    port: toNumber(process.env.PORT, 3000),
    jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
    appUser: process.env.APP_USER ?? 'admin',
    appPassword: process.env.APP_PASSWORD ?? 'change-me',
    customerUser: process.env.CUSTOMER_USER ?? 'customer',
    customerPassword: process.env.CUSTOMER_PASSWORD ?? 'change-me-customer',
    customerId: process.env.CUSTOMER_ID ?? '1622913',
    callbackSecret: process.env.CALLBACK_SECRET ?? 'change-me-callback-secret',
    callbackToleranceSeconds: toNumber(process.env.CALLBACK_TOLERANCE_SECONDS, 300),
    authLoginLimitPerMinute: toNumber(process.env.AUTH_LOGIN_LIMIT_PER_MINUTE, 30),
    purchaseInitiateLimitPerMinute: toNumber(process.env.PURCHASE_INITIATE_LIMIT_PER_MINUTE, 60),
    callbackLimitPerMinute: toNumber(process.env.CALLBACK_LIMIT_PER_MINUTE, 120),
    managementOpsLimitPerMinute: toNumber(process.env.MANAGEMENT_OPS_LIMIT_PER_MINUTE, 120),
    readsLimitPerMinute: toNumber(process.env.READS_LIMIT_PER_MINUTE, 240),
    providerRateLimitRps: toNumber(process.env.PROVIDER_RATE_LIMIT_RPS, 10),
    retailTariffNgnPerKwh: toOptionalPositiveNumber(process.env.MSM_RETAIL_TARIFF_NGN_PER_KWH),
    retailTariffBand: process.env.MSM_RETAIL_TARIFF_BAND?.trim() || 'A',
    retailTariffEffectiveFrom: process.env.MSM_RETAIL_TARIFF_EFFECTIVE_FROM?.trim() || null,
    gridSourceIncludesGenerator: toBoolean(process.env.MSM_GRID_SOURCE_INCLUDES_GENERATOR, true),
    dedicatedGridFrom: dedicatedGridFrom(),
    relocatedGenerator: relocatedGenerator(),
    commissioningEpochAt: toIsoDate(process.env.MSM_COMMISSIONING_EPOCH_AT, '2025-12-31T23:00:00.000Z'),
    meterRegisterBaselines: toMeterRegisterBaselines(process.env.MSM_METER_REGISTER_BASELINES_JSON),
    sourceReadingCadences: sourceReadingCadences(),
    steamaEnabled: toBoolean(process.env.STEAMA_ENABLED, false),
    steamaBaseUrl: process.env.STEAMA_BASE_URL ?? 'https://api.steama.co',
    steamaTokenPath: process.env.STEAMA_TOKEN_PATH ?? '/get-token/',
    steamaUsername: process.env.STEAMA_SERVICE_USERNAME ?? '',
    steamaPassword: process.env.STEAMA_SERVICE_PASSWORD ?? '',
    steamaTimeoutMs: toNumber(process.env.STEAMA_TIMEOUT_MS, 15000),
    storageMode: process.env.STORAGE_MODE ?? 'in_memory',
    databaseUrl: process.env.DATABASE_URL ?? '',
    meterArchiveSyncEnabled: toBoolean(process.env.METER_ARCHIVE_SYNC_ENABLED, true),
    prepaidTestCustomerId: process.env.MSM_PREPAID_TEST_CUSTOMER_ID?.trim() ?? '',
    prepaidTestMeterNumber: process.env.MSM_PREPAID_TEST_METER_NUMBER?.trim() ?? '',
    prepaidLiveApproval: prepaidLiveApproval(),
    meterArchiveSyncIntervalMs: toNumber(process.env.METER_ARCHIVE_SYNC_INTERVAL_MS, 900000),
    meterArchiveSyncMaxIntervalMs: toNumber(process.env.METER_ARCHIVE_SYNC_MAX_INTERVAL_MS, 3600000),
    meterArchiveInitialBackfillDays: toNumber(process.env.METER_ARCHIVE_INITIAL_BACKFILL_DAYS, 3650),
    retryWorkerEnabled: toBoolean(process.env.RETRY_WORKER_ENABLED, true),
    retryWorkerIntervalMs: toNumber(process.env.RETRY_WORKER_INTERVAL_MS, 30000),
    retryWorkerBatchLimit: toNumber(process.env.RETRY_WORKER_BATCH_LIMIT, 20),
    retryWorkerMaxConsecutiveFailures: toNumber(process.env.RETRY_WORKER_MAX_CONSECUTIVE_FAILURES, 5),
    retryWorkerBackoffMultiplier: toNumber(process.env.RETRY_WORKER_BACKOFF_MULTIPLIER, 2),
    retryWorkerMaxIntervalMs: toNumber(process.env.RETRY_WORKER_MAX_INTERVAL_MS, 300000)
};
