import { registerStaffConfirmation } from './staff/groupNotifications.js';
import { registerProfiles } from './staff/routes.js';
import { startStaffWorker } from './staff/worker.js';
import { emailFrom } from './administration/settings.js';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Pool } from 'pg';

import { PaystackCustomerGateway, resendPortalEmail, sendCustomerCode } from './customerPortal/integrations.js';
import { registerCustomerPortal } from './customerPortal/routes.js';
import { registerExecutiveRoutes } from './routes/executive.js';
import { env } from './config/env.js';
import { validateRuntimeConfiguration } from './config/runtimeValidation.js';
import { authPlugin } from './plugins/auth.js';
import { rateLimitPlugin } from './plugins/rateLimit.js';
import { InMemoryPurchaseAuditLogRepository } from './repositories/inMemoryPurchaseAuditLogRepository.js';
import { InMemoryCustomerMeterRepository } from './repositories/inMemoryCustomerMeterRepository.js';
import { InMemoryFloorTenancyRepository } from './repositories/inMemoryFloorTenancyRepository.js';
import { InMemoryPurchaseRepository } from './repositories/inMemoryPurchaseRepository.js';
import type { CustomerMeterRepository, PurchaseAuditLogRepository, PurchaseRepository } from './repositories/interfaces.js';
import { PgCustomerMeterRepository } from './repositories/pgCustomerMeterRepository.js';
import { PgFloorTenancyRepository } from './repositories/pgFloorTenancyRepository.js';
import { PgMeterArchiveRepository } from './repositories/pgMeterArchiveRepository.js';
import { PgPrepaidTestRepository } from './repositories/pgPrepaidTestRepository.js';
import { PgPurchaseAuditLogRepository } from './repositories/pgPurchaseAuditLogRepository.js';
import { createPgPool, runPgMigrations } from './repositories/pgPool.js';
import { PgPurchaseRepository } from './repositories/pgPurchaseRepository.js';
import { InMemoryTariffRepository } from './repositories/inMemoryTariffRepository.js';
import { InMemoryAedcBillRepository } from './repositories/inMemoryAedcBillRepository.js';
import { PgAedcBillRepository } from './repositories/pgAedcBillRepository.js';
import { PgTariffRepository } from './repositories/pgTariffRepository.js';
import { registerAedcBillRoutes } from './routes/aedcBills.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerExportRoutes } from './routes/exports.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerMeterAnalyticsRoutes } from './routes/meterAnalytics.js';
import { registerMappingRoutes } from './routes/mappings.js';
import { registerMeterReadingRoutes } from './routes/meterReadings.js';
import { registerPrepaidTestRoutes } from './routes/prepaidTest.js';
import { registerPurchaseRoutes } from './routes/purchases.js';
import { registerSteamaOperationsRoutes } from './routes/steamaOperations.js';
import { registerSteamaIntelligenceRoutes } from './routes/steamaIntelligence.js';
import { CallbackSecurityService } from './services/callbackSecurityService.js';
import { AedcBillService } from './services/aedcBillService.js';
import { MeterReadingService } from './services/meterReadingService.js';
import { ProviderClient, SteamaProviderClient } from './services/providerClient.js';
import { PurchaseService } from './services/purchaseService.js';
import { SteamaOperationsService } from './services/steamaOperationsService.js';
import { SteamaIntelligenceService } from './services/steamaIntelligenceService.js';
import { SteamaReadOnlyClient } from './services/steamaReadOnlyClient.js';
import { PendingCreditRetryWorker } from './workers/pendingCreditRetryWorker.js';
import { SteamaReadingSyncWorker } from './workers/steamaReadingSyncWorker.js';

declare module 'fastify' {
  interface FastifyInstance {
    purchaseService: PurchaseService;
    meterReadingService: MeterReadingService;
    customerMeterRepository: CustomerMeterRepository;
    callbackSecurityService: CallbackSecurityService;
    steamaOperationsService: SteamaOperationsService | null;
    steamaIntelligenceService: SteamaIntelligenceService | null;
    aedcBillService: AedcBillService;
  }
}

