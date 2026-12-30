"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runPgMigrations = exports.createPgPool = void 0;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = __importDefault(require("node:path"));
const pg_1 = require("pg");
const env_js_1 = require("../config/env.js");
const MIGRATIONS = [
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
    { id: '0021_financial_reconciliation', fileName: 'financial_reconciliation.postgres.ddl' }
];
const createPgPool = () => {
    return new pg_1.Pool({
        connectionString: env_js_1.env.databaseUrl,
        max: 10
    });
};
exports.createPgPool = createPgPool;
const readMigration = async (fileName) => {
    try {
        return await (0, promises_1.readFile)(node_path_1.default.resolve(process.cwd(), 'db', fileName), 'utf8');
    }
    catch {
        return (0, promises_1.readFile)(node_path_1.default.resolve(process.cwd(), 'backend', 'db', fileName), 'utf8');
    }
};
const applyMigration = async (pool, migration, logger) => {
    const schemaSql = await readMigration(migration.fileName);
    const checksum = (0, node_crypto_1.createHash)('sha256').update(schemaSql).digest('hex');
    const existing = await pool.query('SELECT id, checksum FROM schema_migrations WHERE id = $1', [migration.id]);
    if (existing.rowCount === 0) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            await client.query(schemaSql);
            await client.query('INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)', [migration.id, checksum]);
            await client.query('COMMIT');
            logger?.info({ migrationId: migration.id, checksum }, 'Applied PostgreSQL schema migration.');
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
        return;
    }
    if (existing.rows[0].checksum !== checksum) {
        throw new Error(`schema_migration_checksum_mismatch:${migration.id}:expected=${existing.rows[0].checksum}:actual=${checksum}`);
    }
    logger?.info({ migrationId: migration.id, checksum }, 'PostgreSQL schema migration already applied.');
};
const runPgMigrations = async (pool, logger, options = {}) => {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
    const selectedMigrations = MIGRATIONS.filter((migration) => !migration.legacyPrototypeOnly || options.includeLegacyPrototype === true);
    for (const migration of selectedMigrations) {
        await applyMigration(pool, migration, logger);
    }
};
exports.runPgMigrations = runPgMigrations;
