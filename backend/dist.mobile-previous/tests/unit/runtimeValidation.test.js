"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const runtimeValidation_js_1 = require("../../src/config/runtimeValidation.js");
const validConfiguration = (overrides = {}) => ({
    nodeEnv: 'production',
    operationMode: 'phase1_read_only',
    storageMode: 'postgres',
    databaseUrl: 'postgresql://msm:secret@database.example/msm',
    jwtSecret: 'j'.repeat(48),
    appUser: 'msm-operations',
    appPassword: 'p'.repeat(24),
    callbackSecret: 'c'.repeat(48),
    steamaEnabled: true,
    steamaBaseUrl: 'https://api.steama.co',
    steamaUsername: 'service-user',
    steamaPassword: 'service-password',
    ...overrides
});
(0, vitest_1.describe)('validateRuntimeConfiguration', () => {
    (0, vitest_1.it)('accepts a production-safe read-only configuration', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration())).not.toThrow();
    });
    (0, vitest_1.it)('requires an effective date whenever a bootstrap tariff is configured', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({ retailTariffNgnPerKwh: 209.5, retailTariffEffectiveFrom: null }))).toThrow(/MSM_RETAIL_TARIFF_BOOTSTRAP_PAIR/);
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({
            retailTariffNgnPerKwh: 209.5,
            retailTariffEffectiveFrom: '2025-12-31T23:00:00.000Z'
        }))).not.toThrow();
    });
    (0, vitest_1.it)('rejects an invalid bootstrap tariff effective date', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({ retailTariffNgnPerKwh: 209.5, retailTariffEffectiveFrom: 'not-a-date' }))).toThrow(/MSM_RETAIL_TARIFF_EFFECTIVE_FROM/);
    });
    (0, vitest_1.it)('rejects production prototype mode, in-memory storage, placeholders and insecure provider URL', () => {
        try {
            (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({
                operationMode: 'legacy_prototype',
                storageMode: 'in_memory',
                databaseUrl: '',
                jwtSecret: 'change-me-in-production',
                appUser: 'admin',
                appPassword: 'change-me',
                callbackSecret: 'change-me-callback-secret',
                steamaBaseUrl: 'http://api.steama.co'
            }));
            throw new Error('expected validation to fail');
        }
        catch (error) {
            (0, vitest_1.expect)(error).toBeInstanceOf(runtimeValidation_js_1.RuntimeConfigurationError);
            const issues = error.issues;
            (0, vitest_1.expect)(issues).toEqual(vitest_1.expect.arrayContaining([
                'PRODUCTION_REQUIRES_PHASE1_READ_ONLY',
                'PRODUCTION_DATABASE',
                'JWT_SECRET',
                'APP_USER',
                'APP_PASSWORD',
                'CALLBACK_SECRET',
                'STEAMA_BASE_URL_HTTPS'
            ]));
        }
    });
    (0, vitest_1.it)('requires durable storage for Phase 1 outside automated tests', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({
            nodeEnv: 'development',
            storageMode: 'in_memory',
            databaseUrl: '',
            steamaEnabled: false
        }))).toThrow(/PHASE1_REQUIRES_POSTGRES/);
    });
    (0, vitest_1.it)('rejects placeholder credentials in a Phase 1 development runtime', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({
            nodeEnv: 'development',
            jwtSecret: 'change-me-in-production',
            appUser: 'admin',
            appPassword: 'change-me',
            callbackSecret: 'change-me-callback-secret',
            steamaEnabled: false
        }))).toThrow(/JWT_SECRET/);
    });
    (0, vitest_1.it)('reserves the legacy prototype for automated tests', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({
            nodeEnv: 'development',
            operationMode: 'legacy_prototype'
        }))).toThrow(/LEGACY_PROTOTYPE_TEST_ONLY/);
    });
    (0, vitest_1.it)('allows isolated legacy fixtures only in automated tests', () => {
        (0, vitest_1.expect)(() => (0, runtimeValidation_js_1.validateRuntimeConfiguration)(validConfiguration({
            nodeEnv: 'test',
            operationMode: 'legacy_prototype',
            storageMode: 'in_memory',
            databaseUrl: '',
            jwtSecret: 'change-me-in-production',
            appUser: 'admin',
            appPassword: 'change-me',
            callbackSecret: 'change-me-callback-secret',
            steamaEnabled: false,
            steamaUsername: '',
            steamaPassword: ''
        }))).not.toThrow();
    });
});