export const buildApp = (): FastifyInstance => {
  validateRuntimeConfiguration(env);
  const app = Fastify({ logger: true });
  const legacyPrototypeEnabled = env.operationMode === 'legacy_prototype';
  const readOnlyIntegrationEnabled =
    env.operationMode === 'phase1_read_only' &&
    env.steamaEnabled &&
    env.steamaUsername.length > 0 &&
    env.steamaPassword.length > 0;

  let pool: Pool | null = null;
  const usePostgres = env.storageMode === 'postgres' && env.databaseUrl.length > 0;

  if (usePostgres) {
    pool = createPgPool();
  }

  const useSteamaCreditProvider =
    legacyPrototypeEnabled && env.steamaEnabled && env.steamaUsername.length > 0 && env.steamaPassword.length > 0;

  const meterArchiveRepository = pool && readOnlyIntegrationEnabled
    ? new PgMeterArchiveRepository(pool)
    : null;
  const tariffRepository = pool ? new PgTariffRepository(pool) : new InMemoryTariffRepository();
  const aedcBillRepository = pool ? new PgAedcBillRepository(pool) : new InMemoryAedcBillRepository();

  const steamaReadOnlyClient = readOnlyIntegrationEnabled
    ? new SteamaReadOnlyClient({
        baseUrl: env.steamaBaseUrl,
        tokenPath: env.steamaTokenPath,
        username: env.steamaUsername,
        password: env.steamaPassword,
        timeoutMs: env.steamaTimeoutMs,
        requestsPerSecond: env.providerRateLimitRps
      })
    : null;

  const steamaOperationsService = steamaReadOnlyClient
    ? new SteamaOperationsService(
        steamaReadOnlyClient,
        60_000,
        {
          retailTariffNgnPerKwh: env.retailTariffNgnPerKwh,
          retailTariffBand: env.retailTariffBand,
          tariffEffectiveFrom: env.retailTariffEffectiveFrom,
          tariffRepository,
          gridSourceIncludesGenerator: env.gridSourceIncludesGenerator,
          dedicatedGridFrom: env.dedicatedGridFrom,
          relocatedGenerator: env.relocatedGenerator,
          commissioningEpochAt: env.commissioningEpochAt,
          meterRegisterBaselines: env.meterRegisterBaselines,
          sourceReadingCadences: env.sourceReadingCadences,
          floorTenancyRepository: pool
            ? new PgFloorTenancyRepository(pool)
            : new InMemoryFloorTenancyRepository(),
          meterArchiveRepository: meterArchiveRepository ?? undefined,
          meterArchiveSyncEnabled: env.meterArchiveSyncEnabled,
          meterArchiveInitialBackfillDays: env.meterArchiveInitialBackfillDays
        }
      )
    : null;

  app.decorate('steamaOperationsService', steamaOperationsService);
  app.decorate(
    'steamaIntelligenceService',
    steamaReadOnlyClient && steamaOperationsService
      ? new SteamaIntelligenceService(steamaReadOnlyClient, steamaOperationsService, undefined, pool)
      : null
  );
  app.decorate('aedcBillService', new AedcBillService(aedcBillRepository));

  app.log.info(
    {
      operationMode: env.operationMode,
      providerReadOnlyEnabled: readOnlyIntegrationEnabled,
      providerCreditEnabled: useSteamaCreditProvider,
      storageMode: usePostgres ? 'postgres' : 'in_memory'
    },
    'Backend runtime mode selected'
  );
  let pendingCreditRetryWorker: PendingCreditRetryWorker | null = null;
  const steamaReadingSyncWorker = steamaOperationsService && meterArchiveRepository
    ? new SteamaReadingSyncWorker({
        enabled: env.meterArchiveSyncEnabled,
        intervalMs: env.meterArchiveSyncIntervalMs,
        maxIntervalMs: env.meterArchiveSyncMaxIntervalMs,
        service: steamaOperationsService,
        logger: {
          info: (obj, msg) => app.log.info(obj, msg),
          warn: (obj, msg) => app.log.warn(obj, msg),
          error: (obj, msg) => app.log.error(obj, msg)
        }
      })
    : null;

  if (legacyPrototypeEnabled) {
    const purchaseRepository: PurchaseRepository = pool
      ? new PgPurchaseRepository(pool)
      : new InMemoryPurchaseRepository();
    const purchaseAuditLogRepository: PurchaseAuditLogRepository = pool
      ? new PgPurchaseAuditLogRepository(pool)
      : new InMemoryPurchaseAuditLogRepository();
    const customerMeterRepository: CustomerMeterRepository = pool
      ? new PgCustomerMeterRepository(pool)
      : new InMemoryCustomerMeterRepository();
    const providerClient = useSteamaCreditProvider
      ? new SteamaProviderClient({
          baseUrl: env.steamaBaseUrl,
          tokenPath: env.steamaTokenPath,
          username: env.steamaUsername,
          password: env.steamaPassword,
          timeoutMs: env.steamaTimeoutMs,
          requestsPerSecond: env.providerRateLimitRps
        })
      : new ProviderClient();
    const purchaseService = new PurchaseService(providerClient, purchaseRepository, purchaseAuditLogRepository);

    app.decorate('purchaseService', purchaseService);
    app.decorate('meterReadingService', new MeterReadingService());
    app.decorate('customerMeterRepository', customerMeterRepository);
    app.decorate(
      'callbackSecurityService',
      new CallbackSecurityService({
        secret: env.callbackSecret,
        toleranceSeconds: env.callbackToleranceSeconds
      })
    );

    pendingCreditRetryWorker = new PendingCreditRetryWorker({
      enabled: env.retryWorkerEnabled,
      intervalMs: env.retryWorkerIntervalMs,
      batchLimit: env.retryWorkerBatchLimit,
      maxConsecutiveFailures: env.retryWorkerMaxConsecutiveFailures,
      backoffMultiplier: env.retryWorkerBackoffMultiplier,
      maxIntervalMs: env.retryWorkerMaxIntervalMs,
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
      await runPgMigrations(pool, {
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
  } else {
    app.addHook('onClose', async () => {
      pendingCreditRetryWorker?.stop();
      steamaReadingSyncWorker?.stop();
    });
  }

  app.register(authPlugin,{pool});
  app.register(rateLimitPlugin);
  app.register(registerHealthRoutes);
  app.register(registerAuthRoutes, { pool });
  app.register(registerAedcBillRoutes, { pool });
  if (pool) {
    const executivePool = pool;
    app.register(async (instance) => { registerExecutiveRoutes(instance, executivePool); });
  }
  if (env.operationMode === 'phase1_read_only') {
    app.register(registerSteamaOperationsRoutes);
    app.register(registerSteamaIntelligenceRoutes);
  }
  if (pool) {
    const staffPool = pool;
    const key = process.env.RESEND_API_KEY?.trim();
    const sender = process.env.MSM_CUSTOMER_EMAIL_FROM?.trim();
    const origin = new URL(process.env.MSM_PUBLIC_ORIGIN || 'http://127.0.0.1:4173').origin;
    const mail = key && sender ? {
      send: async (...args: Parameters<ReturnType<typeof resendPortalEmail>['send']>) => {
        const from = await emailFrom(staffPool,sender);
        return resendPortalEmail(key,from).send(...args);
      },
      status: resendPortalEmail(key,sender).status
    } : null;
    app.register(async instance => {
      registerProfiles(instance,staffPool,mail,origin);
      registerStaffConfirmation(instance,staffPool);
      if (mail) startStaffWorker(instance,staffPool,mail,origin);
    });
  }
  if (pool && steamaOperationsService) {
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const sender = process.env.MSM_CUSTOMER_EMAIL_FROM?.trim();
    const paymentKey = process.env.PAYSTACK_SECRET_KEY?.trim();
    const publicOrigin = process.env.MSM_CUSTOMER_ORIGIN?.trim();
    const gateway = process.env.MSM_CUSTOMER_PAYMENTS_ENABLED === 'true' && paymentKey?.startsWith('sk_live_') &&
      publicOrigin && new URL(publicOrigin).protocol === 'https:'
      ? new PaystackCustomerGateway(paymentKey, new URL(publicOrigin).origin, process.env.PAYSTACK_WEBHOOK_SIGNING_SECRET?.trim() ?? '')
      : null;
    const provider = new SteamaProviderClient({
      baseUrl: env.steamaBaseUrl, tokenPath: env.steamaTokenPath,
      username: env.steamaUsername, password: env.steamaPassword,
      timeoutMs: env.steamaTimeoutMs, requestsPerSecond: env.providerRateLimitRps
    });
    const bankName = process.env.MSM_CUSTOMER_TRANSFER_BANK?.trim();
    const accountName = process.env.MSM_CUSTOMER_TRANSFER_ACCOUNT_NAME?.trim();
    const accountNumber = process.env.MSM_CUSTOMER_TRANSFER_ACCOUNT_NUMBER?.trim();
    const manualAccount = bankName && accountName && accountNumber && /^\d{10}$/.test(accountNumber)
      ? { bankName, accountName, accountNumber }
      : null;
    const customerSender = () => emailFrom(pool,sender ?? '');
    app.register(registerCustomerPortal, {
      pool, jwtSecret: env.jwtSecret, gateway, manualAccount, adminUser: env.appUser,
      staffOrigin: new URL(process.env.MSM_PUBLIC_ORIGIN || 'http://127.0.0.1:4173').origin,
      sender: sender ?? null,
      verifySender: resendKey ? async address => {
        try {
          let cursor = '';
          const domain = address.split('@').at(-1)?.toLowerCase();
          for (let page = 0; page < 20; page++) {
            const url = new URL('https://api.resend.com/domains');
            url.searchParams.set('limit','100');
            if (cursor) url.searchParams.set('after',cursor);
            const response = await fetch(url,{headers:{Authorization:'Bearer '+resendKey},
              signal:AbortSignal.timeout(5000),redirect:'error'});
            if (!response.ok) return false;
            const result = await response.json() as {data:{id:string;name:string;status:string}[];has_more:boolean};
            if (result.data.some(row => row.name.toLowerCase()===domain && row.status==='verified')) return true;
            if (!result.has_more) return false;
            cursor = result.data.at(-1)?.id ?? '';
            if (!cursor) return false;
          }
        } catch { return false; }
        return false;
      } : undefined,
      inventory:async () => {
        const {dataSource,meters,customers}=await steamaOperationsService.getOverview();
        return {retrievedAt:dataSource.retrievedAt,meters,customers};
      },
      notificationEmail: resendKey && sender ? {
        async send(to,subject,message,id) { return resendPortalEmail(resendKey,await customerSender()).send(to,subject,message,id); },
        status:resendPortalEmail(resendKey,sender).status
      } : null,
      publicOrigin: publicOrigin || null,
      mailer: resendKey && sender ? async (email, code) => sendCustomerCode(resendKey, await customerSender(), email, code) : null,
      vending: {
        meter: async (meterNumber) => {
          const { customers, meters } = await steamaOperationsService.getOverview();
          const meter = meters.find((entry) => entry.meterNumber === meterNumber && entry.operationalRole === 'customer_load');
          const customer = meter && customers.find((entry) => entry.providerId === meter.customerId);
          if (!customer || customer.assignedMeterNumber !== meterNumber || customer.controlType !== 'AUTOC') return null;
          return { customerId: customer.providerId, customerName: customer.displayName, siteName: meter?.siteName || customer.siteName };
        },
        account: (id) => steamaOperationsService.getCustomer(id, true),
        readAccount: (id) => steamaOperationsService.getCustomer(id),
        readMeter: (id) => steamaOperationsService.getMeter(id),
        history: (id) => steamaOperationsService.getMeterHistory(id),
        transaction: steamaReadOnlyClient
          ? (customerId,id) => steamaReadOnlyClient.request({ path: `/customers/${encodeURIComponent(customerId)}/transactions/${encodeURIComponent(id)}/` })
          : undefined,
        credit: (id, amount, reference) => provider.submitVerifiedPayment(id, amount, reference)
      }
    });
  }
  const { prepaidTestCustomerId, prepaidTestMeterNumber } = env;
  if (pool && steamaOperationsService && prepaidTestCustomerId && prepaidTestMeterNumber) {
    const checkout = {
      pilot: { providerCustomerId: prepaidTestCustomerId, meterNumber: prepaidTestMeterNumber },
      jwtSecret: env.jwtSecret,
      resolveAccount: async () => {
        const { customers, meters } = await steamaOperationsService.getOverview();
        const customer = customers.find((entry) => entry.providerId === prepaidTestCustomerId);
        const meter = meters.find((entry) => entry.meterNumber === prepaidTestMeterNumber);
        if (customer?.assignedMeterNumber !== prepaidTestMeterNumber || !customer.energyPrice ||
          meter?.operationalRole !== 'customer_load' || meter.customerId !== customer.providerId) return null;
        return {
          providerCustomerId: customer.providerId,
          customerName: customer.displayName,
          meterNumber: prepaidTestMeterNumber,
          tariffKoboPerKwh: Math.round(customer.energyPrice * 100)
        };
      }
    };
    app.register(registerPrepaidTestRoutes, { ...checkout, repository: new PgPrepaidTestRepository(pool) });
    const approval = env.prepaidLiveApproval;
    const liveProvider = approval ? new SteamaProviderClient({
      baseUrl: env.steamaBaseUrl,
      tokenPath: env.steamaTokenPath,
      username: env.steamaUsername,
      password: env.steamaPassword,
      timeoutMs: env.steamaTimeoutMs,
      requestsPerSecond: env.providerRateLimitRps
    }) : null;
    app.register(registerPrepaidTestRoutes, {
      ...checkout,
      repository: new PgPrepaidTestRepository(pool, 'live', approval),
      live: {
        approval,
        readAccount: () => steamaOperationsService.getCustomer(prepaidTestCustomerId, true),
        submit: async (customerId, amountKobo, reference) => {
          if (!liveProvider) throw new Error('prepaid_live_disabled');
          await liveProvider.submitVerifiedPayment(customerId, amountKobo, reference);
        }
      }
    });
  }
  if (legacyPrototypeEnabled) {
    app.register(registerMappingRoutes);
    app.register(registerMeterReadingRoutes);
    app.register(registerMeterAnalyticsRoutes);
    app.register(registerPurchaseRoutes);
    app.register(registerExportRoutes);
  }

  return app;
};
