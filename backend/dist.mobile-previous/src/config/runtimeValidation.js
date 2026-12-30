"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRuntimeConfiguration = exports.RuntimeConfigurationError = void 0;
const PLACEHOLDER_VALUES = new Set([
    '',
    'admin',
    'change-me',
    'change-me-in-production',
    'change-me-callback-secret',
    'replace-with-service-username',
    'replace-with-service-password'
]);
const isPlaceholder = (value) => {
    return PLACEHOLDER_VALUES.has(value.trim().toLowerCase());
};
const isStrongSecret = (value, minimumLength) => {
    return value.length >= minimumLength && !isPlaceholder(value);
};
class RuntimeConfigurationError extends Error {
    issues;
    constructor(issues) {
        super(`invalid_runtime_configuration:${issues.join(',')}`);
        this.issues = issues;
        this.name = 'RuntimeConfigurationError';
    }
}
exports.RuntimeConfigurationError = RuntimeConfigurationError;
const validateRuntimeConfiguration = (config) => {
    const issues = [];
    const isTest = config.nodeEnv === 'test';
    const isProduction = config.nodeEnv === 'production';
    if (!['phase1_read_only', 'legacy_prototype'].includes(config.operationMode)) {
        issues.push('MSM_OPERATION_MODE');
    }
    if (!['postgres', 'in_memory'].includes(config.storageMode)) {
        issues.push('STORAGE_MODE');
    }
    if (!isTest && config.operationMode === 'legacy_prototype') {
        issues.push('LEGACY_PROTOTYPE_TEST_ONLY');
    }
    if (!isTest && config.operationMode === 'phase1_read_only') {
        if (config.storageMode !== 'postgres') {
            issues.push('PHASE1_REQUIRES_POSTGRES');
        }
        if (config.databaseUrl.trim().length === 0) {
            issues.push('DATABASE_URL');
        }
        if (!isStrongSecret(config.jwtSecret, 32)) {
            issues.push('JWT_SECRET');
        }
        if (isPlaceholder(config.appUser)) {
            issues.push('APP_USER');
        }
        if (!isStrongSecret(config.appPassword, 16)) {
            issues.push('APP_PASSWORD');
        }
        if (!isStrongSecret(config.callbackSecret, 32)) {
            issues.push('CALLBACK_SECRET');
        }
    }
    if (isProduction) {
        if (config.operationMode !== 'phase1_read_only') {
            issues.push('PRODUCTION_REQUIRES_PHASE1_READ_ONLY');
        }
        if (config.storageMode !== 'postgres' || config.databaseUrl.trim().length === 0) {
            issues.push('PRODUCTION_DATABASE');
        }
        if (!isStrongSecret(config.jwtSecret, 32)) {
            issues.push('JWT_SECRET');
        }
        if (isPlaceholder(config.appUser)) {
            issues.push('APP_USER');
        }
        if (!isStrongSecret(config.appPassword, 16)) {
            issues.push('APP_PASSWORD');
        }
        if (!isStrongSecret(config.callbackSecret, 32)) {
            issues.push('CALLBACK_SECRET');
        }
    }
    if (config.steamaEnabled) {
        if (isPlaceholder(config.steamaUsername)) {
            issues.push('STEAMA_SERVICE_USERNAME');
        }
        if (isPlaceholder(config.steamaPassword)) {
            issues.push('STEAMA_SERVICE_PASSWORD');
        }
        try {
            const baseUrl = new URL(config.steamaBaseUrl);
            if (isProduction && baseUrl.protocol !== 'https:') {
                issues.push('STEAMA_BASE_URL_HTTPS');
            }
        }
        catch {
            issues.push('STEAMA_BASE_URL');
        }
    }
    const hasTariffBootstrapRate = config.retailTariffNgnPerKwh !== null && config.retailTariffNgnPerKwh !== undefined;
    const hasTariffBootstrapEffectiveFrom = Boolean(config.retailTariffEffectiveFrom);
    if (hasTariffBootstrapRate !== hasTariffBootstrapEffectiveFrom) {
        issues.push('MSM_RETAIL_TARIFF_BOOTSTRAP_PAIR');
    }
    if (config.retailTariffEffectiveFrom && Number.isNaN(new Date(config.retailTariffEffectiveFrom).getTime())) {
        issues.push('MSM_RETAIL_TARIFF_EFFECTIVE_FROM');
    }
    if (issues.length > 0) {
        throw new RuntimeConfigurationError(Array.from(new Set(issues)));
    }
};
exports.validateRuntimeConfiguration = validateRuntimeConfiguration;
