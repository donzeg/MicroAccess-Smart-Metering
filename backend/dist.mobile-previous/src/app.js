"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApp = void 0;
const groupNotifications_js_1 = require("./staff/groupNotifications.js");
const routes_js_1 = require("./staff/routes.js");
const worker_js_1 = require("./staff/worker.js");
const settings_js_1 = require("./administration/settings.js");
const fastify_1 = __importDefault(require("fastify"));
const integrations_js_1 = require("./customerPortal/integrations.js");
const routes_js_2 = require("./customerPortal/routes.js");
const executive_js_1 = require("./routes/executive.js");
const env_js_1 = require("./config/env.js");
const runtimeValidation_js_1 = require("./config/runtimeValidation.js");
const auth_js_1 = require("./plugins/auth.js");
const rateLimit_js_1 = require("./plugins/rateLimit.js");
const inMemoryPurchaseAuditLogRepository_js_1 = require("./repositories/inMemoryPurchaseAuditLogRepository.js");
const inMemoryCustomerMeterRepository_js_1 = require("./repositories/inMemoryCustomerMeterRepository.js");
const inMemoryFloorTenancyRepository_js_1 = require("./repositories/inMemoryFloorTenancyRepository.js");
const inMemoryPurchaseRepository_js_1 = require("./repositories/inMemoryPurchaseRepository.js");
const pgCustomerMeterRepository_js_1 = require("./repositories/pgCustomerMeterRepository.js");
const pgFloorTenancyRepository_js_1 = require("./repositories/pgFloorTenancyRepository.js");
const pgMeterArchiveRepository_js_1 = require("./repositories/pgMeterArchiveRepository.js");
const pgPrepaidTestRepository_js_1 = require("./repositories/pgPrepaidTestRepository.js");
const pgPurchaseAuditLogRepository_js_1 = require("./repositories/pgPurchaseAuditLogRepository.js");
const pgPool_js_1 = require("./repositories/pgPool.js");
const pgPurchaseRepository_js_1 = require("./repositories/pgPurchaseRepository.js");
const inMemoryTariffRepository_js_1 = require("./repositories/inMemoryTariffRepository.js");
const inMemoryAedcBillRepository_js_1 = require("./repositories/inMemoryAedcBillRepository.js");
const pgAedcBillRepository_js_1 = require("./repositories/pgAedcBillRepository.js");
const pgTariffRepository_js_1 = require("./repositories/pgTariffRepository.js");
const aedcBills_js_1 = require("./routes/aedcBills.js");
const auth_js_2 = require("./routes/auth.js");
const exports_js_1 = require("./routes/exports.js");
const health_js_1 = require("./routes/health.js");
const meterAnalytics_js_1 = require("./routes/meterAnalytics.js");
const mappings_js_1 = require("./routes/mappings.js");
const meterReadings_js_1 = require("./routes/meterReadings.js");
const prepaidTest_js_1 = require("./routes/prepaidTest.js");
const purchases_js_1 = require("./routes/purchases.js");
const steamaOperations_js_1 = require("./routes/steamaOperations.js");
const steamaIntelligence_js_1 = require("./routes/steamaIntelligence.js");
const callbackSecurityService_js_1 = require("./services/callbackSecurityService.js");
const aedcBillService_js_1 = require("./services/aedcBillService.js");
const meterReadingService_js_1 = require("./services/meterReadingService.js");
const providerClient_js_1 = require("./services/providerClient.js");
const purchaseService_js_1 = require("./services/purchaseService.js");
const steamaOperationsService_js_1 = require("./services/steamaOperationsService.js");
const steamaIntelligenceService_js_1 = require("./services/steamaIntelligenceService.js");
const steamaReadOnlyClient_js_1 = require("./services/steamaReadOnlyClient.js");
const pendingCreditRetryWorker_js_1 = require("./workers/pendingCreditRetryWorker.js");
const steamaReadingSyncWorker_js_1 = require("./workers/steamaReadingSyncWorker.js");
const buildApp = () => {
    (0, runtimeValidation_js_1.validateRuntimeConfiguration)(env_js_1.env);
    const app = (0, fastify_1.default)({ logger: true });
    const legacyPrototypeEnabled = env_js_1.env.operationMode === 'legacy_prototype';
    const readOnlyIntegrationEnabled = env_js_1.env.operationMode === 'phase1_read_only' &&
        env_js_1.env.steamaEnabled &&
        env_js_1.env.steamaUsername.length > 0 &&
        env_js_1.env.steamaPassword.length > 0;
    let pool = null;
    const usePostgres = env_js_1.env.storageMode === 'postgres' && env_js_1.env.databaseUrl.length > 0;
    if (usePostgres) {
        pool = (0, pgPool_js_1.createPgPool)();
    }
    const useSteamaCreditProvider = legacyPrototypeEnabled && env_js_1.env.steamaEnabled && env_js_1.env.steamaUsername.length > 0 && env_js_1.env.steamaPassword.length > 0;
    const meterArchiveRepository = pool && readOnlyIntegrationEnabled
        ? new pgMeterArchiveRepository_js_1.PgMeterArchiveRepository(pool)
        : null;
    const tariffRepository = pool ? new pgTariffRepository_js_1.PgTariffRepository(pool) : new inMemoryTariffRepository_js_1.InMemoryTariffRepository();
    const aedcBillRepository = pool ? new pgAedcBillRepository_js_1.PgAedcBillRepository(pool) : new inMemoryAedcBillRepository_js_1.InMemoryAedcBillRepository();
    const steamaReadOnlyClient = readOnlyIntegrationEnabled
        ? new steamaReadOnlyClient_js_1.SteamaReadOnlyClient({
            baseUrl: env_js_1.env.steamaBaseUrl,
            tokenPath: env_js_1.env.steamaTokenPath,
            username: env_js_1.env.steamaUsername,
            password: env_js_1.env.steamaPassword,
            timeoutMs: env_js_1.env.steamaTimeoutMs,
            requestsPerSecond: env_js_1.env.providerRateLimitRps
        })
        : null;
    const steamaOperationsService = steamaReadOnlyClient
        ? new steamaOperationsService_js_1.SteamaOperationsService(steamaReadOnlyClient, 60_000, {
            retailTariffNgnPerKwh: env_js_1.env.retailTariffNgnPerKwh,
            retailTariffBand: env_js_1.env.retailTariffBand,
            tariffEffectiveFrom: env_js_1.env.retailTariffEffectiveFrom,
            tariffRepository,
            gridSourceIncludesGenerator: env_js_1.env.gridSourceIncludesGenerator,
            dedicatedGridFrom: env_js_1.env.dedicatedGridFrom,
            relocatedGenerator: env_js_1.env.relocatedGenerator,
            commissioningEpochAt: env_js_1.env.commissioningEpochAt,
            meterRegisterBaselines: env_js_1.env.meterRegisterBaselines,
            sourceReadingCadences: env_js_1.env.sourceReadingCadences,
            floorTenancyRepository: pool
                ? new pgFloorTenancyRepository_js_1.PgFloorTenancyRepository(pool)
                : new inMemoryFloorTenancyRepository_js_1.InMemoryFloorTenancyRepository(),
            meterArchiveRepository: meterArchiveRepository ?? undefined,
            meterArchiveSyncEnabled: env_js_1.env.meterArchiveSyncEnabled,
            meterArchiveInitialBackfillDays: env_js_1.env.meterArchiveInitialBackfillDays
        })
        : null;
    app.decorate('steamaOperationsService', steamaOperationsService);
    app.decorate('steamaIntelligenceService', steamaReadOnlyClient && steamaOperationsService
        ? new steamaIntelligenceService_js_1.SteamaIntelligenceService(steamaReadOnlyClient, steamaOperationsService, undefined, pool)
        : null);
    app.decorate('aedcBillService', new aedcBillService_js_1.AedcBillService(aedcBillRepository));
    app.log.info({
        operationMode: env_js_1.env.operationMode,
        providerReadOnlyEnabled: readOnlyIntegrationEnabled,
        providerCreditEnabled: useSteamaCreditProvider,
        storageMode: usePostgres ? 'postgres' : 'in_memory'
    }, 'Backend runtime mode selected');
    let pendingCreditRetryWorker = null;
    const steamaReadingSyncWorker = steamaOperationsService && meterArchiveRepository
        ? new steamaReadingSyncWorker_js_1.SteamaReadingSyncWorker({
            enabled: env_js_1.env.meterArchiveSyncEnabled,
            intervalMs: env_js_1.env.meterArchiveSyncIntervalMs,
            maxIntervalMs: env_js_1.env.meterArchiveSyncMaxIntervalMs,
            service: steamaOperationsService,
            logger: {
                info: (obj, msg) => app.log.info(obj, msg),
                warn: (obj, msg) => app.log.warn(obj, msg),
                error: (obj, msg) => app.log.error(obj, msg)
            }
        })
        : null;
    if (legacyPrototypeEnabled) {
        const purchaseRepository = pool
            ? new pgPurchaseRepository_js_1.PgPurchaseRepository(pool)
            : new inMemoryPurchaseRepository_js_1.InMemoryPurchaseRepository();
        const purchaseAuditLogRepository = pool
            ? new pgPurchaseAuditLogRepository_js_1.PgPurchaseAuditLogRepository(pool)
            : new inMemoryPurchaseAuditLogRepository_js_1.InMemoryPurchaseAuditLogRepository();
        const customerMeterRepository = pool
            ? new pgCustomerMeterRepository_js_1.PgCustomerMeterRepository(pool)
            : new inMemoryCustomerMeterRepository_js_1.InMemoryCustomerMeterRepository();
        const providerClient = useSteamaCreditProvider
            ? new providerClient_js_1.SteamaProviderClient({
                baseUrl: env_js_1.env.steamaBaseUrl,
                tokenPath: env_js_1.env.steamaTokenPath,
                username: env_js_1.env.steamaUsername,
                password: env_js_1.env.steamaPassword,
                timeoutMs: env_js_1.env.steamaTimeoutMs,
                requestsPerSecond: env_js_1.env.providerRateLimitRps
            })
            : new providerClient_js_1.ProviderClient();
        const purchaseService = new purchaseService_js_1.PurchaseService(providerClient, purchaseRepository, purchaseAuditLogRepository);
        app.decorate('purchaseService', purchaseService);
        app.decorate('meterReadingService', new meterReadingService_js_1.MeterReadingService());
        app.decorate('customerMeterRepository', customerMeterRepository);
        app.decorate('callbackSecurityService', new callbackSecurityService_js_1.CallbackSecurityService({
            secret: env_js_1.env.callbackSecret,
            toleranceSeconds: env_js_1.env.callbackToleranceSeconds
        }));
        pendingCreditRetryWorker = new pendingCreditRetryWorker_js_1.PendingCreditRetryWorker({
            enabled: env_js_1.env.retryWorkerEnabled,
            intervalMs: env_js_1.env.retryWorkerIntervalMs,
            batchLimit: env_js_1.env.retryWorkerBatchLimit,
            maxConsecutiveFailures: env_js_1.env.retryWorkerMaxConsecutiveFailures,
            backoffMultiplier: env_js_1.env.retryWorkerBackoffMultiplier,
            maxIntervalMs: env_js_1.env.retryWorkerMaxIntervalMs,
            purchaseService,
            logger: {
                info: (obj, msg) => app.log.info(obj, msg),
                warn: (obj, msg) => app.log.warn(obj, msg),
                error: (obj, msg) => app.log.error(obj, msg)
            }
        });
    }
    app.addHook('onReady', async () => {
        if (pool) {
            await (0, pgPool_js_1.runPgMigrations)(pool, {
                info: (obj, msg) => app.log.info(obj, msg)
            }, {
                includeLegacyPrototype: legacyPrototypeEnabled
            });
        }
        pendingCreditRetryWorker?.start();
        steamaReadingSyncWorker?.start();
    });
    if (pool) {
        app.addHook('onClose', async () => {
            pendingCreditRetryWorker?.stop();
            steamaReadingSyncWorker?.stop();
            await pool?.end();
        });
    }
    else {
        app.addHook('onClose', async () => {
            pendingCreditRetryWorker?.stop();
            steamaReadingSyncWorker?.stop();
        });
    }
    app.register(auth_js_1.authPlugin, { pool });
    app.register(rateLimit_js_1.rateLimitPlugin);
    app.register(health_js_1.registerHealthRoutes);
    app.register(auth_js_2.registerAuthRoutes, { pool });
    app.register(aedcBills_js_1.registerAedcBillRoutes, { pool });
    if (pool) {
        const executivePool = pool;
        app.register(async (instance) => { (0, executive_js_1.registerExecutiveRoutes)(instance, executivePool); });
    }
    if (env_js_1.env.operationMode === 'phase1_read_only') {
        app.register(steamaOperations_js_1.registerSteamaOperationsRoutes);
        app.register(steamaIntelligence_js_1.registerSteamaIntelligenceRoutes);
    }
    if (pool) {
        const staffPool = pool;
        const key = process.env.RESEND_API_KEY?.trim();
        const sender = process.env.MSM_CUSTOMER_EMAIL_FROM?.trim();
        const origin = new URL(process.env.MSM_PUBLIC_ORIGIN || 'http://127.0.0.1:4173').origin;
        const mail = key && sender ? {
            send: async (...args) => {
                const from = await (0, settings_js_1.emailFrom)(staffPool, sender);
                return (0, integrations_js_1.resendPortalEmail)(key, from).send(...args);
            },
            status: (0, integrations_js_1.resendPortalEmail)(key, sender).status
        } : null;
        app.register(async (instance) => {
            (0, routes_js_1.registerProfiles)(instance, staffPool, mail, origin);
            (0, groupNotifications_js_1.registerStaffConfirmation)(instance, staffPool);
            if (mail)
                (0, worker_js_1.startStaffWorker)(instance, staffPool, mail, origin);
        });
    }
    if (pool && steamaOperationsService) {
        const resendKey = process.env.RESEND_API_KEY?.trim();
        const sender = process.env.MSM_CUSTOMER_EMAIL_FROM?.trim();
        const paymentKey = process.env.PAYSTACK_SECRET_KEY?.trim();
        const publicOrigin = process.env.MSM_CUSTOMER_ORIGIN?.trim();
        const gateway = process.env.MSM_CUSTOMER_PAYMENTS_ENABLED === 'true' && paymentKey?.startsWith('sk_live_') &&
            publicOrigin && new URL(publicOrigin).protocol === 'https:'
            ? new integrations_js_1.PaystackCustomerGateway(paymentKey, new URL(publicOrigin).origin, process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET?.trim() ?? '')
            : null;
        const provider = new providerClient_js_1.SteamaProviderClient({
            baseUrl: env_js_1.env.steamaBaseUrl, tokenPath: env_js_1.env.steamaTokenPath,
            username: env_js_1.env.steamaUsername, password: env_js_1.env.steamaPassword,
            timeoutMs: env_js_1.env.steamaTimeoutMs, requestsPerSecond: env_js_1.env.providerRateLimitRps
        });
        const bankName = process.env.MSM_CUSTOMER_TRANSFER_BANK?.trim();
        const accountName = process.env.MSM_CUSTOMER_TRANSFER_ACCOUNT_NAME?.trim();
        const accountNumber = process.env.MSM_CUSTOMER_TRANSFER_ACCOUNT_NUMBER?.trim();
        const manualAccount = bankName && accountName && accountNumber && /^\d{10}$/.test(accountNumber)
            ? { bankName, accountName, accountNumber }
            : null;
        const customerSender = () => (0, settings_js_1.emailFrom)(pool, sender ?? '');
        app.register(routes_js_2.registerCustomerPortal, {
            pool, jwtSecret: env_js_1.env.jwtSecret, gateway, manualAccount, adminUser: env_js_1.env.appUser,
            staffOrigin: new URL(process.env.MSM_PUBLIC_ORIGIN || 'http://127.0.0.1:4173').origin,
            sender: sender ?? null,
            verifySender: resendKey ? async (address) => {
                try {
                    let cursor = '';
                    const domain = address.split('@').at(-1)?.toLowerCase();
                    for (let page = 0; page < 20; page++) {
                        const url = new URL('https://api.resend.com/domains');
                        url.searchParams.set('limit', '100');
                        if (cursor)
                            url.searchParams.set('after', cursor);
                        const response = await fetch(url, { headers: { Authorization: 'Bearer ' + resendKey },
                            signal: AbortSignal.timeout(5000), redirect: 'error' });
                        if (!response.ok)
                            return false;
                        const result = await response.json();
                        if (result.data.some(row => row.name.toLowerCase() === domain && row.status === 'verified'))
                            return true;
                        if (!result.has_more)
                            return false;
                        cursor = result.data.at(-1)?.id ?? '';
                        if (!cursor)
                            return false;
                    }
                }
                catch {
                    return false;
                }
                return false;
            } : undefined,
            inventory: async () => {
                const { dataSource, meters, customers } = await steamaOperationsService.getOverview();
                return { retrievedAt: dataSource.retrievedAt, meters, customers };
            },
            notificationEmail: resendKey && sender ? {
                async send(to, subject, message, id) { return (0, integrations_js_1.resendPortalEmail)(resendKey, await customerSender()).send(to, subject, message, id); },
                status: (0, integrations_js_1.resendPortalEmail)(resendKey, sender).status
            } : null,
            publicOrigin: publicOrigin || null,
            mailer: resendKey && sender ? async (email, code) => (0, integrations_js_1.sendCustomerCode)(resendKey, await customerSender(), email, code) : null,
            vending: {
                meter: async (meterNumber) => {
                    const { customers, meters } = await steamaOperationsService.getOverview();
                    const meter = meters.find((entry) => entry.meterNumber === meterNumber && entry.operationalRole === 'customer_load');
                    const customer = meter && customers.find((entry) => entry.providerId === meter.customerId);
                    if (!customer || customer.assignedMeterNumber !== meterNumber || customer.controlType !== 'AUTOC')
                        return null;
                    return { customerId: customer.providerId, customerName: customer.displayName, siteName: meter?.siteName || customer.siteName };
                },
                account: (id) => steamaOperationsService.getCustomer(id, true),
                readAccount: (id) => steamaOperationsService.getCustomer(id),
                readMeter: (id) => steamaOperationsService.getMeter(id),
                history: (id) => steamaOperationsService.getMeterHistory(id),
                transaction: steamaReadOnlyClient
                    ? (customerId, id) => steamaReadOnlyClient.request({ path: `/customers/${encodeURIComponent(customerId)}/transactions/${encodeURIComponent(id)}/` })
                    : undefined,
                credit: (id, amount, reference) => provider.submitVerifiedPayment(id, amount, reference)
            }
        });
    }
    const { prepaidTestCustomerId, prepaidTestMeterNumber } = env_js_1.env;
    if (pool && steamaOperationsService && prepaidTestCustomerId && prepaidTestMeterNumber) {
        const checkout = {
            pilot: { providerCustomerId: prepaidTestCustomerId, meterNumber: prepaidTestMeterNumber },
            jwtSecret: env_js_1.env.jwtSecret,
            resolveAccount: async () => {
                const { customers, meters } = await steamaOperationsService.getOverview();
                const customer = customers.find((entry) => entry.providerId === prepaidTestCustomerId);
                const meter = meters.find((entry) => entry.meterNumber === prepaidTestMeterNumber);
                if (customer?.assignedMeterNumber !== prepaidTestMeterNumber || !customer.energyPrice ||
                    meter?.operationalRole !== 'customer_load' || meter.customerId !== customer.providerId)
                    return null;
                return {
                    providerCustomerId: customer.providerId,
                    customerName: customer.displayName,
                    meterNumber: prepaidTestMeterNumber,
                    tariffKoboPerKwh: Math.round(customer.energyPrice * 100)
                };
            }
        };
        app.register(prepaidTest_js_1.registerPrepaidTestRoutes, { ...checkout, repository: new pgPrepaidTestRepository_js_1.PgPrepaidTestRepository(pool) });
        const approval = env_js_1.env.prepaidLiveApproval;
        const liveProvider = approval ? new providerClient_js_1.SteamaProviderClient({
            baseUrl: env_js_1.env.steamaBaseUrl,
            tokenPath: env_js_1.env.steamaTokenPath,
            username: env_js_1.env.steamaUsername,
            password: env_js_1.env.steamaPassword,
            timeoutMs: env_js_1.env.steamaTimeoutMs,
            requestsPerSecond: env_js_1.env.providerRateLimitRps
        }) : null;
        app.register(prepaidTest_js_1.registerPrepaidTestRoutes, {
            ...checkout,
            repository: new pgPrepaidTestRepository_js_1.PgPrepaidTestRepository(pool, 'live', approval),
            live: {
                approval,
                readAccount: () => steamaOperationsService.getCustomer(prepaidTestCustomerId, true),
                submit: async (customerId, amountKobo, reference) => {
                    if (!liveProvider)
                        throw new Error('prepaid_live_disabled');
                    await liveProvider.submitVerifiedPayment(customerId, amountKobo, reference);
                }
            }
        });
    }
    if (legacyPrototypeEnabled) {
        app.register(mappings_js_1.registerMappingRoutes);
        app.register(meterReadings_js_1.registerMeterReadingRoutes);
        app.register(meterAnalytics_js_1.registerMeterAnalyticsRoutes);
        app.register(purchases_js_1.registerPurchaseRoutes);
        app.register(exports_js_1.registerExportRoutes);
    }
    return app;
};
exports.buildApp = buildApp;
