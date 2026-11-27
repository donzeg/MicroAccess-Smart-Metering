import Fastify, { type FastifyInstance } from 'fastify';
import type { Pool } from 'pg';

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
          commissioningEpochAt: env.commissioningEpochAt,
          meterRegisterBaselines: env.meterRegisterBaselines,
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
      ? new SteamaIntelligenceService(steamaReadOnlyClient, steamaOperationsService)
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

  app.register(authPlugin);
  app.register(rateLimitPlugin);
  app.register(registerHealthRoutes);
  app.register(registerAuthRoutes);
  app.register(registerAedcBillRoutes);
  if (env.operationMode === 'phase1_read_only') {
    app.register(registerSteamaOperationsRoutes);
    app.register(registerSteamaIntelligenceRoutes);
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
