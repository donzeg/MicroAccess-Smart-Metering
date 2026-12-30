import type { FastifyInstance } from 'fastify';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readCollections } from '../../src/customerPortal/collections.js';

const postgresUrl = process.env.TEST_POSTGRES_URL;
const describeWhenPostgres = postgresUrl ? describe : describe.skip;

describeWhenPostgres('Phase 1 PostgreSQL startup', () => {
  let app: FastifyInstance;
  let managementToken = '';
  const controlledEnvironment: Record<string, string> = {
    NODE_ENV: 'production',
    MSM_OPERATION_MODE: 'phase1_read_only',
    STORAGE_MODE: 'postgres',
    DATABASE_URL: postgresUrl ?? '',
    JWT_SECRET: 'phase1-jwt-secret-for-isolated-postgres-validation',
    APP_USER: 'phase1-operator',
    APP_PASSWORD: 'phase1-operator-password-for-validation',
    CALLBACK_SECRET: 'phase1-callback-secret-for-isolated-validation',
    STEAMA_ENABLED: 'false',
    RETRY_WORKER_ENABLED: 'false'
  };
  const originalEnvironment = new Map<string, string | undefined>();

  beforeAll(async () => {
    for (const [key, value] of Object.entries(controlledEnvironment)) {
      originalEnvironment.set(key, process.env[key]);
      process.env[key] = value;
    }

    vi.resetModules();
    const module = await import('../../src/app.js');
    app = module.buildApp();
    await app.ready();

    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        username: controlledEnvironment.APP_USER,
        password: controlledEnvironment.APP_PASSWORD
      }
    });
    expect(login.statusCode).toBe(200);
    managementToken = login.json().token as string;
  });

  afterAll(async () => {
    await app.close();
    for (const [key, value] of originalEnvironment) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('applies the Phase 1 foundation and floor tenancy history migrations', async () => {
    const pool = new Pool({ connectionString: postgresUrl });
    try {
      const result = await pool.query<{ id: string }>('SELECT id FROM schema_migrations ORDER BY id');
      expect(result.rows.map((row) => row.id)).toEqual([
        '0002_phase1_read_only_foundation',
        '0003_floor_tenancy_history',
        '0004_meter_reading_archive',
        '0005_operational_snapshots',
        '0006_provider_transaction_archive',
        '0007_provider_transaction_sync_state',
        '0008_tariff_versions',
        '0009_aedc_bills',
        '0010_tariff_209_50_correction',
        '0011_prepaid_test_purchases',
        '0012_prepaid_live_purchases',
        '0013_customer_portal',
        '0014_customer_manual_transfers',
        '0015_customer_portal_operations',
        '0016_customer_portal_branding',
        '0017_administration',
        '0018_customer_payment_confirmation',
        '0019_staff_profiles',
        '0020_staff_group_notifications',
        '0021_financial_reconciliation',
        '0022_customer_device_sessions',
        '0023_communications'
      ]);
    } finally {
      await pool.end();
    }
  });

  it('starts in read-only mode with mutation routes absent', async () => {
    const capabilities = await app.inject({
      method: 'GET',
      url: '/api/v1/ops/runtime-capabilities',
      headers: { Authorization: `Bearer ${managementToken}` }
    });
    expect(capabilities.statusCode).toBe(200);
    expect(capabilities.json()).toMatchObject({
      operationMode: 'phase1_read_only',
      storageMode: 'postgres',
      providerCreditEnabled: false,
      providerDirectivesEnabled: false
    });

    const purchase = await app.inject({
      method: 'POST',
      url: '/api/v1/purchases/initiate',
      headers: { Authorization: `Bearer ${managementToken}` },
      payload: { customerId: 'test', amount: 1 }
    });
    expect(purchase.statusCode).toBe(404);
  });

  it('reconciles collections by WAT event date, independently of meter hours, pages and site scope', async () => {
    const pool = new Pool({ connectionString: postgresUrl });
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query(`INSERT INTO msm_customer_meters
        (digital_number, provider_customer_id, meter_number, email, customer_name, site_name, issued_by)
        VALUES ('9000000011', 'ledger-a', '01234567891', 'ledger-a@example.test', 'Ledger A', 'Site A', 'fixture'),
               ('9000000012', 'ledger-b', '01234567892', 'ledger-b@example.test', 'Ledger B', 'Site B', 'fixture')`);
      await db.query(`INSERT INTO msm_customer_orders
        (id, reference, digital_number, provider_customer_id, meter_number, email, customer_name, site_name,
          amount_kobo, tariff_kobo, paid_at, credited_at, status, provider_transaction_id, payment_method,
          transfer_reference, transfer_payer, transfer_account)
        SELECT id::uuid, ref, m.digital_number, m.provider_customer_id, m.meter_number, m.email, m.customer_name, m.site_name,
          kobo, 20950, paid::timestamptz, credited::timestamptz, state, provider_ref, 'manual_transfer', ref, 'Test Payer',
          '{"accountNumber":"0000000001","bankName":"Fixture Bank"}'::jsonb
        FROM (VALUES
          ('00000000-0000-4000-8000-000000000011', 'BANK-REF-1', 'ledger-a', 700000,
            '2024-08-01T22:59:59Z', '2024-08-01T23:30:00Z', 'credited', 'credit-1'),
          ('00000000-0000-4000-8000-000000000012', 'BANK-REF-2', 'ledger-a', 500000,
            '2024-08-01T23:42:00Z', NULL, 'paid', NULL),
          ('00000000-0000-4000-8000-000000000013', 'BANK-REF-3', 'ledger-b', 900000,
            '2024-08-01T23:48:00Z', NULL, 'paid', NULL)
        ) AS f(id, ref, provider, kobo, paid, credited, state, provider_ref)
        JOIN msm_customer_meters m ON m.provider_customer_id=f.provider`);
      await db.query(`INSERT INTO msm_portal_refunds (order_id, reason, opened_by, bank_reference, bank_returned_at, reversal_id, reversed_at)
        VALUES ('00000000-0000-4000-8000-000000000011', 'Test return', 'fixture', 'REFUND-1', '2024-08-02T01:00:00Z',
          'REVERSAL-1', '2024-08-02T02:30:00Z')`);
      await db.query(`INSERT INTO msm_portal_bank_entries (bank_name, account_number, reference, amount_kobo, payer, booked_on, import_id, imported_by)
        VALUES ('Fixture Bank', '0000000001', 'BANK-REF-1', 700000, 'Test-Payer', '2024-08-01', gen_random_uuid(), 'fixture')`);

      const filter = { from: '2024-08-02', to: '2024-08-02', page: 1, limit: 1 };
      const ledger = await readCollections(db, ['site a'], filter);
      expect(ledger.summary).toEqual({ orders: 2, payments: 1, grossKobo: 500000, creditedKobo: 700000,
        refundedKobo: 700000, netKobo: -200000, reversedKobo: 700000, awaitingCredit: 1 });
      expect(ledger.rows).toMatchObject([{ collectedKobo: 0, creditedKobo: 700000, refundedKobo: 700000, bankStatus: 'matched' }]);
      const next = await readCollections(db, ['site a'], { ...filter, page: 2 });
      expect(next.summary).toEqual(ledger.summary);
      expect(next.rows).toMatchObject([{ collectedKobo: 500000, creditedKobo: 0, bankStatus: 'no_statement_entry' }]);
      const summary = await readCollections(db, ['site a'], { ...filter, from: '2024-08-01', limit: 0, group: 'day' });
      expect(summary.rows).toEqual([]);
      expect(summary.summary).toMatchObject({ payments: 2, grossKobo: 1200000, netKobo: 500000 });
      expect(summary.series.map(({start,grossKobo,refundedKobo}) => [new Date(start).toISOString(),grossKobo,refundedKobo])).toEqual([
        ['2024-07-31T23:00:00.000Z',700000,0],
        ['2024-08-01T23:00:00.000Z',500000,700000]
      ]);
      expect((await readCollections(db, ['site b'], filter)).summary).toMatchObject({ payments: 1, grossKobo: 900000 });
    } finally {
      await db.query('ROLLBACK');
      db.release();
      await pool.end();
    }
  });
});
