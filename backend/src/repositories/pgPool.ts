import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';

import { env } from '../config/env.js';

interface MigrationLogger {
  info: (obj: Record<string, unknown>, msg: string) => void;
}

interface MigrationDefinition {
  id: string;
  fileName: string;
  legacyPrototypeOnly?: boolean;
}

const MIGRATIONS: MigrationDefinition[] = [
  {
    id: '0001_schema_postgres_ddl',
    fileName: 'schema.postgres.ddl',
    legacyPrototypeOnly: true
  },
  {
    id: '0002_phase1_read_only_foundation',
    fileName: 'phase1_read_only.postgres.ddl'
  },
  {
    id: '0003_floor_tenancy_history',
    fileName: 'floor_tenancy_history.postgres.ddl'
  },
  {
    id: '0004_meter_reading_archive',
    fileName: 'meter_reading_archive.postgres.ddl'
  },
  {
    id: '0005_operational_snapshots',
    fileName: 'operational_snapshots.postgres.ddl'
  },
  {
    id: '0006_provider_transaction_archive',
    fileName: 'provider_transaction_archive.postgres.ddl'
  },
  {
    id: '0007_provider_transaction_sync_state',
    fileName: 'provider_transaction_sync_state.postgres.ddl'
  },
  {
    id: '0008_tariff_versions',
    fileName: 'tariff_versions.postgres.ddl'
  },
  {
    id: '0009_aedc_bills',
    fileName: 'aedc_bills.postgres.ddl'
  },
  {
    id: '0010_tariff_209_50_correction',
    fileName: 'tariff_209_50_correction.postgres.ddl'
  },
  {
    id: '0011_prepaid_test_purchases',
    fileName: 'prepaid_test_purchases.postgres.ddl'
  },
  {
    id: '0012_prepaid_live_purchases',
    fileName: 'prepaid_live_purchases.postgres.ddl'
  },
  { id: '0013_customer_portal', fileName: 'customer_portal.postgres.ddl' },
  { id: '0014_customer_manual_transfers', fileName: 'customer_manual_transfers.postgres.ddl' },
  { id: '0015_customer_portal_operations', fileName: 'customer_portal_operations.postgres.ddl' },
  { id: '0016_customer_portal_branding', fileName: 'customer_portal_branding.postgres.ddl' },
  { id: '0017_administration', fileName: 'administration.postgres.ddl' },
  { id: '0018_customer_payment_confirmation', fileName: 'customer_payment_confirmation.postgres.ddl' },
  { id: '0019_staff_profiles', fileName: 'staff_profiles.postgres.ddl' },
  { id: '0020_staff_group_notifications', fileName: 'staff_group_notifications.postgres.ddl' },
  { id: '0021_financial_reconciliation', fileName: 'financial_reconciliation.postgres.ddl' },
  { id: '0022_customer_device_sessions', fileName: 'customer_device_sessions.postgres.ddl' },
  { id: '0023_communications', fileName: 'communications.postgres.ddl' }
];

export const createPgPool = (): Pool => {
  return new Pool({
    connectionString: env.databaseUrl,
    max: 10
  });
};

const readMigration = async (fileName: string): Promise<string> => {
  try {
    return await readFile(path.resolve(process.cwd(), 'db', fileName), 'utf8');
  } catch {
    return readFile(path.resolve(process.cwd(), 'backend', 'db', fileName), 'utf8');
  }
};

const applyMigration = async (
  pool: Pool,
  migration: MigrationDefinition,
  logger?: MigrationLogger
): Promise<void> => {
  const schemaSql = await readMigration(migration.fileName);
  const checksum = createHash('sha256').update(schemaSql).digest('hex');

  const existing = await pool.query<{ id: string; checksum: string }>(
    'SELECT id, checksum FROM schema_migrations WHERE id = $1',
    [migration.id]
  );

  if (existing.rowCount === 0) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(schemaSql);
      await client.query('INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)', [migration.id, checksum]);
      await client.query('COMMIT');
      logger?.info({ migrationId: migration.id, checksum }, 'Applied PostgreSQL schema migration.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    return;
  }

  if (existing.rows[0].checksum !== checksum) {
    throw new Error(
      `schema_migration_checksum_mismatch:${migration.id}:expected=${existing.rows[0].checksum}:actual=${checksum}`
    );
  }

  logger?.info({ migrationId: migration.id, checksum }, 'PostgreSQL schema migration already applied.');
};

export const runPgMigrations = async (
  pool: Pool,
  logger?: MigrationLogger,
  options: { includeLegacyPrototype?: boolean } = {}
): Promise<void> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const selectedMigrations = MIGRATIONS.filter(
    (migration) => !migration.legacyPrototypeOnly || options.includeLegacyPrototype === true
  );

  for (const migration of selectedMigrations) {
    await applyMigration(pool, migration, logger);
  }
};
