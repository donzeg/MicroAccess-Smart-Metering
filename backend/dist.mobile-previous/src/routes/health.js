"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerHealthRoutes = void 0;
const env_js_1 = require("../config/env.js");
const registerHealthRoutes = async (app) => {
    const prepaidLivePilotEnabled = Boolean(app.steamaOperationsService && env_js_1.env.storageMode === 'postgres' &&
        env_js_1.env.prepaidTestCustomerId && env_js_1.env.prepaidTestMeterNumber && env_js_1.env.prepaidLiveApproval);
    const providerCreditEnabled = (env_js_1.env.operationMode === 'legacy_prototype' && env_js_1.env.steamaEnabled) || prepaidLivePilotEnabled;
    app.get('/health', async () => ({
        status: 'ok',
        service: 'msm-backend',
        operationMode: env_js_1.env.operationMode,
        providerMutationsEnabled: providerCreditEnabled
    }));
    app.get('/api/v1/ops/rate-limit-metrics', { onRequest: [app.verifyJwt, app.requireRoles(['management'])] }, async () => {
        return {
            generatedAt: new Date().toISOString(),
            policies: app.rateLimitTelemetrySnapshot()
        };
    });
    app.get('/api/v1/ops/runtime-capabilities', { onRequest: [app.verifyJwt, app.requireRoles(['management'])] }, async () => ({
        operationMode: env_js_1.env.operationMode,
        storageMode: env_js_1.env.storageMode,
        customerSelfServiceEnabled: env_js_1.env.operationMode === 'legacy_prototype',
        providerReadOnlyIntegrationConfigured: env_js_1.env.operationMode === 'phase1_read_only' && env_js_1.env.steamaEnabled,
        localMeterArchiveEnabled: env_js_1.env.operationMode === 'phase1_read_only' && env_js_1.env.storageMode === 'postgres' && env_js_1.env.meterArchiveSyncEnabled,
        providerCreditEnabled,
        prepaidLivePilotEnabled,
        providerDirectivesEnabled: false
    }));
    if (env_js_1.env.operationMode === 'legacy_prototype') {
        app.get('/api/v1/ops/reconciliation-metrics', { onRequest: [app.verifyJwt, app.requireRoles(['management'])] }, async () => {
            return app.purchaseService.getReconciliationTelemetrySnapshot();
        });
    }
};
exports.registerHealthRoutes = registerHealthRoutes;
